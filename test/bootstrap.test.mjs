import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { describe, it } from "node:test";
import { checkProject } from "../checks/index.mjs";
import { blueprintsForDesign, bootstrapProject, isBootstrapped, STARTER_TEST_SCRIPT, toPackageName } from "../installer/bootstrap.mjs";
import { STARTER_NAME } from "../installer/diagnosis.mjs";
import { FRAMEWORK_VERSION, readLock, verify } from "../installer/index.mjs";
import { buildProjectSettings, DEFAULT_ACCENT, PROJECT_FILE, readProjectSettings, validateProjectSettings } from "../installer/project.mjs";

const BIN = path.resolve(import.meta.dirname, "../bin/keel.mjs");
const NOW = new Date("2026-12-08T10:00:00.000Z");
const ANSWERS = { name: "Demo console", summary: "Back office for demo operators." };

/**
 * Creates an empty project directory with a package.json.
 * @returns {string}
 */
function createProject() {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "keel-bootstrap-"));
  fs.writeFileSync(path.join(dir, "package.json"), JSON.stringify({ name: "demo-console" }));
  return dir;
}

/**
 * Writes the project file with the given content.
 * @param {string} dir project root
 * @param {string} content raw file content
 */
function writeProjectFile(dir, content) {
  fs.mkdirSync(path.join(dir, ".framework"), { recursive: true });
  fs.writeFileSync(path.join(dir, PROJECT_FILE), content);
}

describe("review mode", () => {
  const CONFIG = ".framework/config.json";
  const read = (dir) => JSON.parse(fs.readFileSync(path.join(dir, CONFIG), "utf8"));

  it("records whether the developer works alone or in a team and keeps the other settings", () => {
    const dir = createProject();
    bootstrapProject(dir, { ...ANSWERS, review: "team" }, { now: NOW });
    const { workflow, ci } = read(dir);
    assert.deepEqual(workflow, { mode: "balanced", staging: "off", review: "team" });
    assert.ok(ci.requiredCommands.length > 0);
  });

  it("writes nothing without an answer and refuses an unknown one before touching the project", () => {
    const dir = createProject();
    assert.throws(() => bootstrapProject(dir, { ...ANSWERS, review: "nobody" }, { now: NOW }), /solo or team/);
    assert.equal(fs.existsSync(path.join(dir, ".framework")), false);
    bootstrapProject(dir, ANSWERS, { now: NOW });
    assert.equal(read(dir).workflow.review, undefined);
  });
});

describe("project settings", () => {
  it("builds valid defaults from the minimum answers", () => {
    const settings = buildProjectSettings(ANSWERS, { version: "1.2.3", now: NOW });
    assert.deepEqual(validateProjectSettings(settings), []);
    assert.equal(settings.design.system, "keel-admin-ui");
    assert.equal(settings.design.accent, DEFAULT_ACCENT);
    assert.equal(settings.design.locale, "it-tu");
    assert.equal(settings.design.assistant, false);
    assert.deepEqual(settings.bootstrap, { completedAt: "2026-12-08T10:00:00.000Z", framework: "1.2.3" });
  });

  it("reports every invalid answer", () => {
    const settings = buildProjectSettings(
      { name: " ", summary: "", design: "material", accent: "blue", locale: "fr", logo: "../logo.svg" },
      { version: "1.2.3", now: NOW },
    );
    const errors = validateProjectSettings(settings).join("\n");
    for (const field of ["product.name", "product.summary", "design.system", "design.accent", "design.locale", "design.logo"]) {
      assert.match(errors, new RegExp(field.replace(".", "\\.")), field);
    }
  });

  it("requires a source for a custom design system", () => {
    const settings = buildProjectSettings({ ...ANSWERS, design: "custom" }, { version: "1.2.3", now: NOW });
    assert.match(validateProjectSettings(settings).join("\n"), /design\.source/);
  });

  it("rejects other shapes and schema versions", () => {
    assert.equal(validateProjectSettings([]).length, 1);
    assert.match(validateProjectSettings({ schemaVersion: 2 })[0], /schemaVersion/);
  });
});

describe("keel bootstrap", () => {
  it("installs the framework and records the answers in a new project", () => {
    const dir = createProject();
    const { settings, log } = bootstrapProject(dir, { ...ANSWERS, accent: "#0A7F5A", assistant: true, locale: "en" }, { now: NOW });
    assert.equal(readLock(dir).framework, FRAMEWORK_VERSION);
    assert.deepEqual(verify(dir), []);
    assert.deepEqual(readProjectSettings(dir), settings);
    assert.equal(settings.design.accent, "#0A7F5A");
    assert.ok(log.some((entry) => entry.path === PROJECT_FILE && entry.action === "created"));
    assert.ok(isBootstrapped(readProjectSettings(dir)));
  });

  it("keeps an existing installation and its settings", () => {
    const dir = createProject();
    spawnSync(process.execPath, [BIN, "init", "--tools", "codex", "--no-gates"], { cwd: dir, encoding: "utf8" });
    bootstrapProject(dir, ANSWERS, { now: NOW });
    const lock = readLock(dir);
    assert.deepEqual(lock.tools, ["codex"]);
    assert.equal(lock.gates, false);
  });

  it("refuses to run twice unless forced", () => {
    const dir = createProject();
    bootstrapProject(dir, ANSWERS, { now: NOW });
    assert.throws(() => bootstrapProject(dir, ANSWERS, { now: NOW }), /already records a completed bootstrap/);
    bootstrapProject(dir, { ...ANSWERS, accent: "#111111", force: true }, { now: NOW });
    assert.equal(readProjectSettings(dir).design.accent, "#111111");
  });

  it("writes nothing on invalid answers or a dry run", () => {
    const dir = createProject();
    assert.throws(() => bootstrapProject(dir, { ...ANSWERS, accent: "red" }), /design\.accent/);
    bootstrapProject(dir, ANSWERS, { dryRun: true });
    assert.equal(readProjectSettings(dir), null);
    assert.equal(readLock(dir), null);
  });

  it("renames a project created from the starter template", () => {
    const dir = createProject();
    fs.writeFileSync(path.join(dir, "package.json"), JSON.stringify({ name: STARTER_NAME, private: true }));
    spawnSync(process.execPath, [BIN, "init"], { cwd: dir, encoding: "utf8" });
    fs.writeFileSync(path.join(dir, "CHANGELOG.md"), "# Changelog\n\n## [Unreleased]\n\n### Changed\n- Starter history: framework pinned to abc1234.\n");
    assert.match(fs.readFileSync(path.join(dir, "AGENTS.md"), "utf8"), /^# AGENTS\.md — keel-starter\n/);
    bootstrapProject(dir, ANSWERS, { now: NOW });
    const manifest = JSON.parse(fs.readFileSync(path.join(dir, "package.json"), "utf8"));
    assert.equal(manifest.name, "demo-console");
    assert.equal(manifest.private, true);
    assert.match(fs.readFileSync(path.join(dir, "AGENTS.md"), "utf8"), /^# AGENTS\.md — Demo console\n/);
    const changelog = fs.readFileSync(path.join(dir, "CHANGELOG.md"), "utf8");
    assert.doesNotMatch(changelog, /Starter history/);
    assert.match(changelog, /## \[Unreleased\]\n\n### Added\n- Demo console created from the Keel starter \(framework v/);
    assert.equal(toPackageName("  Ops & Billing!  "), "ops-billing");
  });

  it("keeps the product changelog when a forced bootstrap runs again", () => {
    const dir = createProject();
    fs.writeFileSync(path.join(dir, "package.json"), JSON.stringify({ name: STARTER_NAME, private: true }));
    const answers = { ...ANSWERS, name: "Keel starter" };
    bootstrapProject(dir, answers, { now: NOW });
    fs.appendFileSync(path.join(dir, "CHANGELOG.md"), "- Bookings feature.\n");
    bootstrapProject(dir, { ...answers, force: true }, { now: NOW });
    assert.match(fs.readFileSync(path.join(dir, "CHANGELOG.md"), "utf8"), /- Bookings feature\.\n/);
  });

  it("replaces the starter's placeholder test script with the blueprint's", () => {
    const dir = createProject();
    fs.writeFileSync(path.join(dir, "package.json"), JSON.stringify({ name: STARTER_NAME, private: true, scripts: { test: STARTER_TEST_SCRIPT } }));
    bootstrapProject(dir, ANSWERS, { now: NOW });
    const manifest = JSON.parse(fs.readFileSync(path.join(dir, "package.json"), "utf8"));
    assert.equal(manifest.scripts.test, "pnpm -r --if-present run test");
  });

  it("keeps a project's own test script", () => {
    const dir = createProject();
    fs.writeFileSync(path.join(dir, "package.json"), JSON.stringify({ name: STARTER_NAME, private: true, scripts: { test: "vitest run" } }));
    bootstrapProject(dir, ANSWERS, { now: NOW });
    assert.equal(JSON.parse(fs.readFileSync(path.join(dir, "package.json"), "utf8")).scripts.test, "vitest run");
  });

  it("selects only blueprints this framework version provides", () => {
    assert.deepEqual(blueprintsForDesign("keel-admin-ui", []), []);
    assert.deepEqual(blueprintsForDesign("unknown"), []);
  });

  it("runs from the CLI and status stops warning afterwards", () => {
    const dir = createProject();
    spawnSync(process.execPath, [BIN, "init"], { cwd: dir, encoding: "utf8" });
    const before = spawnSync(process.execPath, [BIN, "status"], { cwd: dir, encoding: "utf8" });
    assert.match(before.stderr, /bootstrap-mvp/);
    const run = spawnSync(process.execPath, [
      BIN, "bootstrap", "--name", "Demo console", "--summary", "Back office for demo operators.",
      "--accent", "#2557D6", "--assistant", "no", "--locale", "it-lei",
    ], { cwd: dir, encoding: "utf8" });
    assert.equal(run.status, 0, run.stderr);
    assert.equal(readProjectSettings(dir).design.locale, "it-lei");
    const after = spawnSync(process.execPath, [BIN, "status"], { cwd: dir, encoding: "utf8" });
    assert.doesNotMatch(after.stderr, /bootstrap-mvp/);
  });

  it("reports invalid CLI answers with exit code 2", () => {
    const dir = createProject();
    const run = spawnSync(process.execPath, [BIN, "bootstrap", "--name", "Demo", "--summary", "Demo.", "--assistant", "maybe"], { cwd: dir, encoding: "utf8" });
    assert.equal(run.status, 2);
    assert.match(run.stderr, /--assistant takes yes or no/);
    const empty = spawnSync(process.execPath, [BIN, "bootstrap", "--name", "Demo", "--summary", "Demo.", "--design", "--locale", "en"], { cwd: dir, encoding: "utf8" });
    assert.equal(empty.status, 2);
    assert.match(empty.stderr, /--design needs a value/);
    assert.equal(readProjectSettings(dir), null);
  });

  it("replaces a malformed project file with --force", () => {
    const dir = createProject();
    writeProjectFile(dir, "{ broken");
    assert.throws(() => bootstrapProject(dir, ANSWERS, { now: NOW }), SyntaxError);
    bootstrapProject(dir, { ...ANSWERS, force: true }, { now: NOW });
    assert.equal(readProjectSettings(dir).product.name, "Demo console");
  });
});

describe("keel-check project", () => {
  it("passes with a note when the project file is missing", () => {
    const result = checkProject({ cwd: createProject() });
    assert.deepEqual(result.errors, []);
    assert.match(result.notes[0], /bootstrap-mvp/);
  });

  it("fails on a missing file when the project requires it", () => {
    const result = checkProject({ cwd: createProject(), config: { project: { required: true } } });
    assert.match(result.errors[0], /not found/);
  });

  it("allows the missing file only in a GitHub template repository", () => {
    const required = { project: { required: true } };
    const template = checkProject({ cwd: createProject(), config: required, env: { FRAMEWORK_TEMPLATE_REPOSITORY: "true" } });
    assert.deepEqual(template.errors, []);
    assert.match(template.notes[0], /template repository/);
    const product = checkProject({ cwd: createProject(), config: required, env: { FRAMEWORK_TEMPLATE_REPOSITORY: "false" } });
    assert.match(product.errors[0], /not found/);
  });

  it("passes for a bootstrapped project", () => {
    const dir = createProject();
    bootstrapProject(dir, ANSWERS, { now: NOW });
    assert.deepEqual(checkProject({ cwd: dir }).errors, []);
  });

  it("fails on invalid JSON, schema errors and missing design files", () => {
    const dir = createProject();
    writeProjectFile(dir, "{ not json");
    assert.match(checkProject({ cwd: dir }).errors[0], /not valid JSON/);
    writeProjectFile(dir, JSON.stringify({ schemaVersion: 1 }));
    assert.ok(checkProject({ cwd: dir }).errors.length >= 3);
    const settings = buildProjectSettings({ ...ANSWERS, logo: "design/logo.svg" }, { version: "1.2.3", now: NOW });
    writeProjectFile(dir, JSON.stringify(settings));
    assert.match(checkProject({ cwd: dir }).errors.join("\n"), /design\.logo points to 'design\/logo\.svg'/);
    fs.mkdirSync(path.join(dir, "design/logo.svg"), { recursive: true });
    assert.match(checkProject({ cwd: dir }).errors.join("\n"), /is not a file/);
  });
});
