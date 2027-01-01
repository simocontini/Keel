import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import path from "node:path";
import { describe, it } from "node:test";
import { checkDocs, checkExceptions, checkSecrets, checkSpecs, checkTests, DEFAULT_CONFIG } from "../checks/index.mjs";
import { createRepo } from "./helpers.mjs";

const CLI = path.resolve(import.meta.dirname, "../bin/keel-check.mjs");
const FILE = ".framework/exceptions.json";
const CODE = "apps/web/src/features/pay/service.ts";
const LEGACY = "apps/api/src/services/legacy.ts";
const DAY = 86_400_000;
const config = DEFAULT_CONFIG;
/** ISO date a number of days from now. */
const inDays = (days) => new Date(Date.now() + days * DAY).toISOString().slice(0, 10);
const entry = (changes = {}) => ({ rule: "DOC-1", paths: ["apps/api/src/services/legacy.ts"], reason: "Moved without behaviour changes", approvedBy: "@ada", date: inDays(0), expires: inDays(30), ...changes });
const registry = (...exceptions) => JSON.stringify({ exceptions });

/** Commits source files and a registry on top of an empty base. */
function change(files, exceptions = []) {
  const repo = createRepo();
  repo.write({ ...files, [FILE]: registry(...exceptions) });
  repo.commit("refactor: move files");
  return { cwd: repo.dir, base: repo.base, config };
}

const problems = (...exceptions) => checkExceptions({ cwd: change({}, exceptions).cwd }).errors.join("\n");

describe("exceptions register", () => {
  it("accepts a complete entry and lists it for the reviewer", () => {
    const result = checkExceptions({ cwd: change({}, [entry()]).cwd });
    assert.deepEqual(result.errors, []);
    assert.match(result.notes.join("\n"), /DOC-1 on apps\/api\/src\/services\/legacy\.ts until \d{4}-\d{2}-\d{2}: Moved without behaviour changes \(@ada\)/);
    assert.deepEqual(checkExceptions({ cwd: createRepo().dir }).errors, []);
  });

  for (const [name, fields, message] of [
    ["an expired exception", { date: inDays(-40), expires: inDays(-1) }, /expired on/],
    ["no path", { paths: [] }, /paths/],
    ["a path that covers everything", { paths: ["**/*.ts"] }, /start with a folder or file name/],
    ["an unknown rule", { rule: "SEC-2" }, /rule/],
    ["no reason", { reason: "n/a" }, /reason/],
    ["an approver that is not a GitHub handle", { approvedBy: "pending review" }, /approvedBy/],
    ["no expiry", { expires: undefined }, /expires/],
    ["an impossible date", { expires: "2027-02-31" }, /expires/],
    ["an expiry too far away", { expires: inDays(120) }, /90 days/],
    ["a date in the future", { date: inDays(3) }, /future/],
  ]) it(`rejects ${name}`, () => assert.match(problems(entry(fields)), message));

  it("rejects a malformed file", () => {
    const repo = createRepo({ [FILE]: "{" });
    assert.match(checkExceptions({ cwd: repo.dir }).errors.join("\n"), /valid JSON/);
    assert.match(checkExceptions({ cwd: createRepo({ [FILE]: '{"exceptions":{}}' }).dir }).errors.join("\n"), /list/);
  });

  it("warns two weeks before the end", () => assert.match(checkExceptions({ cwd: change({}, [entry({ expires: inDays(5) })]).cwd }).warnings.join("\n"), /expires on/));
});

describe("exceptions in the checks", () => {
  it("covers only the named rule and files, and shows its use", () => {
    const files = { [LEGACY]: "export const a = 1;\n" };
    const covered = checkDocs(change(files, [entry()]));
    assert.deepEqual(covered.errors, []);
    assert.match(covered.warnings.join("\n"), /DOC-1.*legacy\.ts.*@ada/);
    assert.match(checkDocs(change({ ...files, "apps/api/src/services/other.ts": "export {};\n" }, [entry()])).errors[0], /1 source file.*other\.ts/);
    assert.equal(checkDocs(change(files, [entry({ rule: "TST-12" })])).errors.length, 1);
  });

  it("does not apply an invalid or expired entry", () => {
    const files = { [LEGACY]: "export const a = 1;\n" };
    for (const fields of [{ date: inDays(-40), expires: inDays(-1) }, { approvedBy: "me" }]) assert.equal(checkDocs(change(files, [entry(fields)])).errors.length, 1);
  });

  it("covers feature code without a spec, also in a bootstrapped product", () => {
    const spec = entry({ rule: "DOC-3", paths: ["apps/web/src/features/pay/**"] });
    const repo = createRepo({ ".framework/project.json": "{}" });
    repo.write({ [CODE]: "export {};\n", [FILE]: registry(spec) });
    repo.commit("refactor: move file");
    const result = checkSpecs({ cwd: repo.dir, base: repo.base, config });
    assert.deepEqual(result.errors, []);
    assert.match(result.warnings.join("\n"), /DOC-3/);
    assert.ok(checkSpecs(change({ [CODE]: "export {};\n" })).errors.length > 0);
  });

  it("covers a file without a test or coverage", () => {
    const files = { [LEGACY]: "export const a = 1;\n" };
    const result = checkTests(change(files, [entry({ rule: "TST-12" })]));
    assert.deepEqual(result.errors, []);
    assert.match(result.warnings.join("\n"), /TST-12/);
    assert.ok(checkTests(change(files)).errors.length > 0);
  });

  it("still accepts the old forms during 0.8, with a warning", () => {
    const repo = createRepo();
    repo.write({ [CODE]: "export {};\n" });
    repo.commit("refactor: move\n\nDocs-Impact: none - file move only\nSpec-Impact: none - file move only");
    for (const check of [checkDocs, checkSpecs]) {
      const result = check({ cwd: repo.dir, base: repo.base, config });
      assert.deepEqual(result.errors, []);
      assert.match(result.warnings.join("\n"), /exceptions\.json.*0\.9/);
    }
  });

  it("shows the reviewer each new line marked as a fake secret", () => {
    const token = `ghp_${"a1B2".repeat(9)}`;
    const context = change({ "src/fixture.ts": `const t = "${token}"; // keel-allow-${"secret"}: fixture\n` });
    const result = checkSecrets(context);
    assert.deepEqual(result.errors, []);
    assert.match(result.warnings.join("\n"), /src\/fixture\.ts:1/);
    assert.doesNotMatch(result.warnings.join("\n"), /ghp_/);
  });

  it("belongs to the checks that the protected run repeats", () => {
    const { cwd, base } = change({}, [entry({ paths: [] })]);
    const { status, stdout } = spawnSync(process.execPath, [CLI, "guard", "--base", base], { cwd, encoding: "utf8" });
    assert.equal(status, 1);
    assert.match(stdout, /FAIL {2}exceptions/);
  });
});
