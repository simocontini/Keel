import assert from "node:assert/strict";
import { execFileSync, spawnSync } from "node:child_process";
import path from "node:path";
import { describe, it } from "node:test";
import { loadAgreedConfig } from "../checks/lib/agreed-config.mjs";
import { createRepo } from "./helpers.mjs";

const CHECK = path.resolve(import.meta.dirname, "../bin/keel-check.mjs");
const KEEL = path.resolve(import.meta.dirname, "../bin/keel.mjs");
const CONFIG = ".framework/config.json";
const AGREED = { baseRef: "main", adapters: { required: false } };
const RELAXED = {
  ...AGREED,
  docs: { sourceGlobs: ["none/**"] },
  specs: { featureGlobs: ["none/**"] },
  tests: { sourceGlobs: ["none/**"] },
};
const FEATURE = { "apps/web/src/features/pay/domain/calculate-fee.ts": "export const fee = 1;\n" };

/** Creates a repository on a topic branch, with the given configuration on main. */
function branchFrom(config) {
  const repo = createRepo(config === undefined ? {} : { [CONFIG]: typeof config === "string" ? config : JSON.stringify(config) });
  execFileSync("git", ["switch", "-q", "-c", "feat/pay"], { cwd: repo.dir });
  return repo;
}

function run(bin, cwd, ...args) {
  return spawnSync(process.execPath, [bin, ...args], { cwd, encoding: "utf8", env: { ...process.env, FRAMEWORK_BASE_REF: "" } });
}

describe("agreed gate settings", () => {
  it("keep the gates of the target branch when a pull request empties their globs", () => {
    const { dir, write, commit } = branchFrom(AGREED);
    write({ ...FEATURE, [CONFIG]: JSON.stringify(RELAXED) });
    commit("feat: fee");
    for (const check of ["docs", "specs", "tests"]) {
      const result = run(CHECK, dir, check, "--base", "main");
      assert.equal(result.status, 1, `${check}: ${result.stdout}`);
      assert.match(result.stdout, new RegExp(`FAIL {2}${check}`));
      assert.match(result.stderr, /takes effect after the merge/);
    }
  });

  it("read the merge base, so later commits on the target branch do not change this branch's gates", () => {
    const { dir, write, commit, base } = branchFrom(AGREED);
    execFileSync("git", ["switch", "-q", "main"], { cwd: dir });
    write({ [CONFIG]: JSON.stringify(RELAXED) });
    commit("chore: relax on main");
    execFileSync("git", ["switch", "-q", "feat/pay"], { cwd: dir });
    assert.ok(base);
    assert.deepEqual(loadAgreedConfig(dir, "main").config.specs.featureGlobs, ["{apps,packages}/*/src/features/**", "src/features/**"]);
  });

  it("use the working copy when the target branch has no settings yet or cannot be resolved", () => {
    const { dir, write } = branchFrom();
    write({ [CONFIG]: JSON.stringify({ tests: { minLineCoverage: 90 } }) });
    for (const base of ["main", "origin/main"]) {
      const { config, pending } = loadAgreedConfig(dir, base);
      assert.equal(config.tests.minLineCoverage, 90);
      assert.equal(pending, false);
    }
  });

  it("lets a pull request repair settings that are not valid JSON on the target branch", () => {
    const { dir, write } = branchFrom("{ broken");
    write({ [CONFIG]: JSON.stringify(AGREED) });
    assert.equal(loadAgreedConfig(dir, "main").config.baseRef, "main");
  });

  it("does not report a pending change when only the formatting differs", () => {
    const { dir, write } = branchFrom(AGREED);
    write({ [CONFIG]: `${JSON.stringify(AGREED, null, 4)}\n` });
    assert.equal(loadAgreedConfig(dir, "main").pending, false);
  });

  it("does not let a branch grant itself the autonomous mode", () => {
    const { dir, write } = branchFrom({ ...AGREED, workflow: { mode: "assisted" } });
    write({ [CONFIG]: JSON.stringify({ ...AGREED, workflow: { mode: "autonomous" } }) });
    const result = run(KEEL, dir, "workflow");
    assert.equal(JSON.parse(result.stdout).mode, "assisted");
    assert.match(result.stderr, /takes effect after the merge/);
  });

  it("still rejects invalid workflow settings proposed by the branch", () => {
    const { dir, write, commit } = branchFrom(AGREED);
    write({ [CONFIG]: JSON.stringify({ ...AGREED, workflow: { mode: "automatic" } }) });
    commit("chore: typo");
    assert.equal(run(CHECK, dir, "project", "--base", "main").status, 1);
    assert.equal(run(KEEL, dir, "workflow").status, 2);
  });
});
