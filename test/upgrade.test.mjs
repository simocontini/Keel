import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { describe, it } from "node:test";
import { DEFAULT_CONFIG } from "../checks/index.mjs";
import { CHECK_NAMES } from "../checks/cli.mjs";
import { buildPlan } from "../installer/plan.mjs";
import { BLUEPRINTS, FRAMEWORK_ROOT, FRAMEWORK_VERSION, install, readLock, verify } from "../installer/index.mjs";
import { changedTemplates, listNotCreated, migrationsBetween, TEMPLATE_HISTORY } from "../installer/upgrade.mjs";
import { updateTemplateHistory } from "../.github/scripts/release/versions.mjs";

const BIN = path.join(FRAMEWORK_ROOT, "bin/keel.mjs");
const read = (file) => fs.readFileSync(path.join(FRAMEWORK_ROOT, file), "utf8");
const history = JSON.parse(read(TEMPLATE_HISTORY));
const temporary = () => fs.mkdtempSync(path.join(os.tmpdir(), "keel-upgrade-"));

const CHANGELOG = `# Changelog

## [Unreleased]

### Added
- Not released. Migration: never shown.

## [0.10.0] - 2027-02-01

### Added
- Register of things, for X. It helps. Migration (optional): run \`keel add things\`.
- Nothing to do here.

## [0.9.0] - 2027-01-01

### Changed
- Linter two replaces linter one. Migration: none. Set it off if you like.
- Big file moved.
  It spans lines.

  Migration: move
  the file.

### Fixed
- After it. Migration: last step.

## [0.8.0] - 2026-12-01

### Added
- Old. Migration: old step.
`;

/** Installs Keel in an empty project and pretends an earlier release did it. */
function projectFrom(version, { spec = "git+https://github.com/simocontini/Keel.git#v1.2.3", tools = ["codex"] } = {}) {
  const dir = temporary();
  fs.writeFileSync(path.join(dir, "package.json"), JSON.stringify({ name: "demo", devDependencies: { "@keel/ai-framework": spec } }));
  install(dir, { tools });
  const lock = path.join(dir, ".framework/lock.json");
  fs.writeFileSync(lock, JSON.stringify({ ...readLock(dir), framework: version }));
  return dir;
}

const keel = (dir, ...args) => {
  const { stdout, stderr, status } = spawnSync(process.execPath, [BIN, ...args], { cwd: dir, encoding: "utf8" });
  return { text: stdout + stderr, status };
};

describe("migration steps of the changelog", () => {
  it("lists the releases after the project's one, oldest first, without entries that need nothing", () => {
    assert.deepEqual(migrationsBetween(CHANGELOG, "0.8.0", "0.10.0"), [
      { version: "0.9.0", title: "Big file moved", text: "move the file.", isOptional: false },
      { version: "0.9.0", title: "After it", text: "last step.", isOptional: false },
      { version: "0.10.0", title: "Register of things, for X", text: "run `keel add things`.", isOptional: true },
    ]);
  });

  it("is empty for the same release and stops at the installed one", () => {
    assert.deepEqual(migrationsBetween(CHANGELOG, "0.10.0", "0.10.0"), []);
    assert.deepEqual(migrationsBetween(CHANGELOG, "0.6.0", "0.8.0").map(({ text }) => text), ["old step."]);
  });

  it("reads every migration note of the real changelog", () => {
    const released = read("CHANGELOG.md").split(/^## \[Unreleased\]\n[\s\S]*?(?=^## \[)/mu)[1];
    const notes = released.match(/Migration(?: \(optional\)| for an existing project)?: (?!none\b)/gu).length;
    assert.equal(migrationsBetween(read("CHANGELOG.md"), "0.0.0", FRAMEWORK_VERSION).length, notes);
  });
});

describe("templates that changed", () => {
  const entry = (file, source, content = "new\n") => ({ kind: "owned", path: file, source, content });
  const records = {
    "templates/old": { sha: "1", added: "0.4.0", changed: "0.5.0" },
    "templates/changed": { sha: "2", added: "0.4.0", changed: "0.9.0" },
    "templates/added": { sha: "3", added: "0.9.0", changed: "0.9.0" },
  };

  it("names a changed template when the project's copy differs, and a new one when it is missing", () => {
    const projectRoot = temporary();
    for (const [file, content] of Object.entries({ same: "new\r\n", mine: "mine\n", old: "mine\n" })) fs.writeFileSync(path.join(projectRoot, file), content);
    const plan = [entry("same", "templates/changed"), entry("mine", "templates/changed"), entry("old", "templates/old"), entry("deleted", "templates/changed"), entry("fresh", "templates/added")];
    assert.deepEqual(changedTemplates(plan, { projectRoot, history: records, from: "0.8.0" }), [
      { path: "mine", source: "templates/changed", isNew: false },
      { path: "fresh", source: "templates/added", isNew: true },
    ]);
    assert.deepEqual(listNotCreated(plan, { projectRoot, history: records, lock: { framework: "0.8.0" } }), ["fresh"]);
    assert.deepEqual(listNotCreated(plan, { projectRoot, history: records, lock: { framework: "0.9.0", notCreated: ["fresh"] } }), ["fresh"]);
  });

  it("knows the history of every file a product owns", () => {
    const plan = buildPlan({ frameworkRoot: FRAMEWORK_ROOT, projectRoot: temporary(), tools: [], profile: "ts-fullstack", gates: true, blueprints: BLUEPRINTS, version: FRAMEWORK_VERSION });
    const owned = plan.filter(({ kind, layout }) => kind === "owned" && !layout);
    assert.deepEqual(owned.filter(({ source }) => !fs.existsSync(path.join(FRAMEWORK_ROOT, source ?? "missing"))).map(({ path: file }) => file), []);
    const next = updateTemplateHistory(FRAMEWORK_ROOT, "9.9.9", history);
    assert.deepEqual(owned.filter(({ source }) => !next[source]).map(({ source }) => source), []);
  });

  it("records a release only for the templates that changed in it", () => {
    const root = temporary();
    fs.mkdirSync(path.join(root, "templates"));
    fs.writeFileSync(path.join(root, "templates/a"), "a\n");
    fs.writeFileSync(path.join(root, "templates/b"), "b\n");
    const first = updateTemplateHistory(root, "1.0.0", {});
    fs.writeFileSync(path.join(root, "templates/a"), "a\r\n");
    fs.writeFileSync(path.join(root, "templates/b"), "changed\n");
    const second = updateTemplateHistory(root, "1.1.0", first);
    assert.deepEqual(second["templates/a"], first["templates/a"]);
    assert.deepEqual([second["templates/b"].added, second["templates/b"].changed], ["1.0.0", "1.1.0"]);
  });
});

describe("keel sync after an upgrade", () => {
  it("prints the approval, the steps, the newer templates and how to read them again", () => {
    const dir = projectFrom("0.6.0", { tools: ["claude"] });
    fs.appendFileSync(path.join(dir, "AGENTS.md"), "Our own rule.\n");
    const { text, status } = keel(dir, "sync");
    assert.equal(status, 0);
    assert.match(text, /approved-dependencies\.json record @keel\/ai-framework with the spec "git\+https:[^"]+#v1\.2\.3"/);
    assert.match(text, /0\.7\.0 · ESLint 10[\s\S]*pnpm add -Dw eslint@/);
    assert.ok(text.indexOf("0.7.0 · ESLint 10") < text.indexOf("Optional:"));
    assert.match(text, /AGENTS\.md\n\s+node_modules\/@keel\/ai-framework\/templates\/AGENTS\.md/);
    assert.match(text, /claude plugin update keel@keel/);
    assert.match(text, /keel sync --dry-run --from 0\.6\.0/);
    assert.match(fs.readFileSync(path.join(dir, "AGENTS.md"), "utf8"), /Our own rule/);
    assert.doesNotMatch(keel(dir, "sync").text, /0\.7\.0 ·/, "the steps belong to one upgrade");
    assert.match(keel(dir, "sync", "--dry-run", "--from", "0.6.0").text, /0\.7\.0 · ESLint 10/);
    assert.equal(keel(dir, "sync", "--from", "last").status, 2);
  });

  it("does not ask for a template newer than the project, also at the next sync", () => {
    const file = "apps/web/src/shared/ui/primitives/NOTICE.md";
    const dir = projectFrom("0.6.0");
    install(dir, { ...readLock(dir), blueprints: ["web-vite-shadcn"], applyBlueprints: ["web-vite-shadcn"] });
    fs.rmSync(path.join(dir, file));
    const lock = path.join(dir, ".framework/lock.json");
    fs.writeFileSync(lock, JSON.stringify({ ...readLock(dir), framework: "0.6.0" }));
    for (let run = 0; run < 2; run += 1) {
      install(dir, { ...readLock(dir), applyBlueprints: [] });
      assert.deepEqual(readLock(dir).notCreated, [file]);
      assert.deepEqual(verify(dir), []);
    }
    fs.rmSync(path.join(dir, "AGENTS.md"));
    assert.match(verify(dir).join("\n"), /Missing AGENTS\.md/);
  });
});

describe("stable interfaces", () => {
  const usage = /Usage: Keel <([^>]+)>/u.exec(read("bin/keel.mjs"))[1].split("|");
  for (const language of ["en", "it"]) {
    it(`lists every command, check and setting (${language})`, () => {
      const text = read(`docs/stability.${language}.md`);
      const names = [...usage.map((name) => `keel ${name}`), ...CHECK_NAMES, ...Object.keys(DEFAULT_CONFIG), "workflow"];
      assert.deepEqual(names.filter((name) => !text.includes(`\`${name}\``)), []);
    });
  }
});
