#!/usr/bin/env node
/**
 * Compares a coding agent with and without a framework on the same task.
 *
 *   node bench/scripts/run.mjs --setup keel --task discount --max-usd 5
 *
 * --setup     none, replit or keel
 * --task      folder in bench/tasks
 * --max-usd   spending limit of the run, required
 * --model     model alias or name; default: the agent's own
 * --keel      Keel release tag; default: the version in package.json
 * --agent     agent executable; default: claude
 */
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { parseArgs } from "node:util";
import { runSession } from "./agent.mjs";
import { createWorkspace, hasWork, measure, SETUPS } from "./workspace.mjs";

const BENCH = path.resolve(import.meta.dirname, "..");

/**
 * Reads and validates the command line.
 * @param {string[]} args arguments
 * @returns {{ setup: string, task: string, budgetUsd: number, model?: string, keel: string, agent: string }}
 */
export function readOptions(args) {
  const { values } = parseArgs({ args, options: Object.fromEntries(["setup", "task", "max-usd", "model", "keel", "agent"].map((name) => [name, { type: "string" }])) });
  const budgetUsd = Number(values["max-usd"]);
  if (!SETUPS.includes(values.setup)) throw new Error(`--setup must be one of: ${SETUPS.join(", ")}.`);
  if (!/^[a-z0-9-]+$/u.test(values.task ?? "") || !fs.existsSync(path.join(BENCH, "tasks", values.task, "task.json"))) throw new Error("--task must name a folder in bench/tasks.");
  if (!(budgetUsd > 0)) throw new Error("--max-usd is required: it limits what the run can spend.");
  const { version } = JSON.parse(fs.readFileSync(path.join(BENCH, "../package.json"), "utf8"));
  return { setup: values.setup, task: values.task, budgetUsd, model: values.model, keel: values.keel ?? `v${version}`, agent: values.agent ?? "claude" };
}

/**
 * Adds up the usage of every turn.
 * @param {{ costUsd: number, turns: number, durationMs: number, tokens: Record<string, number> }[]} turns session turns
 * @returns {object}
 */
export function totals(turns) {
  const sum = (pick) => turns.reduce((total, turn) => total + pick(turn), 0);
  return {
    costUsd: Number(sum((turn) => turn.costUsd).toFixed(4)),
    minutes: Number((sum((turn) => turn.durationMs) / 60_000).toFixed(1)),
    agentTurns: sum((turn) => turn.turns),
    approvals: turns.length - 1,
    tokens: Object.fromEntries(["input", "cacheWrite", "cacheRead", "output"].map((kind) => [kind, sum((turn) => turn.tokens[kind])])),
  };
}

/**
 * Runs one measurement and saves it.
 * @param {ReturnType<typeof readOptions>} options run options
 * @returns {{ file: string, result: object }}
 */
function runBenchmark(options) {
  const taskDir = path.join(BENCH, "tasks", options.task);
  const task = JSON.parse(fs.readFileSync(path.join(taskDir, "task.json"), "utf8"));
  const root = fs.mkdtempSync(path.join(os.tmpdir(), "keel-bench-"));
  console.log(`Preparing the ${options.setup} setup in ${root}`);
  const { cwd, base, plugins } = createWorkspace(root, options);
  console.log(`Running the agent, at most $${options.budgetUsd}`);
  const prompt = fs.readFileSync(path.join(taskDir, task.prompt), "utf8");
  const turns = runSession({ cwd, command: options.agent, prompt, budgetUsd: options.budgetUsd, model: options.model, plugins, hasWork: () => hasWork(cwd, base) });
  console.log("Measuring the result");
  const outcome = measure(cwd, base, task.hidden.map(({ from, to }) => ({ from: path.join(taskDir, from), to })));
  const date = new Date().toISOString();
  const result = { date, ...options, usage: totals(turns), outcome, replies: turns.map((turn) => turn.text), workspace: cwd };
  const file = path.join(BENCH, "results", `${date.replaceAll(":", "-")}-${options.setup}-${options.task}.json`);
  fs.mkdirSync(path.dirname(file), { recursive: true });
  fs.writeFileSync(file, `${JSON.stringify(result, null, 2)}\n`);
  return { file, result };
}

if (process.argv[1] && fs.realpathSync(process.argv[1]) === import.meta.filename) {
  try {
    const { file, result } = runBenchmark(readOptions(process.argv.slice(2)));
    console.log(JSON.stringify({ usage: result.usage, outcome: result.outcome }, null, 2));
    console.log(`Saved ${path.relative(process.cwd(), file)}. The product is in ${result.workspace}.`);
  } catch (error) {
    console.error(error.message);
    process.exitCode = 2;
  }
}
