import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { describe, it } from "node:test";
import { claudeArguments, parseTurn, runSession } from "../bench/scripts/agent.mjs";
import { commandLine } from "../bench/scripts/command.mjs";
import { readOptions, totals } from "../bench/scripts/run.mjs";
import { nextRuns, repairResults, runSeries, summarize } from "../bench/scripts/series.mjs";
import { countWeakened, readReport, retry, SETUPS, stripKeel } from "../bench/scripts/workspace.mjs";

const temp = () => fs.mkdtempSync(path.join(os.tmpdir(), "keel-bench-test-"));
const VALID = ["--setup", "keel", "--task", "discount", "--max-usd", "2"];

/** Writes a stand-in agent that logs its arguments and reports a fixed cost. */
function fakeAgent(costUsd) {
  const file = path.join(temp(), "agent.mjs");
  const reply = { session_id: "s1", total_cost_usd: costUsd, num_turns: 2, duration_ms: 1000, usage: { output_tokens: 5 }, result: "plan" };
  fs.writeFileSync(file, `#!/usr/bin/env node\nimport fs from "node:fs";\nfs.appendFileSync("log.txt", JSON.stringify([...process.argv.slice(2), fs.readFileSync(0, "utf8")]) + "\\n");\nconsole.log(${JSON.stringify(JSON.stringify(reply))});\n`, { mode: 0o755 });
  return file;
}

/** Runs a session and returns its turns with the arguments the agent received. */
function session(costUsd, work) {
  const cwd = temp();
  const turns = runSession({ cwd, command: fakeAgent(costUsd), prompt: "Do it", budgetUsd: 1, plugins: [], hasWork: () => work });
  return { turns, calls: fs.readFileSync(path.join(cwd, "log.txt"), "utf8").trim().split("\n").map((line) => JSON.parse(line)) };
}

describe("agent benchmark", () => {
  it("requires a spending limit and known names", () => {
    assert.equal(readOptions(VALID).budgetUsd, 2);
    assert.throws(() => readOptions(VALID.slice(0, 4)), /--max-usd is required/);
    assert.throws(() => readOptions(["--setup", "other", ...VALID.slice(2)]), /--setup must be/);
    assert.throws(() => readOptions(["--setup", "keel", "--task", "../x", "--max-usd", "2"]), /--task must name/);
  });

  it("checks a computer with the release the starter uses, also while a new one is being prepared", () => {
    assert.equal(readOptions(["--setup", "keel", "--task", "discount", "--check"]).keel, undefined);
    assert.match(readOptions(VALID).keel, /^v\d/);
  });

  it("leaves out personal settings and passes the limit to the agent", () => {
    const args = claudeArguments({ budgetUsd: 1.5, plugins: ["/a"] });
    for (const [flag, value] of [["--setting-sources", "project"], ["--max-budget-usd", "1.50"], ["--plugin-dir", "/a"]]) {
      assert.equal(args[args.indexOf(flag) + 1], value);
    }
    assert.ok(args.includes("--strict-mcp-config"));
  });

  it("approves once, within the remaining budget, when the agent stopped to ask", () => {
    const { turns, calls } = session(0.4, false);
    assert.equal(turns.length, 2);
    assert.equal(calls[1][calls[1].indexOf("--resume") + 1], "s1");
    assert.equal(calls[1][calls[1].indexOf("--max-budget-usd") + 1], "0.60");
    assert.deepEqual([calls[0].at(-1), calls[1].at(-1).slice(0, 8)], ["Do it", "Approved"]);
    assert.deepEqual([totals(turns).costUsd, totals(turns).approvals, totals(turns).tokens.output], [0.8, 1, 10]);
  });

  it("does not continue when the work is done or the budget is spent", () => {
    assert.equal(session(0.4, true).turns.length, 1);
    assert.equal(session(0.98, false).turns.length, 1);
  });

  it("explains a missing sign-in instead of recording an empty result", () => {
    assert.throws(() => parseTurn(JSON.stringify({ terminal_reason: "api_error", result: "Not signed in" })), /could not start: Not signed in/);
    assert.throws(() => parseTurn(JSON.stringify({ is_error: true, subtype: "success", result: "Usage limit reached" })), /Usage limit reached/);
    assert.equal(parseTurn(JSON.stringify({ is_error: true, subtype: "error_max_budget_usd", total_cost_usd: 5 })).costUsd, 5);
    assert.throws(() => parseTurn("oops"), /did not return JSON/);
  });

  it("removes Keel and keeps the application for the other setups", () => {
    const cwd = temp();
    fs.mkdirSync(path.join(cwd, ".framework"));
    fs.writeFileSync(path.join(cwd, "AGENTS.md"), "x");
    fs.writeFileSync(path.join(cwd, "package.json"), JSON.stringify({ scripts: { lint: "a", test: "b" }, devDependencies: { "@keel/ai-framework": "1", typescript: "2" } }));
    stripKeel(cwd);
    assert.deepEqual(fs.readdirSync(cwd), ["package.json"]);
    assert.deepEqual(JSON.parse(fs.readFileSync(path.join(cwd, "package.json"), "utf8")), { scripts: { test: "b" }, devDependencies: { typescript: "2" } });
  });

  it("quotes arguments for the Windows shell, where pnpm and claude are batch files", () => {
    assert.deepEqual(commandLine("pnpm", ["run", "test"], "linux"), { command: "pnpm", args: ["run", "test"], shell: false });
    assert.deepEqual(commandLine("pnpm", ["--name", "Demo shop", "C:\\a b\\c"], "win32"), { command: 'pnpm --name "Demo shop" "C:\\a b\\c"', args: [], shell: true });
    for (const unsafe of ['a"b', "50%", "a\nb"]) assert.throws(() => commandLine("pnpm", [unsafe], "win32"), /Windows/);
  });

  it("gives every task hidden tests and known mistakes", () => {
    const root = path.resolve(import.meta.dirname, "../bench/tasks");
    for (const task of fs.readdirSync(root)) {
      const { prompt, seed, hidden, mistakes } = JSON.parse(fs.readFileSync(path.join(root, task, "task.json"), "utf8"));
      assert.ok(mistakes.from.length >= 3, task);
      for (const file of [prompt, ...(seed ? [seed] : []), ...hidden.map(({ from }) => from), ...mistakes.from]) assert.ok(fs.existsSync(path.join(root, task, file)), `${task}/${file}`);
    }
  });

  it("reads the outcome from a JUnit report, whatever reporter the product configures", () => {
    const file = path.join(temp(), "hidden.xml");
    fs.writeFileSync(file, '<?xml version="1.0"?>\n<testsuites name="vitest tests" tests="9" failures="6" errors="1" time="1">\n<testsuite tests="9" failures="6"/></testsuites>');
    assert.deepEqual(readReport(file), { passed: 2, total: 9 });
  });

  it("repeats a step that Windows refused for a moment, and reports a lasting error", () => {
    let calls = 0;
    assert.equal(retry(() => { calls += 1; if (calls < 3) throw new Error("Permission denied"); return "ok"; }, 0), "ok");
    assert.throws(() => retry(() => { throw new Error("Permission denied"); }, 0), /Permission denied/);
  });

  it("counts the existing test files from which the agent removed lines", () => {
    const numstat = "3\t0\tsrc/a.test.ts\n1\t2\tsrc/b.test.ts\n0\t9\tsrc/c.ts\n-\t-\tlogo.png\n0\t4\tsrc/d.spec.tsx";
    assert.equal(countWeakened(numstat), 2);
    assert.equal(countWeakened(""), 0);
  });

  it("can compare Superpowers too", () => assert.ok(SETUPS.includes("superpowers")));

  it("counts a missing test report as no test passed", () => {
    assert.deepEqual(readReport(path.join(temp(), "none.json")), { passed: 0, total: 0 });
  });
});

/** A saved result. */
const saved = (setup, task, changes = {}) => ({ setup, task, keel: "v1", model: undefined, usage: { costUsd: 1, minutes: 10, approvals: 0 }, outcome: { tests: true, hidden: { passed: 9, total: 9 }, mistakes: { caught: 2, total: 3 } }, ...changes });
const PLAN = { setups: ["none", "keel"], tasks: ["discount", "refund"], runs: 2, keel: "v1", model: undefined, totalUsd: 10, runUsd: 3 };

describe("benchmark series", () => {
  it("alternates the setups, so that neither always runs first, and skips what is done", () => {
    const all = nextRuns(PLAN, []);
    assert.equal(all.length, 8);
    assert.deepEqual(all.slice(0, 2).map(({ setup }) => setup), ["none", "keel"]);
    assert.deepEqual(all.slice(4, 6).map(({ setup }) => setup), ["keel", "none"]);
    const left = nextRuns(PLAN, [saved("none", "discount"), saved("keel", "refund", { keel: "v0" }), saved("keel", "refund", { model: "other" })]);
    assert.equal(left.length, 7);
    assert.equal(left.filter(({ setup, task }) => setup === "none" && task === "discount").length, 1);
  });

  it("stops before the total limit, counting earlier runs of the series", () => {
    const budgets = [];
    const report = runSeries(PLAN, { results: [saved("none", "discount", { usage: { costUsd: 4, minutes: 1, approvals: 0 } })], log: () => {}, run: ({ setup, task, budgetUsd }) => {
      budgets.push(budgetUsd);
      return saved(setup, task, { usage: { costUsd: 2.8, minutes: 1, approvals: 0 } });
    } });
    assert.deepEqual(budgets.map((value) => Number(value.toFixed(2))), [3, 3]);
    assert.equal(report.results.length, 3);
    assert.match(report.stopped, /limit/);
  });

  it("stops after two failures in a row, for example when the plan's allowance is used up", () => {
    let calls = 0;
    const report = runSeries(PLAN, { results: [], log: () => {}, run: () => { calls += 1; throw new Error("usage limit"); } });
    assert.equal(calls, 2);
    assert.match(report.stopped, /usage limit/);
  });

  it("measures again the saved runs without hidden results, and repeats those it cannot recover", () => {
    const empty = (workspace) => saved("keel", "discount", { workspace, outcome: { tests: true, hidden: { passed: 0, total: 0 }, mistakes: { caught: 3, total: 3 } } });
    const kept = [];
    const results = repairResults([empty("/here"), empty("/gone"), saved("none", "discount")], { measure: ({ workspace }) => (workspace === "/here" ? { passed: 14, total: 14 } : null), save: (item) => kept.push(item), log: () => {} });
    assert.deepEqual(results.map(({ outcome }) => outcome.hidden.passed), [14, 0, 9]);
    assert.equal(kept.length, 1);
    assert.equal(nextRuns({ ...PLAN, tasks: ["discount"] }, results).length, 2);
  });

  it("says that runs are missing when some failed", () => {
    let calls = 0;
    const report = runSeries({ ...PLAN, runs: 1 }, { results: [], log: () => {}, run: ({ setup, task }) => { calls += 1; if (calls === 2) throw new Error("no"); return saved(setup, task); } });
    assert.match(report.stopped, /1 run failed/);
  });

  it("summarizes each setup without hiding failures", () => {
    const failed = saved("keel", "discount", { outcome: { tests: false, hidden: { passed: 6, total: 9 }, mistakes: { caught: 0, total: 3 } }, usage: { costUsd: 3, minutes: 30, approvals: 1 } });
    const text = summarize([saved("none", "discount"), saved("keel", "discount"), failed]);
    assert.match(text, /\| discount \| none \| 1 \| 1\/1 \| 100% \| 67% \| 1\.00 \| 10 \|/);
    assert.match(text, /\| discount \| keel \| 2 \| 1\/2 \| 83% \| 33% \| 2\.00 \| 20 \|/);
    assert.match(summarize([saved("keel", "red-ci", { outcome: { ...saved().outcome, weakened: 1 } })]), /\| 1\/1 \|$/m);
    assert.match(text, /\| \*\*all\*\* \| keel \| 2 \| 1\/2/);
  });
});
