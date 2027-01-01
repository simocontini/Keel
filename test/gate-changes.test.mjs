import assert from "node:assert/strict";
import { execFileSync, spawnSync } from "node:child_process";
import fs from "node:fs";
import path from "node:path";
import { describe, it } from "node:test";
import { checkGateChanges, isNeutralized } from "../checks/gate-changes.mjs";
import { checkCiPolicy, parseWorkflow } from "../checks/ci-policy.mjs";
import { install, readLock } from "../installer/index.mjs";
import { loadConfig } from "../checks/lib/config.mjs";
import { createRepo } from "./helpers.mjs";

const ROOT = path.resolve(import.meta.dirname, "..");
const CLI = path.join(ROOT, "bin/keel-check.mjs");
const TEMPLATE = fs.readFileSync(path.join(ROOT, "templates/github/workflows/keel-gates.yml"), "utf8");
const PINS = fs.readFileSync(path.join(ROOT, "templates/framework/action-pins.json"), "utf8");
const SCRIPTS = { lint: "eslint .", typecheck: "tsc --noEmit", test: "pnpm -r --if-present run test" };
const manifest = (scripts, rest = {}) => JSON.stringify({ name: "demo", scripts, ...rest });
const SETTINGS = JSON.stringify({ baseRef: "main", ci: { requiredCommands: ["pnpm run lint", "pnpm run typecheck", "pnpm run test"] } });

/** Creates a product on main and a topic branch with the given changes. */
function branch(changes, removed = []) {
  const repo = createRepo({ ".framework/config.json": SETTINGS, "package.json": manifest(SCRIPTS), "apps/web/package.json": manifest({ test: "vitest run" }), ".github/workflows/ci.yml": "name: CI\n", "tsconfig.json": "{}" });
  execFileSync("git", ["switch", "-q", "-c", "feat/pay"], { cwd: repo.dir });
  repo.write(changes);
  for (const file of removed) fs.rmSync(path.join(repo.dir, file));
  repo.commit("feat: pay");
  return repo;
}

const check = (repo) => checkGateChanges({ cwd: repo.dir, base: "main", config: loadConfig(repo.dir) });

describe("gate-changes check", () => {
  for (const script of ["true", ":", "", "exit 0", "echo ok", "echo 'no tests' && exit 0", "eslint . || true", "eslint . || :", "eslint . || exit 0", "eslint . || echo failed", "eslint .; true", "eslint . ; exit 0", "eslint . &"]) {
    it(`recognizes a script that cannot fail: '${script}'`, () => assert.equal(isNeutralized(script), true));
  }
  for (const script of ["eslint .", "tsc -p tsconfig.json --noEmit", "pnpm -r run test", "node build.mjs && eslint .", "echo start && eslint .", "eslint . || node report-and-fail.mjs", "vitest run --coverage"]) {
    it(`accepts a script that can fail: '${script}'`, () => assert.equal(isNeutralized(script), false));
  }

  it("blocks a required script that is switched off", () => {
    const { errors } = check(branch({ "package.json": manifest({ ...SCRIPTS, lint: "true", typecheck: "tsc --noEmit || true" }) }));
    assert.equal(errors.length, 2);
    assert.match(errors.join("\n"), /package\.json scripts\.lint cannot fail: 'true'/);
    assert.match(errors.join("\n"), /package\.json scripts\.typecheck cannot fail/);
  });

  it("follows a recursive script into the workspaces", () => {
    const { errors } = check(branch({ "apps/web/package.json": manifest({ test: "vitest run || true" }) }));
    assert.equal(errors.length, 1);
    assert.match(errors[0], /apps\/web\/package\.json scripts\.test cannot fail/);
  });

  it("lists the changes a person must look at without blocking them", () => {
    const repo = branch({
      "package.json": manifest({ ...SCRIPTS, lint: "eslint src" }),
      "eslint.config.mjs": "export default [];",
      ".github/workflows/ci.yml": "name: CI\non: push\n",
      "apps/web/vitest.config.ts": "export default {};",
      "docs/notes.md": "x",
    }, ["tsconfig.json"]);
    const { errors, warnings } = check(repo);
    assert.deepEqual(errors, []);
    assert.deepEqual(warnings.map((warning) => warning.split(":")[0]).sort(), [".github/workflows/ci.yml", "apps/web/vitest.config.ts", "eslint.config.mjs", "package.json", "tsconfig.json"]);
    assert.match(warnings.join("\n"), /package\.json: scripts\.lint changed from 'eslint \.' to 'eslint src'/);
    assert.match(warnings.join("\n"), /tsconfig\.json: removed/);
  });

  it("stays silent for changes that do not touch the gates", () => {
    const { errors, warnings } = check(branch({ "package.json": manifest(SCRIPTS, { description: "x", dependencies: { a: "1" } }), "src/a.ts": "export {};" }));
    assert.deepEqual([errors, warnings], [[], []]);
  });

  it("shows the list as a GitHub annotation", () => {
    const repo = branch({ "eslint.config.mjs": "export default [];" });
    const run = (env) => spawnSync(process.execPath, [CLI, "gate-changes", "--base", "main"], { cwd: repo.dir, encoding: "utf8", env: { ...process.env, GITHUB_ACTIONS: "", ...env } });
    assert.match(run({}).stdout, /^PASS {2}gate-changes[\s\S]*! {2}eslint\.config\.mjs: added/m);
    assert.match(run({ GITHUB_ACTIONS: "true" }).stdout, /^::warning title=Keel gate-changes::eslint\.config\.mjs: added/m);
  });
});

/** Runs ci-policy on a set of workflows. */
function policy(files) {
  const repo = createRepo({ ".framework/action-pins.json": PINS, ...Object.fromEntries(Object.entries(files).map(([name, text]) => [`.github/workflows/${name}`, text])) });
  return checkCiPolicy({ cwd: repo.dir, config: loadConfig(repo.dir) }).errors.join("\n");
}

describe("protected gates workflow", () => {
  it("accepts the workflow shipped with Keel", () => assert.equal(policy({ "keel-gates.yml": TEMPLATE }), ""));

  it("never runs a command inside expressions and never installs from the pull request", () => {
    const { jobs, permissions } = parseWorkflow(TEMPLATE);
    const { steps } = jobs.gates;
    assert.deepEqual(permissions, {});
    const approved = Object.entries(JSON.parse(PINS)).map(([action, { sha }]) => `${action}@${sha}`);
    assert.deepEqual(steps.filter((item) => item.uses && !approved.includes(item.uses)), []);
    for (const step of steps.filter((item) => item.run)) assert.doesNotMatch(step.run, /\$\{\{/u);
    assert.deepEqual(steps.filter((item) => /install/u.test(item.run ?? "")).map((item) => [item["working-directory"], item.run]), [["trusted", "pnpm install --frozen-lockfile --ignore-scripts"]]);
    assert.ok(steps.filter((item) => item.uses?.startsWith("actions/checkout")).every((item) => item.with["persist-credentials"] === false));
  });

  it("reaches existing projects through keel sync", () => {
    const repo = createRepo();
    install(repo.dir, {});
    assert.equal(fs.readFileSync(path.join(repo.dir, ".github/workflows/keel-gates.yml"), "utf8"), TEMPLATE);
    fs.rmSync(path.join(repo.dir, ".github/workflows/keel-gates.yml"));
    install(repo.dir, readLock(repo.dir));
    assert.ok(fs.existsSync(path.join(repo.dir, ".github/workflows/keel-gates.yml")));
  });

  for (const [name, from, to] of [
    ["another command", "keel-check guard", "keel-check guard || true"],
    ["code of the pull request", "working-directory: trusted", "working-directory: pr"],
    ["another action", "actions/checkout@34e114876b0b11c390a56381ad16ebd13914f8d5", "actions/checkout@main"],
    ["wider permissions", "contents: read", "contents: write"],
    ["another event", "workflow_run:", "pull_request_target:"],
    ["a forged base", "BASE_SHA: ${{ github.sha }}", "BASE_SHA: ${{ github.event.workflow_run.head_sha }}"],
  ]) {
    it(`rejects ${name}`, () => {
      assert.ok(TEMPLATE.includes(from));
      assert.match(policy({ "keel-gates.yml": TEMPLATE.replace(from, to) }), /keel-gates\.yml: must match the workflow shipped with Keel/);
    });
  }

  it("leaves a file from another Keel version to the pull request's own CI, and reports it", () => {
    const changed = TEMPLATE.replace("timeout-minutes: 10", "timeout-minutes: 12");
    const run = (framework) => {
      const repo = createRepo({ ".framework/action-pins.json": PINS, ".framework/lock.json": JSON.stringify({ framework }), ".github/workflows/keel-gates.yml": changed });
      return checkCiPolicy({ cwd: repo.dir, config: loadConfig(repo.dir) });
    };
    const { version } = JSON.parse(fs.readFileSync(path.join(ROOT, "package.json"), "utf8"));
    assert.match(run(version).errors.join("\n"), /must match/);
    const upgrade = run("99.0.0");
    assert.doesNotMatch(upgrade.errors.join("\n"), /must match/);
    assert.match(upgrade.warnings.join("\n"), /keel-gates\.yml: .*99\.0\.0/);
  });

  it("accepts the framework's own command only in the framework repository", () => {
    const own = fs.readFileSync(path.join(ROOT, ".github/workflows/keel-gates.yml"), "utf8");
    assert.match(own, /trusted\/bin\/keel-check\.mjs/);
    assert.match(policy({ "keel-gates.yml": own }), /must match/);
    assert.doesNotMatch(checkCiPolicy({ cwd: ROOT, config: loadConfig(ROOT) }).errors.join("\n"), /keel-gates/);
  });

  it("does not relax the rules for other files", () => {
    const errors = policy({ "other.yml": TEMPLATE });
    assert.match(errors, /events not allowed by policy: workflow_run/);
    assert.match(errors, /permissions must be exactly/);
  });
});

describe("base ref of the gates", () => {
  const workflow = (value, extra = "") => `name: CI\non:\n  pull_request:\npermissions:\n  contents: read\njobs:\n  verify:\n    runs-on: ubuntu-latest\n    env:\n      FRAMEWORK_BASE_REF: ${value}\n${extra}    steps:\n      - run: pnpm exec keel-check all\n`;
  const good = "${{ github.event.pull_request.base.sha || github.event.before }}";

  it("rejects a base that hides the changes", () => {
    assert.equal(policy({ "ci.yml": workflow(good) }), "");
    assert.match(policy({ "ci.yml": workflow("HEAD") }), /FRAMEWORK_BASE_REF must be exactly/);
  });

  it("rejects a custom shell, which can ignore failures", () => {
    assert.match(policy({ "ci.yml": workflow(good, "    defaults:\n      run:\n        shell: bash {0} || true\n") }), /shell/);
  });
});

describe("keel-check guard", () => {
  it("runs the checks that only read the pull request", () => {
    const repo = branch({ "package.json": manifest({ ...SCRIPTS, lint: "true" }) });
    const { status, stdout } = spawnSync(process.execPath, [CLI, "guard", "--base", "main"], { cwd: repo.dir, encoding: "utf8" });
    assert.equal(status, 1);
    assert.deepEqual([...stdout.matchAll(/^(?:PASS|FAIL) {2}(\S+)$/gmu)].map((match) => match[1]), ["ci-policy", "dependencies", "docs", "eslint-disables", "exceptions", "gate-changes", "project", "rule-ids", "secrets", "specs"]);
  });
});
