import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import fs from "node:fs";
import path from "node:path";
import { describe, it } from "node:test";
import { DEFAULT_CONFIG } from "../checks/index.mjs";
import { applyProtection, buildRuleset, findGaps, inspectProtection, requiredChecks } from "../installer/protection.mjs";
import { createRepo } from "./helpers.mjs";

const BIN = path.resolve(import.meta.dirname, "../bin/keel.mjs");
const CHECKS = ["verify", "Keel gates"];
const job = (run, extra = "") => `    runs-on: ubuntu-latest\n${extra}    steps:\n      - run: ${run}\n`;
const CI = `name: CI\non:\n  pull_request:\njobs:\n  verify:\n${job("pnpm run lint")}  docs:\n${job("echo hi")}`;
const FILES = { ".github/workflows/ci.yml": CI, ".github/workflows/keel-gates.yml": "name: Keel gates\n", ".github/CODEOWNERS": "/.github/ @ada\n" };
const config = (review) => ({ ...DEFAULT_CONFIG, workflow: review ? { review } : {}, ci: { ...DEFAULT_CONFIG.ci, requiredCommands: ["pnpm run lint"] } });
const active = (ruleset) => ruleset.rules.map((rule) => ({ ...rule, ruleset_source_type: "Repository" }));
const pullRule = (ruleset) => ruleset.rules.find((rule) => rule.type === "pull_request").parameters;
const contexts = (ruleset) => ruleset.rules.find((rule) => rule.type === "required_status_checks").parameters.required_status_checks.map((item) => item.context);

/** A GitHub that answers from memory and records the calls that change something. */
function fakeGitHub({ rules = [], rulesets = [], admin = true, gatesOnMain = true, fail = {} } = {}) {
  const writes = [];
  const answers = {
    "repos/{owner}/{repo}": { full_name: "ada/demo", default_branch: "main", permissions: { admin } },
    "repos/ada/demo/rules/branches/main?per_page=100": rules,
    "repos/ada/demo/rulesets?includes_parents=false&per_page=100": rulesets,
    "repos/ada/demo/branches/main": { protected: false },
    ...Object.fromEntries(rulesets.map((item) => [`repos/ada/demo/rulesets/${item.id}`, item])),
  };
  if (gatesOnMain) answers["repos/ada/demo/contents/.github/workflows/keel-gates.yml?ref=main"] = { type: "file" };
  const gh = (args, input) => {
    const url = args.find((item) => item.startsWith("repos/"));
    if (fail[url]) return { status: 1, stdout: "", stderr: fail[url] };
    if (args.includes("--method")) {
      writes.push({ method: args[args.indexOf("--method") + 1], url, body: JSON.parse(input) });
      return { status: 0, stdout: "{}", stderr: "" };
    }
    if (!(url in answers)) return { status: 1, stdout: "", stderr: "gh: Not Found (HTTP 404)" };
    return { status: 0, stdout: JSON.stringify(answers[url]), stderr: "" };
  };
  return { gh, writes };
}

describe("rules for main", () => {
  it("asks for no formal approval when the developer works alone", () => {
    const parameters = pullRule(buildRuleset("solo", CHECKS));
    assert.equal(parameters.required_approving_review_count, 0);
    assert.equal(parameters.require_code_owner_review, false);
    assert.deepEqual(contexts(buildRuleset("solo", CHECKS)), CHECKS);
  });

  it("asks for another person in a team, again after a new commit", () => {
    const parameters = pullRule(buildRuleset("team", CHECKS));
    assert.equal(parameters.required_approving_review_count, 1);
    for (const key of ["require_code_owner_review", "dismiss_stale_reviews_on_push", "require_last_push_approval"]) assert.equal(parameters[key], true, key);
  });

  it("finds nothing missing in the rules it creates, and everything in an unprotected branch", () => {
    for (const review of ["solo", "team"]) assert.deepEqual(findGaps(review, CHECKS, active(buildRuleset(review, CHECKS))), []);
    const gaps = findGaps("team", CHECKS, []).join("\n");
    for (const text of [/pull request/, /approval/, /code owner/, /verify, Keel gates/, /force push/, /delet/]) assert.match(gaps, text);
  });

  it("names a required approval that someone working alone cannot give", () => {
    assert.match(findGaps("solo", CHECKS, active(buildRuleset("team", CHECKS))).join("\n"), /does not let you approve your own pull request/);
  });

  it("requires the jobs that run the required commands, by the name GitHub shows", () => {
    const named = CI.replace("  verify:\n", "  verify:\n    name: Verify all\n");
    assert.deepEqual(requiredChecks(createRepo(FILES).dir, config()).checks, ["verify", "Keel gates"]);
    assert.deepEqual(requiredChecks(createRepo({ ...FILES, ".github/workflows/ci.yml": named }).dir, config()).checks, ["Verify all", "Keel gates"]);
  });

  it("leaves out jobs that do not report on every pull request, and says so", () => {
    const filtered = requiredChecks(createRepo({ ...FILES, ".github/workflows/ci.yml": CI.replace("  pull_request:\n", "  pull_request:\n    paths: [src/**]\n") }).dir, config());
    assert.deepEqual(filtered.checks, ["Keel gates"]);
    assert.match(filtered.notes.join("\n"), /ci\.yml/);
    const matrix = requiredChecks(createRepo({ ...FILES, ".github/workflows/ci.yml": CI.replace("  verify:\n", "  verify:\n    strategy:\n      matrix:\n        node: [22, 24]\n") }).dir, config());
    assert.deepEqual(matrix.checks, ["Keel gates"]);
    assert.match(matrix.notes.join("\n"), /verify/);
  });
});

describe("keel protect", () => {
  it("creates the rules once and reports no gap afterwards", () => {
    const { dir } = createRepo(FILES);
    const { gh, writes } = fakeGitHub();
    const state = inspectProtection({ cwd: dir, config: config("team"), gh });
    assert.ok(state.gaps.length > 0);
    applyProtection(state, gh);
    assert.deepEqual(writes.map(({ method, url }) => [method, url]), [["POST", "repos/ada/demo/rulesets"]]);
    const after = fakeGitHub({ rules: active(writes[0].body) });
    assert.deepEqual(inspectProtection({ cwd: dir, config: config("team"), gh: after.gh }).gaps, []);
  });

  it("updates its own rules and keeps extra checks and exceptions chosen by the project", () => {
    const own = { id: 7, name: buildRuleset("solo", []).name, bypass_actors: [{ actor_id: 5, actor_type: "RepositoryRole", bypass_mode: "pull_request" }], rules: buildRuleset("solo", ["e2e"]).rules };
    const { gh, writes } = fakeGitHub({ rulesets: [own], rules: active(own) });
    applyProtection(inspectProtection({ cwd: createRepo(FILES).dir, config: config("team"), gh }), gh);
    assert.deepEqual([writes[0].method, writes[0].url], ["PUT", "repos/ada/demo/rulesets/7"]);
    assert.deepEqual(contexts(writes[0].body), ["verify", "Keel gates", "e2e"]);
    assert.deepEqual(writes[0].body.bypass_actors, own.bypass_actors);
  });

  it("does not require a status that main cannot produce yet", () => {
    const { gh } = fakeGitHub({ gatesOnMain: false });
    const state = inspectProtection({ cwd: createRepo(FILES).dir, config: config(), gh });
    assert.deepEqual(contexts(state.ruleset), ["verify"]);
    assert.match(state.notes.join("\n"), /keel-gates\.yml.*main/);
  });

  it("explains a private repository on the free plan, a missing sign-in and missing rights", () => {
    const { dir } = createRepo(FILES);
    const inspect = (options) => inspectProtection({ cwd: dir, config: config(), gh: fakeGitHub(options).gh });
    const rules = "repos/ada/demo/rules/branches/main?per_page=100";
    assert.throws(() => inspect({ fail: { [rules]: "gh: Upgrade to GitHub Pro or make this repository public to enable this feature. (HTTP 403)" } }), /CI warns but cannot block/);
    assert.throws(() => inspect({ fail: { "repos/{owner}/{repo}": "To get started with GitHub CLI, please run:  gh auth login" } }), /gh auth login/);
    const { gh, writes } = fakeGitHub({ admin: false });
    assert.throws(() => applyProtection(inspectProtection({ cwd: dir, config: config(), gh }), gh), /administrator/);
    assert.deepEqual(writes, []);
  });

  it("does not turn on a team review without a real code owner", () => {
    const { gh, writes } = fakeGitHub();
    const repo = createRepo({ ...FILES, ".github/CODEOWNERS": "/.github/ @OWNER/tech-leads\n" });
    assert.throws(() => applyProtection(inspectProtection({ cwd: repo.dir, config: config("team"), gh }), gh), /CODEOWNERS/);
    assert.deepEqual(writes, []);
  });
});

describe("keel protect command", { skip: process.platform === "win32" }, () => {
  /** Runs the CLI with a `gh` that serves an unprotected repository and logs every call. */
  function run(args, settings = {}) {
    const repo = createRepo({ ...FILES, ".framework/config.json": JSON.stringify({ baseRef: "main", ci: { requiredCommands: ["pnpm run lint"] }, ...settings }) });
    const bin = path.join(repo.dir, ".git/fake-bin");
    fs.mkdirSync(bin);
    fs.writeFileSync(path.join(bin, "gh"), `#!/bin/sh
echo "$*" >> "${bin}/log"
case "$*" in
  *--method*) cat > "${bin}/body"; echo '{}';;
  *"{owner}"*) echo '{"full_name":"ada/demo","default_branch":"main","permissions":{"admin":true}}';;
  *) echo '[]';;
esac
`, { mode: 0o755 });
    const result = spawnSync(process.execPath, [BIN, ...args], { cwd: repo.dir, encoding: "utf8", env: { ...process.env, PATH: `${bin}:${process.env.PATH}`, FRAMEWORK_BASE_REF: "" } });
    return { ...result, body: fs.existsSync(path.join(bin, "body")) ? JSON.parse(fs.readFileSync(path.join(bin, "body"), "utf8")) : null };
  }

  it("only shows the rules until the person confirms", () => {
    const shown = run(["protect"]);
    assert.equal(shown.status, 1, shown.stderr);
    assert.match(shown.stdout, /ada\/demo[\s\S]*solo[\s\S]*keel protect --yes/);
    assert.equal(shown.body, null);
  });

  it("applies them with --yes, in the mode of the target branch", () => {
    const applied = run(["protect", "--yes"], { workflow: { review: "team" } });
    assert.equal(applied.status, 0, applied.stderr);
    assert.equal(pullRule(applied.body).required_approving_review_count, 1);
  });

  it("rejects unknown options", () => assert.equal(run(["protect", "--force"]).status, 2));
});
