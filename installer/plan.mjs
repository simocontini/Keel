/**
 * Builds the installation plan: every file the framework adds to a project.
 *
 * Kinds:
 *   managed  — owned by the framework, rewritten by `keel sync`, hash-checked by `keel-check adapters`
 *   owned    — created once from a template, then owned by the project (never overwritten without --force);
 *              `source` names the template, so that an upgrade can say when it changed
 *   json     — JSON keys merged into an existing file (e.g. .claude/settings.json)
 *   adapter  — instruction pointer, replaced only when the previous installed content is intact
 */
import fs from "node:fs";
import path from "node:path";
import { claudeSettingsFragment, instructionEntries, skillDirsFor } from "./adapters.mjs";
import { layoutEntries } from "./layout.mjs";
import { listFiles, readText } from "./files.mjs";

const PATH_REWRITES = [
  [/(^|[\s`(])docs\/methodology\//g, "$1.framework/methodology/"],
  [/(^|[\s`(])standards\//g, "$1.framework/standards/"],
  [/(^|[\s`(])templates\/adr\//g, "$1.framework/templates/adr/"],
];
const PACKAGE_NAME = /^(?:@[a-z0-9][a-z0-9._-]*\/)?[a-z0-9][a-z0-9._-]*$/;

/**
 * Rewrites framework-relative paths so they point to the vendored copy in `.framework/`.
 * @param {string} text skill or doc content
 * @returns {string}
 */
export function rewriteFrameworkPaths(text) {
  return PATH_REWRITES.reduce((result, [pattern, replacement]) => result.replace(pattern, replacement), text);
}

/**
 * Replaces `{{KEY}}` placeholders.
 * @param {string} text template text
 * @param {Record<string, string>} values placeholder values
 * @returns {string}
 */
export function render(text, values) {
  return text.replace(/\{\{([A-Z_]+)\}\}/g, (match, key) => values[key] ?? match);
}

/**
 * Vendored rules and methodology with their licence (managed). The licence stays in `.framework/`:
 * a root LICENSE would state terms for the product, which belongs to its authors.
 * @param {string} frameworkRoot framework package root
 * @returns {{ kind: "managed", path: string, content: string }[]}
 */
function vendoredEntries(frameworkRoot) {
  const sources = [
    ["standards", ".framework/standards"],
    ["docs/methodology", ".framework/methodology"],
    ["templates/adr", ".framework/templates/adr"],
    ["templates/framework/tooling", ".framework/tooling"],
  ];
  const licence = { kind: "managed", path: ".framework/LICENSE", content: fs.readFileSync(path.join(frameworkRoot, "LICENSE"), "utf8") };
  const vendored = sources.flatMap(([from, to]) =>
    listFiles(path.join(frameworkRoot, from)).map((file) => ({
      kind: "managed",
      path: `${to}/${file}`,
      content: fs.readFileSync(path.join(frameworkRoot, from, file), "utf8"),
    })),
  );
  return [licence, ...vendored];
}

/**
 * Skills copied into every skill directory the selected tools read (managed).
 * @param {string} frameworkRoot framework package root
 * @param {string[]} tools selected tools
 * @returns {{ kind: "managed", path: string, content: string }[]}
 */
function skillEntries(frameworkRoot, tools) {
  const files = listFiles(path.join(frameworkRoot, "skills"));
  return skillDirsFor(tools).flatMap((dir) =>
    files.map((file) => ({
      kind: "managed",
      path: `${dir}/${file}`,
      content: rewriteFrameworkPaths(fs.readFileSync(path.join(frameworkRoot, "skills", file), "utf8")),
    })),
  );
}

/**
 * Workflow that runs the gates from the default branch (managed: `ci-policy` accepts no edits).
 * @param {string} frameworkRoot framework package root
 * @param {boolean} gates whether the project uses the CI gates
 * @returns {{ kind: "managed", path: string, content: string }[]}
 */
function protectedGatesEntries(frameworkRoot, gates) {
  const file = "github/workflows/keel-gates.yml";
  return gates ? [{ kind: "managed", path: `.${file}`, content: fs.readFileSync(path.join(frameworkRoot, "templates", file), "utf8") }] : [];
}

/**
 * Files created once from templates (owned by the project afterwards).
 * @param {{ frameworkRoot: string, gates: boolean, values: Record<string, string> }} context
 * @returns {{ kind: "owned", path: string, source: string, content: string }[]}
 */
function ownedEntries({ frameworkRoot, gates, values }) {
  const template = (file) => render(fs.readFileSync(path.join(frameworkRoot, "templates", file), "utf8"), values);
  const entries = [
    ["AGENTS.md", "AGENTS.md"],
    ["CHANGELOG.md", "CHANGELOG.md"],
    ["docs/glossary.md", "docs/glossary.md"],
    ["docs/features/_template.md", "docs/features/_template.md"],
    [".github/pull_request_template.md", "github/pull_request_template.md"],
  ];
  if (gates) {
    entries.push(
      ["package.json", "package.json.tpl"],
      ["eslint.config.mjs", "eslint.config.mjs.tpl"],
      ["tsconfig.json", "tsconfig.json"],
      [".framework/config.json", "framework/config.json"],
      [".framework/approved-dependencies.json", "framework/approved-dependencies.json"],
      [".framework/action-pins.json", "framework/action-pins.json"],
      [".github/workflows/ci.yml", "github/workflows/ci.yml"],
      [".github/CODEOWNERS", "github/CODEOWNERS"],
    );
  }
  return entries.map(([target, source]) => ({ kind: "owned", path: target, source: `templates/${source}`, content: template(source), mergeManifest: target === "package.json" }));
}

/**
 * Files of the selected blueprints (owned; a `.tpl` suffix is stripped so that template
 * manifests such as `package.json.tpl` are not mistaken for the framework's own).
 * A manifest can mark reference files and directories as removable.
 * @param {string} frameworkRoot framework package root
 * @param {string[]} blueprints selected blueprint names
 * @param {Record<string, string>} values placeholder values
 * @returns {{ kind: "owned", path: string, content: string, blueprint: string, removable: boolean, mergeManifest: boolean }[]}
 */
function blueprintEntries(frameworkRoot, blueprints, values) {
  return blueprints.flatMap((name) => {
    const blueprintRoot = path.join(frameworkRoot, "blueprints", name);
    const root = path.join(blueprintRoot, "files");
    const manifest = JSON.parse(fs.readFileSync(path.join(blueprintRoot, "blueprint.json"), "utf8"));
    const removable = Object.values(manifest.removable ?? {}).flat();
    return listFiles(root).map((file) => {
      const target = file.replace(/\.tpl$/, "");
      return {
        kind: "owned",
        path: target,
        source: `blueprints/${name}/files/${file}`,
        content: render(fs.readFileSync(path.join(root, file), "utf8"), values),
        blueprint: name,
        mergeManifest: path.posix.basename(target) === "package.json",
        removable: removable.some((entry) => entry === target || (entry.endsWith("/") && target.startsWith(entry))),
      };
    });
  });
}

/**
 * Tool-specific adapters.
 * @param {string[]} tools selected tools
 * @param {string} version installed framework version
 * @param {object} manifest consumer package manifest
 * @returns {object[]}
 */
function toolEntries(tools, version, manifest) {
  const spec = manifest?.devDependencies?.["@keel/ai-framework"] ?? manifest?.dependencies?.["@keel/ai-framework"];
  const sha = /^git\+https:\/\/github\.com\/simocontini\/Keel\.git#([a-f0-9]{40})$/u.exec(spec)?.[1];
  const entries = instructionEntries(tools);
  if (tools.includes("claude")) entries.push({ kind: "json", path: ".claude/settings.json", fragment: claudeSettingsFragment(version, sha) });
  return entries;
}

/**
 * Derives a private workspace scope from a project name or a directory name.
 * @param {string} name project name
 * @returns {string} package-safe scope without the leading @
 */
function toWorkspaceScope(name) {
  const leaf = name.slice(name.lastIndexOf("/") + 1);
  return leaf.toLowerCase().replace(/[^a-z0-9._-]+/g, "-").replace(/^[._-]+|[._-]+$/g, "").slice(0, 120) || "keel-project";
}

/**
 * Builds the full plan for a project.
 * @param {{ frameworkRoot: string, projectRoot: string, tools: string[], profile: string, gates: boolean, blueprints?: string[], version: string }} options
 * @returns {object[]} plan entries
 */
export function buildPlan({ frameworkRoot, projectRoot, tools, profile, gates, blueprints = [], version }) {
  const manifest = JSON.parse(readText(path.join(projectRoot, "package.json")) ?? "{}");
  const name = typeof manifest?.name === "string" ? manifest.name : path.basename(projectRoot);
  const scope = toWorkspaceScope(name);
  const projectName = PACKAGE_NAME.test(name) ? name : scope;
  const values = { PROJECT_NAME: projectName, PROJECT_SCOPE: scope, PROFILE: profile, FRAMEWORK_VERSION: version };
  const owned = [...blueprintEntries(frameworkRoot, blueprints, values), ...ownedEntries({ frameworkRoot, gates, values })];
  return [...layoutEntries(profile), ...owned, ...vendoredEntries(frameworkRoot), ...protectedGatesEntries(frameworkRoot, gates), ...skillEntries(frameworkRoot, tools), ...toolEntries(tools, version, manifest)];
}
