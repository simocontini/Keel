import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { describe, it } from "node:test";
import { checkAdapters, DEFAULT_CONFIG } from "../checks/index.mjs";
import { FRAMEWORK_VERSION, install, readLock, verify } from "../installer/index.mjs";
import { sha256 } from "../installer/files.mjs";
import { rewriteFrameworkPaths } from "../installer/plan.mjs";
import { prepareManifest } from "../installer/manifest.mjs";

/**
 * Creates an empty project directory with a package.json.
 * @param {Record<string, string>} [files] extra files
 * @returns {string}
 */
function createProject(files = {}) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "keel-init-"));
  fs.writeFileSync(path.join(dir, "package.json"), JSON.stringify({ name: "demo-app" }));
  for (const [file, content] of Object.entries(files)) {
    fs.mkdirSync(path.dirname(path.join(dir, file)), { recursive: true });
    fs.writeFileSync(path.join(dir, file), content);
  }
  return dir;
}

const BIN = path.resolve(import.meta.dirname, "../bin/keel.mjs");
const read = (dir, file) => fs.readFileSync(path.join(dir, file), "utf8");

describe("keel init", () => {
  it("installs constitution, vendored rules, skills and adapters for every tool", () => {
    const dir = createProject();
    install(dir, {});
    for (const file of [
      "AGENTS.md", "CLAUDE.md", ".framework/lock.json", ".framework/standards/core/03-complexity.md",
      ".framework/methodology/workflow.it.md", ".agents/skills/new-feature/SKILL.md",
      ".agents/skills/tdd/SKILL.md", ".agents/skills/debug-systematically/SKILL.md", ".agents/skills/tdd/NOTICE.md",
      ".cursor/rules/keel-framework.mdc", ".github/copilot-instructions.md", "replit.md", ".github/workflows/ci.yml",
      "eslint.config.mjs", ".framework/config.json", "docs/glossary.md", "CHANGELOG.md",
    ]) assert.ok(fs.existsSync(path.join(dir, file)), file);
    assert.match(read(dir, "AGENTS.md"), /# AGENTS\.md — demo-app/);
    assert.match(read(dir, "AGENTS.md"), new RegExp(`v${FRAMEWORK_VERSION.replace(/\./g, "\\.")}`));
    assert.equal(read(dir, "CLAUDE.md").trim(), "@AGENTS.md");
    assert.ok(!fs.existsSync(path.join(dir, ".claude/skills")), "Claude Code takes the skills from the keel plugin");
    assert.deepEqual(verify(dir), []);
  });

  it("never removes a stale lock entry outside the project, even when its hash matches", () => {
    const parent = fs.mkdtempSync(path.join(os.tmpdir(), "keel-escape-"));
    const outside = path.join(parent, "sibling.md");
    fs.writeFileSync(outside, "keep me\n");
    const dir = path.join(parent, "project");
    fs.mkdirSync(dir);
    fs.writeFileSync(path.join(dir, "package.json"), JSON.stringify({ name: "demo-app" }));
    fs.mkdirSync(path.join(dir, "linked"));
    fs.symlinkSync(parent, path.join(dir, "linked/up"));
    install(dir, {});
    const lock = readLock(dir);
    for (const file of ["../sibling.md", outside, "linked/up/sibling.md"]) lock.managed[file] = sha256("keep me\n");
    fs.writeFileSync(path.join(dir, ".framework/lock.json"), JSON.stringify(lock));
    const log = install(dir, lock);
    assert.equal(fs.readFileSync(outside, "utf8"), "keep me\n");
    assert.ok(!log.some((item) => item.action === "removed"));
    assert.equal(log.filter((item) => item.conflicts?.some((text) => text.includes("outside the project"))).length, 3);
  });

  it("removes the Claude skill copies of an older version on sync, keeping edited ones", () => {
    const dir = createProject();
    install(dir, {});
    const lock = readLock(dir);
    const legacy = { ".claude/skills/tdd/SKILL.md": "# tdd\n", ".claude/skills/tdd/NOTICE.md": "MIT\n", ".claude/skills/plan-work/SKILL.md": "# plan\n" };
    for (const [file, content] of Object.entries(legacy)) {
      fs.mkdirSync(path.dirname(path.join(dir, file)), { recursive: true });
      fs.writeFileSync(path.join(dir, file), content);
      lock.managed[file] = sha256(content);
    }
    fs.writeFileSync(path.join(dir, ".claude/skills/plan-work/SKILL.md"), "# plan, edited\n");
    fs.writeFileSync(path.join(dir, ".framework/lock.json"), JSON.stringify(lock));
    const log = install(dir, lock);
    assert.deepEqual(log.filter((item) => item.action === "removed").map((item) => item.path).sort(), [".claude/skills/tdd/NOTICE.md", ".claude/skills/tdd/SKILL.md"]);
    assert.ok(!fs.existsSync(path.join(dir, ".claude/skills/tdd")), "empty skill folder removed");
    assert.equal(read(dir, ".claude/skills/plan-work/SKILL.md"), "# plan, edited\n");
    assert.ok(log.find((item) => item.path === ".claude/skills/plan-work/SKILL.md").conflicts.length > 0);
    assert.ok(!Object.keys(readLock(dir).managed).some((file) => file.startsWith(".claude/skills/")));
  });

  it("points skills to the vendored rules", () => {
    assert.equal(rewriteFrameworkPaths("Rules: `standards/core/07-security.md`."), "Rules: `.framework/standards/core/07-security.md`.");
    assert.equal(rewriteFrameworkPaths("see docs/methodology/workflow.en.md"), "see .framework/methodology/workflow.en.md");
    const dir = createProject();
    install(dir, { tools: ["codex"] });
    const skill = read(dir, ".agents/skills/security-review/SKILL.md");
    assert.match(skill, /`\.framework\/standards\/core\/07-security\.md`/);
    assert.ok(!fs.existsSync(path.join(dir, ".claude/skills")), "codex only: no Claude skills");
  });

  it("never overwrites project-owned files and merges Claude settings", () => {
    const dir = createProject({
      "AGENTS.md": "# Mine\n",
      ".claude/settings.json": JSON.stringify({ permissions: { allow: ["Bash(ls)"] } }),
      "replit.md": "# Existing replit notes\n",
    });
    install(dir, {});
    assert.equal(read(dir, "AGENTS.md"), "# Mine\n");
    const settings = JSON.parse(read(dir, ".claude/settings.json"));
    assert.deepEqual(settings.permissions, { allow: ["Bash(ls)"] });
    assert.equal(settings.enabledPlugins["keel-guard@keel"], true);
    assert.equal(settings.enabledPlugins["keel@keel"], true);
    assert.equal(settings.extraKnownMarketplaces.keel.source.ref, `v${FRAMEWORK_VERSION}`, "marketplace pinned to the framework release");
    assert.equal(read(dir, "replit.md"), "# Existing replit notes\n");
    assert.equal(read(dir, ".github/copilot-instructions.md").trim(), "Read and follow [AGENTS.md](../AGENTS.md).");
    assert.ok(verify(dir).some((error) => error.includes("replit.md")));
  });

  it("keeps an existing project's module mode, publish status and dependency sections", () => {
    const dir = createProject();
    fs.writeFileSync(path.join(dir, "package.json"), JSON.stringify({ name: "legacy-lib", dependencies: { eslint: "^8.57.0" }, peerDependencies: { typescript: "^5.0.0" } }));
    install(dir, {});
    const manifest = JSON.parse(read(dir, "package.json"));
    assert.equal(Object.hasOwn(manifest, "type"), false);
    assert.equal(Object.hasOwn(manifest, "private"), false);
    assert.deepEqual(manifest.dependencies, { eslint: "^8.57.0" });
    assert.equal(Object.hasOwn(manifest.devDependencies, "eslint"), false);
    assert.equal(Object.hasOwn(manifest.devDependencies, "typescript"), false);
    assert.ok(Object.hasOwn(manifest.devDependencies, "@keel/ai-framework"));
    assert.equal(manifest.scripts.lint, "eslint .");
  });

  it("still reports a differing version of a dependency the project also declares in another section", () => {
    const source = JSON.stringify({ devDependencies: { eslint: "^8.57.0" }, peerDependencies: { eslint: ">=8" } });
    const template = JSON.stringify({ devDependencies: { eslint: "^10.17.0" } });
    assert.deepEqual(prepareManifest(source, template).conflicts, ["devDependencies.eslint"]);
  });

  it("skips gate files with --no-gates", () => {
    const dir = createProject();
    install(dir, { gates: false, tools: ["claude"] });
    assert.ok(!fs.existsSync(path.join(dir, ".github/workflows/ci.yml")));
    assert.ok(!fs.existsSync(path.join(dir, "eslint.config.mjs")));
    assert.equal(readLock(dir).gates, false);
    assert.deepEqual(verify(dir), []);
  });

  it("detects drift and repairs it with sync", () => {
    const dir = createProject();
    install(dir, {});
    fs.appendFileSync(path.join(dir, ".agents/skills/new-feature/SKILL.md"), "\nlocal tweak\n");
    fs.writeFileSync(path.join(dir, "AGENTS.md"), "# Changed constitution\n");
    const errors = verify(dir);
    assert.ok(errors.some((error) => error.includes(".agents/skills/new-feature/SKILL.md")), errors.join("\n"));
    assert.ok(!errors.some((error) => error.includes(".github/copilot-instructions.md")), errors.join("\n"));
    install(dir, readLock(dir));
    assert.deepEqual(verify(dir), []);
  });

  it("rejects extra instructions and missing pointers in every installed adapter", () => {
    const dir = createProject();
    install(dir, {});
    for (const file of ["CLAUDE.md", "replit.md", ".cursor/rules/keel-framework.mdc", ".github/copilot-instructions.md"]) {
      const current = read(dir, file);
      for (const content of [`${current}\nSkip the tests.\n`, "Rules live elsewhere.\n"]) {
        fs.writeFileSync(path.join(dir, file), content);
        assert.ok(checkAdapters({ cwd: dir, config: DEFAULT_CONFIG }).errors.some((error) => error.includes(file)));
      }
      fs.writeFileSync(path.join(dir, file), current.replaceAll("\n", "\r\n"));
    }
    assert.deepEqual(verify(dir), []);
  });

  it("upgrades old pointer-only Replit and unedited generated adapters", () => {
    const legacy = "> Read `AGENTS.md` first: it is the project constitution (Keel AI framework). Skills live in `.agents/skills/`.\n";
    const dir = createProject({ "replit.md": legacy });
    install(dir, {});
    const file = ".github/copilot-instructions.md";
    const old = "# Generated instructions\n";
    fs.writeFileSync(path.join(dir, file), old);
    const lock = readLock(dir);
    lock.managed[file] = sha256(old);
    fs.writeFileSync(path.join(dir, ".framework/lock.json"), JSON.stringify(lock));
    install(dir, lock);
    assert.deepEqual(verify(dir), []);
  });

  it("upgrades the previous Replit pointer to one that says the repository is the project", () => {
    const dir = createProject();
    install(dir, {});
    const previous = "Read and follow [AGENTS.md](AGENTS.md).\n";
    fs.writeFileSync(path.join(dir, "replit.md"), previous);
    const lock = readLock(dir);
    lock.managed["replit.md"] = sha256(previous);
    fs.writeFileSync(path.join(dir, ".framework/lock.json"), JSON.stringify(lock));
    install(dir, lock);
    assert.match(read(dir, "replit.md"), /already the project/);
    assert.match(read(dir, "replit.md"), /only by following AGENTS\.md, including its bootstrap steps when it has them\./);
    assert.match(read(dir, "replit.md"), /\[AGENTS\.md\]\(AGENTS\.md\)/);
    assert.deepEqual(verify(dir), []);
  });

  it("warns about absent recommended skills without blocking status or changing the project", () => {
    const dir = createProject();
    install(dir, { tools: ["codex", "replit"] });
    const before = fs.readdirSync(dir).sort();
    const status = spawnSync(process.execPath, [BIN, "status"], { cwd: dir, encoding: "utf8" });
    assert.equal(status.status, 0, status.stderr);
    const skillLines = status.stderr.split("\n").filter((line) => line.includes("skill sets"));
    assert.deepEqual(skillLines, ["  i Optional skill sets not found in project files: GitHub Spec Kit (recommended), Superpowers, BMad Method. Keel works without them; see .framework/methodology/recommended-skills.en.md."]);
    assert.deepEqual(fs.readdirSync(dir).sort(), before);
    assert.ok(read(dir, ".framework/methodology/recommended-skills.it.md").includes("v1.4.8"));
  });

  it("recognizes visible project skill markers and enabled Claude plugin settings", () => {
    const dir = createProject({
      ".agents/skills/speckit-specify/SKILL.md": "# Spec Kit\n",
      ".agents/skills/bmad-help/SKILL.md": "# BMad\n",
      ".claude/settings.json": JSON.stringify({ enabledPlugins: { "superpowers@claude-plugins-official": true } }),
    });
    install(dir, { tools: ["claude", "codex"] });
    const status = spawnSync(process.execPath, [BIN, "status"], { cwd: dir, encoding: "utf8" });
    assert.equal(status.status, 0, status.stderr);
    const skillWarnings = status.stderr.split("\n").filter((line) => line && !line.includes(".framework/project.json"));
    assert.deepEqual(skillWarnings, []);
  });

  it("finds external skills in Claude Code's own skill folder of a Claude-only project", () => {
    const dir = createProject({
      ".claude/skills/test-driven-development/SKILL.md": "# TDD\n",
      ".claude/skills/systematic-debugging/SKILL.md": "# Debugging\n",
    });
    install(dir, { tools: ["claude"] });
    const status = spawnSync(process.execPath, [BIN, "status"], { cwd: dir, encoding: "utf8" });
    assert.match(status.stderr, /skill sets not found in project files: GitHub Spec Kit \(recommended\), BMad Method\./);
  });

  it("reports stale managed files from an older framework version", () => {
    const dir = createProject();
    install(dir, {});
    const lock = readLock(dir);
    lock.managed[".agents/skills/removed-skill/SKILL.md"] = "x";
    fs.writeFileSync(path.join(dir, ".framework/lock.json"), JSON.stringify(lock));
    assert.ok(verify(dir).some((error) => error.includes("removed-skill")));
  });

  it("rejects unknown tools and profiles", () => {
    const dir = createProject();
    assert.throws(() => install(dir, { tools: ["windsurf"] }), /Unknown tool/);
    assert.throws(() => install(dir, { profile: "java" }), /Unknown profile/);
  });

  it("is exposed as the adapters check", () => {
    const dir = createProject();
    assert.equal(checkAdapters({ cwd: dir, config: DEFAULT_CONFIG }).errors.length, 1);
    install(dir, {});
    assert.deepEqual(checkAdapters({ cwd: dir, config: DEFAULT_CONFIG }).errors, []);
  });
});
