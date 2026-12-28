import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { describe, it } from "node:test";
import { listFiles } from "../installer/files.mjs";
import { COMMAND_PREFIX, copiedSkillFiles, PLUGIN_DIR, pluginSkillFiles } from "../installer/plugin-skills.mjs";
import { classifyProject, hookOutput, sessionHint } from "../plugins/keel/scripts/session-state.mjs";

const ROOT = path.resolve(import.meta.dirname, "..");
const PLUGIN = path.join(ROOT, PLUGIN_DIR);
const COMMANDS = ["keel-new", "keel-feature", "keel-fix", "keel-done", "keel-help", "keel-plan", "keel-build", "keel-research", "keel-design", "keel-review", "keel-verify"];
const FRAMEWORK_SKILLS = fs.readdirSync(path.join(ROOT, "skills"));
const SKILL_REFERENCE = /`([a-z][a-z0-9]*(?:-[a-z0-9]+)*)` skill|skill `([a-z][a-z0-9]*(?:-[a-z0-9]+)*)`|[Ff]ollow(?: the)? `([a-z][a-z0-9-]*)`/g;

/** Reads a JSON file of the framework. */
function readJson(file) {
  return JSON.parse(fs.readFileSync(path.join(ROOT, file), "utf8"));
}

/** Reads the frontmatter block of a plugin skill as raw lines. */
function frontmatter(name) {
  const text = fs.readFileSync(path.join(PLUGIN, "skills", name, "SKILL.md"), "utf8");
  return /^---\n([\s\S]*?)\n---\n/.exec(text)?.[1] ?? "";
}

/**
 * Runs the SessionStart hook in a folder and returns stdout.
 * @param {string} dir project folder
 * @returns {string}
 */
function runSessionStart(dir) {
  return execFileSync("node", [path.join(PLUGIN, "scripts/session-start.mjs")], { input: "{}", encoding: "utf8", env: { ...process.env, CLAUDE_PROJECT_DIR: dir } });
}

describe("keel plugin manifest", () => {
  it("is listed in the marketplace, aligned with the package version and depends on keel-guard", () => {
    const marketplace = readJson(".claude-plugin/marketplace.json");
    const plugin = readJson(`${PLUGIN_DIR}/.claude-plugin/plugin.json`);
    const entry = marketplace.plugins.find((item) => item.name === "keel");
    assert.equal(entry.source, `./${PLUGIN_DIR}`);
    assert.equal(plugin.name, "keel");
    assert.equal(plugin.version, readJson("package.json").version);
    assert.equal(entry.version, plugin.version);
    assert.deepEqual(plugin.dependencies, ["keel-guard"]);
  });

  it("ships no bin/ folder or CLAUDE.md, which Claude Code would put on PATH or ignore", () => {
    assert.ok(!fs.existsSync(path.join(PLUGIN, "bin")));
    assert.ok(!fs.existsSync(path.join(PLUGIN, "CLAUDE.md")));
  });

  it("points every hook to an existing script", () => {
    const hooks = readJson(`${PLUGIN_DIR}/hooks/hooks.json`).hooks;
    const commands = Object.values(hooks).flat().flatMap((group) => group.hooks.map((hook) => hook.command));
    assert.ok(commands.length > 0);
    for (const command of commands) {
      assert.match(command, /"\$\{CLAUDE_PLUGIN_ROOT\}\//);
      assert.ok(fs.existsSync(path.join(PLUGIN, "scripts", /scripts\/([\w-]+\.mjs)/.exec(command)[1])), command);
    }
  });
});

describe("keel plugin skills", () => {
  it("carry an exact copy of every framework skill with paths to the vendored rules", () => {
    for (const file of pluginSkillFiles(ROOT)) {
      const copy = path.join(PLUGIN, "skills", file.path);
      assert.ok(fs.existsSync(copy), `${file.path} missing: run pnpm run sync:plugin-skills`);
      assert.equal(fs.readFileSync(copy, "utf8"), file.content, `${file.path} is stale: run pnpm run sync:plugin-skills`);
    }
    assert.deepEqual(copiedSkillFiles(ROOT), listFiles(path.join(ROOT, "skills")), "no extra skill files in the plugin");
    assert.ok(FRAMEWORK_SKILLS.every((name) => !name.startsWith(COMMAND_PREFIX)), "framework skill names must not start with keel-");
  });

  it("define the guided commands, run only when the user types them", () => {
    const commandDirs = fs.readdirSync(path.join(PLUGIN, "skills")).filter((name) => name.startsWith(COMMAND_PREFIX)).sort();
    assert.deepEqual(commandDirs, [...COMMANDS].sort());
    for (const name of COMMANDS) {
      const block = frontmatter(name);
      assert.match(block, new RegExp(`^name: ${name}$`, "m"), `${name}: name gives the bare /${name}`);
      assert.match(block, /^disable-model-invocation: true$/m, `${name}: manual only`);
      assert.match(block, /^description: .{40,}Use when the user runs \//m, `${name}: description`);
    }
  });

  it("only call skills that the plugin ships", () => {
    for (const name of COMMANDS) {
      const text = fs.readFileSync(path.join(PLUGIN, "skills", name, "SKILL.md"), "utf8");
      const called = [...text.matchAll(SKILL_REFERENCE)].map((match) => match[1] ?? match[2] ?? match[3]);
      assert.ok(called.length > 0 || name === "keel-help", `${name} calls no skill`);
      for (const skill of called) assert.ok(FRAMEWORK_SKILLS.includes(skill), `${name} calls unknown skill ${skill}`);
    }
  });
});

describe("keel plugin session hint", () => {
  const base = { entries: ["AGENTS.md", "package.json"], hasLock: true, bootstrapped: true, packageName: "acme" };

  it("classifies empty folders, the starter before bootstrap, Keel projects and others", () => {
    assert.equal(classifyProject({ ...base, entries: [".git", "README.md", ".replit"], hasLock: false }), "empty");
    assert.equal(classifyProject({ ...base, packageName: "keel-starter", bootstrapped: false }), "starter");
    assert.equal(classifyProject(base), "keel");
    assert.equal(classifyProject({ ...base, hasLock: false }), "other");
  });

  it("suggests the next command and stays silent outside Keel", () => {
    assert.match(sessionHint("empty"), /\/keel-new/);
    assert.match(sessionHint("starter"), /\/keel-new/);
    assert.match(sessionHint("keel"), /\/keel-feature.*\/keel-done/);
    assert.equal(sessionHint("other"), null);
    assert.equal(hookOutput(null), "");
    assert.equal(JSON.parse(hookOutput("x")).hookSpecificOutput.additionalContext, "x");
  });

  it("hook script reads the project folder and never fails", () => {
    const empty = fs.mkdtempSync(path.join(os.tmpdir(), "keel-session-"));
    assert.match(JSON.parse(runSessionStart(empty)).hookSpecificOutput.additionalContext, /\/keel-new/);
    fs.writeFileSync(path.join(empty, "notes.txt"), "x");
    assert.equal(runSessionStart(empty), "");
    assert.equal(runSessionStart(path.join(empty, "missing")), "");
  });
});
