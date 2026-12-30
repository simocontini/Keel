import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { spawnSync } from "node:child_process";
import { describe, it } from "node:test";
import { APPROVALS_FILE, blueprintDeclarations, missingApprovals } from "../installer/approvals.mjs";
import { bootstrapProject } from "../installer/bootstrap.mjs";
import { BRAND_FILE, buildBrandCss, HOME_FILE, INDEX_FILE } from "../installer/brand.mjs";
import { FRAMEWORK_ROOT } from "../installer/index.mjs";
import { PROJECT_FILE, validateProjectSettings } from "../installer/project.mjs";

const WEB = path.join(FRAMEWORK_ROOT, "blueprints/web-vite-shadcn/files/apps/web");
const NOW = new Date("2026-12-08T10:00:00.000Z");
const read = (file) => fs.readFileSync(file, "utf8");

/**
 * Lists custom property names declared in a CSS block.
 * @param {string} css stylesheet text
 * @returns {string[]}
 */
function declaredTokens(css) {
  return [...css.matchAll(/^\s+--([a-z0-9-]+):\s*([^;]+);/gm)].map((match) => [match[1], match[2]]);
}

describe("web-vite-shadcn blueprint", () => {
  it("exposes every colour token through the Tailwind bridge", () => {
    const light = read(path.join(WEB, "src/shared/ui/tokens.css")).split('[data-theme="dark"]')[0];
    const theme = read(path.join(WEB, "src/shared/ui/theme.css"));
    const colours = declaredTokens(light).filter(([, value]) => /^(?:#|rgba?\(|var\(--)/.test(value)).map(([name]) => name);
    assert.ok(colours.length > 50, `${colours.length} colour tokens`);
    for (const name of colours) assert.match(theme, new RegExp(`: var\\(--${name}\\);`), name);
    assert.match(theme, /--color-brand: var\(--accent\);/);
    assert.match(theme, /--color-accent: var\(--surface-sunken\);/);
  });

  it("vendors shadcn primitives with imports that resolve in the Keel layout", () => {
    const dir = path.join(WEB, "src/shared/ui/primitives");
    const files = fs.readdirSync(dir).filter((file) => file !== "NOTICE.md");
    assert.ok(files.includes("button.tsx") && files.includes("dialog.tsx"));
    for (const file of files) {
      const source = read(path.join(dir, file));
      assert.match(source, /^\/\/ Vendored from shadcn\/ui/, file);
      assert.doesNotMatch(source, /from "(?:cn|@\/registry\/[^"]*)"/, file);
    }
  });

  it("pins every dependency to an exact version", () => {
    const declarations = blueprintDeclarations(FRAMEWORK_ROOT, "web-vite-shadcn");
    assert.ok(declarations.some(({ name }) => name === "shadcn"));
    for (const { name, spec } of declarations) assert.match(spec, /^\d+\.\d+\.\d+$/, name);
  });
});

describe("brand overrides", () => {
  it("leaves the default accent untouched and derives both themes from a custom one", () => {
    assert.doesNotMatch(buildBrandCss("#2557d6"), /--accent:/);
    const css = buildBrandCss("#0A7F5A");
    assert.match(css, /:root, \[data-theme="light"\] \{\n {2}--accent: #0A7F5A;/);
    assert.match(css, /\[data-theme="dark"\] \{\n {2}--accent: color-mix\(in oklab, #0A7F5A 60%, white\);/);
    for (const token of ["accent-hover", "accent-text", "accent-soft", "accent-border", "focus-ring", "row-selected"]) {
      assert.equal(css.match(new RegExp(`--${token}:`, "g"))?.length, 2, token);
    }
  });
});

describe("blueprint dependency approvals", () => {
  it("adds only missing exact declarations", () => {
    const declarations = [{ name: "react", section: "dependencies", spec: "19.3.1" }, { name: "vite", section: "devDependencies", spec: "8.4.2" }];
    const approvals = { dependencies: [{ name: "react", section: "dependencies", spec: "19.3.1", reason: "x", approvedBy: "y", date: "2026-01-01" }] };
    const added = missingApprovals(approvals, [{ blueprint: "web", declarations }], { version: "1.0.0", date: "2026-12-08" });
    assert.deepEqual(added, [{
      name: "vite", section: "devDependencies", spec: "8.4.2",
      reason: "Installed by the Keel blueprint web", approvedBy: "Keel framework v1.0.0 (blueprint web)", date: "2026-12-08",
    }]);
  });

  it("installs the web app, approves its dependencies and applies the brand during bootstrap", () => {
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), "keel-web-"));
    fs.writeFileSync(path.join(dir, "package.json"), JSON.stringify({ name: "keel-starter" }));
    bootstrapProject(dir, { name: "Demo console", summary: "Back office for demo operators.", accent: "#0A7F5A" }, { now: NOW });
    for (const file of ["apps/web/index.html", "apps/web/components.json", "apps/web/src/app/main.tsx", "pnpm-workspace.yaml"]) {
      assert.ok(fs.existsSync(path.join(dir, file)), file);
    }
    assert.match(read(path.join(dir, BRAND_FILE)), /--accent: #0A7F5A;/);
    assert.match(read(path.join(dir, INDEX_FILE)), /<title>Demo console<\/title>/);
    assert.match(read(path.join(dir, HOME_FILE)), /\{"Demo console"\}/);
    const quoted = fs.mkdtempSync(path.join(os.tmpdir(), "keel-web-"));
    fs.writeFileSync(path.join(quoted, "package.json"), JSON.stringify({ name: "keel-starter" }));
    bootstrapProject(quoted, { name: 'Caffè & "Co" <beta>', summary: "Orders for the bar." }, { now: NOW });
    assert.match(read(path.join(quoted, INDEX_FILE)), /<title>Caffè &amp; &quot;Co&quot; &lt;beta&gt;<\/title>/);
    assert.ok(read(path.join(quoted, HOME_FILE)).includes('{"Caffè & \\"Co\\" <beta>"}'));
    assert.match(read(path.join(dir, "apps/web/package.json")), /"name": "@demo-console\/web"/);
    const approvals = JSON.parse(read(path.join(dir, APPROVALS_FILE))).dependencies;
    assert.equal(approvals.length, blueprintDeclarations(FRAMEWORK_ROOT, "web-vite-shadcn").length);
    assert.ok(approvals.every((entry) => entry.date === "2026-12-08" && entry.approvedBy.startsWith("Keel framework v")));
    const scripts = JSON.parse(read(path.join(dir, "package.json"))).scripts;
    assert.equal(scripts.test, "pnpm -r --if-present run test");
  });
});

describe("keel-admin-ui blueprint", () => {
  const UI = path.join(FRAMEWORK_ROOT, "blueprints/keel-admin-ui/files/apps/web/src/shared/ui");
  const DOCS = path.join(FRAMEWORK_ROOT, "blueprints/keel-admin-ui/files/docs/design-system");

  it("implements every component documented by the design system", () => {
    const documented = fs.readdirSync(path.join(DOCS, "components")).filter((name) => fs.statSync(path.join(DOCS, "components", name)).isDirectory());
    assert.ok(documented.length >= 30, `${documented.length} documented components`);
    const implemented = new Set(fs.readdirSync(UI).map((file) => file.replace(/\.tsx$/, "")));
    const reference = new Set(["Cover"]);
    for (const name of documented.filter((entry) => !reference.has(entry))) assert.ok(implemented.has(name), name);
  });

  it("styles components with the design system bundle and tokens only", () => {
    const css = read(path.join(UI, "admin-ui.css"));
    assert.doesNotMatch(css.replace(/\/\*[\s\S]*?\*\//g, ""), /#[0-9a-f]{3,8}\b|rgba?\(/i);
    for (const file of fs.readdirSync(UI).filter((name) => /^[A-Z].*\.tsx$/.test(name))) {
      const source = read(path.join(UI, file));
      assert.match(source, /^import "\.\/admin-ui\.css";/, file);
      assert.doesNotMatch(source, /#[0-9a-f]{6}\b/i, file);
    }
  });

  it("adds no dependency beyond the web app", () => {
    assert.deepEqual(blueprintDeclarations(FRAMEWORK_ROOT, "keel-admin-ui"), []);
  });

  it("is installed with the web app for the default design system and sets the page language", () => {
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), "keel-admin-"));
    fs.writeFileSync(path.join(dir, "package.json"), JSON.stringify({ name: "keel-starter" }));
    const { log } = bootstrapProject(dir, { name: "Demo console", summary: "Back office for demo operators.", locale: "en" }, { now: NOW });
    for (const file of ["apps/web/src/shared/ui/DataTable.tsx", "apps/web/src/shared/ui/admin-ui.css", "docs/design-system/README.md"]) {
      assert.ok(fs.existsSync(path.join(dir, file)), file);
    }
    assert.match(read(path.join(dir, INDEX_FILE)), /<html lang="en"/);
    assert.ok(log.some((entry) => entry.path === INDEX_FILE));
    const custom = fs.mkdtempSync(path.join(os.tmpdir(), "keel-custom-"));
    fs.mkdirSync(path.join(custom, "design"));
    bootstrapProject(custom, { name: "Demo console", summary: "Back office for demo operators.", design: "custom", source: "design/" }, { now: NOW });
    assert.ok(fs.existsSync(path.join(custom, "apps/web/src/shared/ui/theme.css")));
    assert.ok(!fs.existsSync(path.join(custom, "apps/web/src/shared/ui/DataTable.tsx")));
    assert.match(read(path.join(custom, INDEX_FILE)), /<html lang="it"/);
  });
});

describe("custom design follow-up and forced re-runs", () => {
  const BIN = path.join(FRAMEWORK_ROOT, "bin/keel.mjs");
  const starter = (prefix) => {
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), prefix));
    fs.writeFileSync(path.join(dir, "package.json"), JSON.stringify({ name: "keel-starter" }));
    return dir;
  };
  const answers = { name: "Demo console", summary: "Back office for demo operators." };

  it("records that custom design tokens are still to be applied", () => {
    const custom = starter("keel-pending-");
    fs.mkdirSync(path.join(custom, "design"));
    const { settings } = bootstrapProject(custom, { ...answers, design: "custom", source: "design/" }, { now: NOW });
    assert.equal(settings.design.tokensPending, true);
    const { settings: plain } = bootstrapProject(starter("keel-plain-"), answers, { now: NOW });
    assert.equal(plain.design.tokensPending, undefined);
    assert.ok(validateProjectSettings({ ...settings, design: { ...settings.design, tokensPending: "yes" } }).some((error) => error.includes("tokensPending")));
    assert.deepEqual(validateProjectSettings({ ...settings, design: { ...settings.design, tokensPending: false } }), []);
  });

  it("reports pending custom tokens in keel status until the skill clears them", () => {
    const custom = starter("keel-status-");
    fs.mkdirSync(path.join(custom, "design"));
    bootstrapProject(custom, { ...answers, design: "custom", source: "design/" }, { now: NOW });
    const pending = spawnSync(process.execPath, [BIN, "status"], { cwd: custom, encoding: "utf8" });
    assert.match(pending.stderr, /Custom design tokens from design\/ are not applied yet/);
    const file = path.join(custom, PROJECT_FILE);
    const settings = JSON.parse(read(file));
    fs.writeFileSync(file, JSON.stringify({ ...settings, design: { ...settings.design, tokensPending: false } }));
    const done = spawnSync(process.execPath, [BIN, "status"], { cwd: custom, encoding: "utf8" });
    assert.doesNotMatch(done.stderr, /Custom design tokens/);
  });

  it("rewrites brand.css on a forced re-run only while it is still the generated file", () => {
    const untouched = starter("keel-brand-");
    bootstrapProject(untouched, { ...answers, accent: "#0A7F5A" }, { now: NOW });
    bootstrapProject(untouched, { ...answers, accent: "#B42318", force: true }, { now: NOW });
    assert.match(read(path.join(untouched, BRAND_FILE)), /--accent: #B42318;/);
    const edited = starter("keel-brand-");
    bootstrapProject(edited, { ...answers, accent: "#0A7F5A" }, { now: NOW });
    const mine = `${read(path.join(edited, BRAND_FILE))}\n/* tuned by hand */\n`;
    fs.writeFileSync(path.join(edited, BRAND_FILE), mine);
    const { log } = bootstrapProject(edited, { ...answers, accent: "#B42318", force: true }, { now: NOW });
    assert.equal(read(path.join(edited, BRAND_FILE)), mine);
    assert.ok(log.some((entry) => entry.path === BRAND_FILE && entry.action === "kept (edited)"));
  });

  it("keeps brand.css on a forced re-run when the previous accent cannot be read", () => {
    for (const broken of ["{ not json", JSON.stringify({ design: { accent: 42 } })]) {
      const dir = starter("keel-brand-");
      bootstrapProject(dir, { ...answers, accent: "#0A7F5A" }, { now: NOW });
      const before = read(path.join(dir, BRAND_FILE));
      fs.writeFileSync(path.join(dir, PROJECT_FILE), broken);
      const { log } = bootstrapProject(dir, { ...answers, accent: "#B42318", force: true }, { now: NOW });
      assert.equal(read(path.join(dir, BRAND_FILE)), before, broken);
      assert.ok(log.some((entry) => entry.path === BRAND_FILE && entry.action === "kept (edited)"), broken);
    }
  });
});
