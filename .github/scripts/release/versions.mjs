/**
 * Keeps the version in step in the manifests, the plugins, the install commands, the changelog and
 * the release notes.
 */
import fs from "node:fs";
import path from "node:path";
import { listFiles, sha256 } from "../../../installer/files.mjs";
import { TEMPLATE_HISTORY } from "../../../installer/upgrade.mjs";

const MANIFESTS = ["package.json", ".claude-plugin/marketplace.json", "plugins/keel/.claude-plugin/plugin.json", "plugins/keel-guard/.claude-plugin/plugin.json"];
const GUIDES = ["README.md", "README.it.md", "docs/getting-started.en.md", "docs/getting-started.it.md"];
const TEMPLATE = "templates/package.json.tpl";
const MANIFEST_VERSION = /"version": "([^"]+)"/gu;
const INSTALL_VERSION = /Keel\.git#v(\d+\.\d+\.\d+)/gu;
const UNRELEASED = /^## \[Unreleased\]\n([\s\S]*?)(?=^## \[\d)/mu;
/** Roadmap lines tell the history: a new release does not rewrite them. */
const ROADMAP_LINE = /^- \*\*v\d/u;

const NOTES = {
  en: { link: ["it", "Note di rilascio in italiano"], intro: "Release notes for the tag", highlights: "Highlights", upgrade: "Upgrade" },
  it: { link: ["en", "English notes"], intro: "Note di rilascio per il tag", highlights: "Novità", upgrade: "Aggiornamento" },
};

/** @typedef {{ file: string, content: string }} Change */

const read = (root, file) => fs.readFileSync(path.join(root, file), "utf8");

/**
 * Lists the release notes of a version.
 * @param {string} version release version
 * @returns {{ language: "en" | "it", file: string }[]}
 */
function notesFiles(version) {
  return Object.keys(NOTES).map((language) => ({ language, file: `docs/releases/v${version}.${language}.md` }));
}

/**
 * Reads the version the repository declares.
 * @param {string} root repository root
 * @returns {string}
 */
export function currentVersion(root) {
  return JSON.parse(read(root, "package.json")).version;
}

/**
 * Reads the ESLint and TypeScript ranges that Keel installs in a product.
 * @param {string} root repository root
 * @returns {Record<string, string>}
 */
export function installedTools(root) {
  const { eslint, typescript } = JSON.parse(read(root, TEMPLATE)).devDependencies;
  return { eslint, typescript };
}

/**
 * Checks the requested version.
 * @param {string} version new version
 * @param {string} current declared version
 */
function checkNewer(version, current) {
  if (!/^\d+\.\d+\.\d+$/u.test(version)) throw new Error(`'${version}' is not a version: use X.Y.Z.`);
  if (version === current || version.localeCompare(current, "en", { numeric: true }) < 0) throw new Error(`${version} must be newer than ${current}.`);
}

/**
 * Updates a README or a guide: current release, install commands and the tools they install.
 * @param {string} text current text
 * @param {{ version: string, current: string, tools: Record<string, string> }} release versions to write
 * @returns {string}
 */
function updateGuide(text, { version, current, tools }) {
  const updateLine = (line) => {
    if (ROADMAP_LINE.test(line)) return line;
    const moved = line.replaceAll(`v${current}`, `v${version}`);
    return moved.includes("Keel.git#") ? moved.replace(/"(eslint|typescript)@[^"]+"/gu, (_, name) => `"${name}@${tools[name]}"`) : moved;
  };
  return text.split("\n").map(updateLine).join("\n");
}

/**
 * Writes the outline of the release notes. A person replaces every TODO.
 * @param {"en" | "it"} language notes language
 * @param {string} version release version
 * @returns {string}
 */
function notesOutline(language, version) {
  const { link: [other, label], intro, highlights, upgrade } = NOTES[language];
  return `# Keel AI framework v${version}\n\n${intro} \`v${version}\`. [${label}](v${version}.${other}.md)\n\n## ${highlights}\n\n- TODO\n\n## ${upgrade}\n\n1. TODO\n`;
}

/**
 * Lists the files a product receives once and then owns.
 * @param {string} root repository root
 * @returns {string[]} paths from the root
 */
function templateSources(root) {
  return ["templates", "blueprints"].flatMap((folder) => listFiles(path.join(root, folder)).map((file) => `${folder}/${file}`))
    .filter((file) => file.startsWith("templates/") || file.split("/")[2] === "files");
}

/**
 * Records in which release each template was added and last changed.
 * @param {string} root repository root
 * @param {string} version release that contains the templates
 * @param {import("../../../installer/upgrade.mjs").TemplateHistory} previous history up to the release before
 * @returns {import("../../../installer/upgrade.mjs").TemplateHistory}
 */
export function updateTemplateHistory(root, version, previous) {
  return Object.fromEntries(templateSources(root).map((file) => {
    const sha = sha256(read(root, file).replaceAll("\r\n", "\n")).slice(0, 12);
    const known = previous[file];
    return [file, known?.sha === sha ? known : { sha, added: known?.added ?? version, changed: version }];
  }));
}

/**
 * Plans the files of a release without writing them.
 * @param {string} root repository root
 * @param {string} version new version
 * @param {string} date release date, YYYY-MM-DD
 * @returns {Change[]}
 */
export function planPrepare(root, version, date) {
  const current = currentVersion(root);
  checkNewer(version, current);
  const changelog = read(root, "CHANGELOG.md");
  if (!UNRELEASED.exec(changelog)?.[1].trim()) throw new Error("CHANGELOG.md has nothing under [Unreleased]: there is nothing to release.");
  const release = { version, current, tools: installedTools(root) };
  const changes = [
    ...MANIFESTS.map((file) => ({ file, content: read(root, file).replaceAll(`"version": "${current}"`, `"version": "${version}"`) })),
    ...GUIDES.map((file) => ({ file, content: updateGuide(read(root, file), release) })),
    { file: "CHANGELOG.md", content: changelog.replace("## [Unreleased]\n", `## [Unreleased]\n\n## [${version}] - ${date}\n`) },
    { file: TEMPLATE_HISTORY, content: `${JSON.stringify(updateTemplateHistory(root, version, JSON.parse(read(root, TEMPLATE_HISTORY))), null, 1)}\n` },
  ];
  const missing = notesFiles(version).filter(({ file }) => !fs.existsSync(path.join(root, file)));
  return [...changes, ...missing.map(({ language, file }) => ({ file, content: notesOutline(language, version) }))];
}

/**
 * Writes planned files.
 * @param {string} root folder
 * @param {Change[]} changes planned files
 */
export function applyChanges(root, changes) {
  for (const { file, content } of changes) fs.writeFileSync(path.join(root, file), content);
}

/**
 * Lists the places that do not agree with the version in package.json, and unfinished notes.
 * @param {string} root repository root
 * @returns {string[]}
 */
export function versionProblems(root) {
  const version = currentVersion(root);
  const mismatches = (files, pattern) => files.flatMap((file) => {
    const found = new Set([...read(root, file).matchAll(pattern)].map((match) => match[1]));
    return [...found].filter((item) => item !== version).map((item) => `${file}: found ${item}, expected ${version}.`);
  });
  const released = /^## \[(\d[^\]]*)\]/mu.exec(read(root, "CHANGELOG.md"))?.[1];
  const notes = notesFiles(version).flatMap(({ file }) => {
    if (!fs.existsSync(path.join(root, file))) return [`${file} is missing.`];
    return read(root, file).includes("TODO") ? [`${file} still contains TODO.`] : [];
  });
  return [
    ...mismatches(MANIFESTS, MANIFEST_VERSION),
    ...mismatches(GUIDES, INSTALL_VERSION),
    ...(released === version ? [] : [`CHANGELOG.md: the latest section is ${released}, expected ${version}.`]),
    ...notes,
  ];
}
