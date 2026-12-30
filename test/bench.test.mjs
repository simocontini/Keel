import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { describe, it } from "node:test";
import { claudeArguments, parseTurn, runSession } from "../bench/scripts/agent.mjs";
import { readOptions, totals } from "../bench/scripts/run.mjs";
import { readReport, stripKeel } from "../bench/scripts/workspace.mjs";

const temp = () => fs.mkdtempSync(path.join(os.tmpdir(), "keel-bench-test-"));
const VALID = ["--setup", "keel", "--task", "discount", "--max-usd", "2"];

/** Writes a stand-in agent that logs its arguments and reports a fixed cost. */
function fakeAgent(costUsd) {
  const file = path.join(temp(), "agent.mjs");
  const reply = { session_id: "s1", total_cost_usd: costUsd, num_turns: 2, duration_ms: 1000, usage: { output_tokens: 5 }, result: "plan" };
  fs.writeFileSync(file, `#!/usr/bin/env node\nimport fs from "node:fs";\nfs.appendFileSync("log.txt", JSON.stringify(process.argv.slice(2)) + "\\n");\nconsole.log(${JSON.stringify(JSON.stringify(reply))});\n`, { mode: 0o755 });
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

  it("leaves out personal settings and passes the limit to the agent", () => {
    const args = claudeArguments({ prompt: "x", budgetUsd: 1.5, plugins: ["/a"] });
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
    assert.deepEqual([totals(turns).costUsd, totals(turns).approvals, totals(turns).tokens.output], [0.8, 1, 10]);
  });

  it("does not continue when the work is done or the budget is spent", () => {
    assert.equal(session(0.4, true).turns.length, 1);
    assert.equal(session(0.98, false).turns.length, 1);
  });

  it("explains a missing sign-in instead of recording an empty result", () => {
    assert.throws(() => parseTurn(JSON.stringify({ terminal_reason: "api_error", result: "Not signed in" })), /could not start: Not signed in/);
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

  it("counts a missing test report as no test passed", () => {
    assert.deepEqual(readReport(path.join(temp(), "none.json")), { passed: 0, total: 0 });
  });
});
