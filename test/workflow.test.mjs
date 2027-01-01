import assert from "node:assert/strict";
import { execFileSync, spawnSync } from "node:child_process";
import fs from "node:fs";
import path from "node:path";
import { describe, it } from "node:test";
import { install, readLock, verify } from "../installer/index.mjs";
import { createRepo } from "./helpers.mjs";

const CLI = path.resolve(import.meta.dirname, "../bin/keel.mjs");
const HOOK = path.resolve(import.meta.dirname, "../plugins/keel/scripts/session-start.mjs");
const CONFIG = ".framework/config.json";

function run(cwd, ...args) {
  return spawnSync(process.execPath, [CLI, "workflow", ...args], { cwd, encoding: "utf8" });
}

function policy(cwd) {
  const result = run(cwd);
  assert.equal(result.status, 0, result.stderr);
  return JSON.parse(result.stdout);
}

function project(scripts) {
  const repo = createRepo({ "package.json": JSON.stringify({ name: "test-project" }) });
  install(repo.dir, {});
  repo.write({ "package.json": JSON.stringify({ name: "test-project", packageManager: "npm@10.9.2", scripts }) });
  repo.commit("chore: install");
  const base = execFileSync("git", ["rev-parse", "HEAD"], { cwd: repo.dir, encoding: "utf8" }).trim();
  repo.write({ "README.md": "# Changed\n" });
  repo.commit("docs: example");
  return { ...repo, ready: () => run(repo.dir, "ready", "--base", base) };
}

describe("workflow policy", () => {
  it("defaults existing projects to balanced without writing a plan or creating a branch", () => {
    const { dir } = createRepo();
    assert.deepEqual(policy(dir), {
      mode: "balanced", plan: "ask", phase: "auto", pullRequest: "auto", staging: "off", production: "human-only", review: "solo",
    });
    assert.equal(execFileSync("git", ["status", "--porcelain"], { cwd: dir, encoding: "utf8" }), "");
    assert.equal(execFileSync("git", ["branch", "--show-current"], { cwd: dir, encoding: "utf8" }).trim(), "main");
  });

  it("preserves assisted mode on sync and keeps release manual even when autonomous", () => {
    const { dir, write } = createRepo();
    install(dir, {});
    write({ [CONFIG]: JSON.stringify({ workflow: { mode: "assisted", staging: "pipeline" } }) });
    install(dir, readLock(dir));
    assert.deepEqual(policy(dir), {
      mode: "assisted", plan: "ask", phase: "ask", pullRequest: "ask", staging: "ask", production: "human-only", review: "solo",
    });
    write({ [CONFIG]: JSON.stringify({ workflow: { mode: "autonomous", staging: "pipeline" } }) });
    assert.deepEqual(policy(dir), {
      mode: "autonomous", plan: "auto", phase: "auto", pullRequest: "auto", staging: "pipeline", production: "human-only", review: "solo",
    });
  });

  it("rejects misspelled modes, extra permissions and invalid staging in the CLI and project gate", () => {
    const { dir, write } = createRepo();
    for (const workflow of [null, [], { mode: "automatic" }, { staging: true }, { production: "auto" }, { review: "nobody" }]) {
      write({ [CONFIG]: JSON.stringify({ workflow }) });
      const result = run(dir);
      assert.equal(result.status, 2);
      assert.match(result.stderr, /workflow/);
      const gate = spawnSync(process.execPath, [CLI, "check", "project"], { cwd: dir, encoding: "utf8" });
      assert.equal(gate.status, 1, gate.stdout);
      assert.match(gate.stdout, /workflow/);
    }
    assert.equal(run(dir, "deploy").status, 2);
  });
});

describe("workflow ready", () => {
  it("runs declared scripts and the actual gates, identifies the checked commit and leaves Git unchanged", () => {
    const { dir, ready } = project({ test: 'node -e "console.log(12345)"', build: 'node -e "console.log(54321)"' });
    const sha = execFileSync("git", ["rev-parse", "HEAD"], { cwd: dir, encoding: "utf8" }).trim();
    const result = ready();
    assert.equal(result.status, 0, result.stdout + result.stderr);
    assert.match(result.stdout, /12345[\s\S]*54321[\s\S]*PASS +adapters/);
    assert.ok(result.stdout.includes(sha));
    assert.equal(execFileSync("git", ["status", "--porcelain"], { cwd: dir, encoding: "utf8" }), "");
  });

  it("refuses a self-comparison before executing any project scripts", () => {
    const { dir } = project({ test: "echo unexpected-test" });
    const result = run(dir, "ready", "--base", "HEAD");
    assert.notEqual(result.status, 0);
    assert.doesNotMatch(result.stdout, /unexpected-test/);
  });

  it("runs an opted-in runtime check and blocks delivery when it fails", () => {
    const { ready } = project({ "verify:runtime": 'node -e "process.exit(4)"' });
    const result = ready();
    assert.equal(result.status, 1);
    assert.match(result.stdout, /Running npm run verify:runtime/);
    assert.doesNotMatch(result.stdout, /Local checks passed/);
  });

  it("stops on script failure and never runs a later build", () => {
    const { ready } = project({ test: "node -e \"process.exit(3)\"", build: "echo unexpected-build" });
    const result = ready();
    assert.equal(result.status, 1);
    assert.doesNotMatch(result.stdout, /unexpected-build/);
  });

  it("refuses dirty work before starting and detects changes made by a script", () => {
    const { ready, write } = project({ test: "echo write >> README.md" });
    assert.match(ready().stderr, /clean/i);
    write({ "extra.txt": "new" });
    const dirty = ready();
    assert.notEqual(dirty.status, 0);
    assert.doesNotMatch(dirty.stdout, /echo write/);
  });

  it("discards results after HEAD moves even with no working-tree diff", () => {
    const { ready } = project({ test: "git commit -q --allow-empty -m moved" });
    const result = ready();
    assert.notEqual(result.status, 0);
    assert.match(result.stderr, /HEAD/);
  });

  it("propagates a real failing gate", () => {
    const { write, commit, ready } = project({});
    write({ ".agents/skills/tdd/SKILL.md": "drift" });
    commit("chore: simulate drift");
    const result = ready();
    assert.equal(result.status, 1);
    assert.match(result.stdout, /FAIL +adapters/);
  });
});

describe("guided installation", () => {
  it("loads the same official Git revision for the marketplace and the project", () => {
    const sha = "abcde".repeat(8);
    const spec = "git+https://github.com/simocontini/Keel.git#" + sha;
    const { dir } = createRepo({ "package.json": JSON.stringify({ name: "demo", devDependencies: { "@keel/ai-framework": spec } }) });
    install(dir, {});
    const settings = JSON.parse(fs.readFileSync(path.join(dir, ".claude/settings.json"), "utf8"));
    assert.equal(settings.extraKnownMarketplaces.keel.source.ref, sha);
    assert.deepEqual(verify(dir), []);
  });

  it("offers plain-language routing at session start and ships the same skills to other tools", () => {
    const { dir } = createRepo({ "package.json": '{"name":"example"}' });
    install(dir, {});
    const hint = execFileSync(process.execPath, [HOOK], { env: { ...process.env, CLAUDE_PROJECT_DIR: dir }, encoding: "utf8" });
    assert.match(JSON.parse(hint).hookSpecificOutput.additionalContext, /small-change[\s\S]*guided-change/);
    for (const name of ["guided-change", "execute-plan", "technical-research", "architecture-design", "verify-change", "deliver-change"]) {
      assert.ok(fs.existsSync(path.join(dir, ".agents/skills", name, "SKILL.md")), name);
    }
  });
});

describe("verified plans", () => {
  it("keeps the plan and proof procedure on install and sync", () => {
    const { dir, write } = createRepo({ "package.json": '{"name":"example"}' });
    install(dir, {});
    const read = (file) => fs.readFileSync(path.join(dir, file), "utf8");
    const verifyPlan = () => {
      assert.match(read(".agents/skills/plan-work/SKILL.md"), /## Proof/);
      assert.match(read(".agents/skills/execute-plan/references/resume-and-revise.md"), /new revision/);
      assert.match(read(".agents/skills/deliver-change/SKILL.md"), /evidence.*revision/i);
      assert.deepEqual(verify(dir), []);
    };
    verifyPlan();
    assert.match(read("docs/features/_template.md"), /## Revisions/);
    write({ "docs/features/_template.md": "# Local additions" });
    install(dir, readLock(dir));
    verifyPlan();
    assert.equal(read("docs/features/_template.md"), "# Local additions");
  });
});
