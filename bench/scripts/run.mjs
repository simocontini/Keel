#!/usr/bin/env node
/**
 * Compares a coding agent with and without a framework on the same task.
 *
 *   node bench/scripts/run.mjs --setup keel --task discount --max-usd 5
 *   node bench/scripts/run.mjs --setup keel --task discount --check
 *
 * --setup     none, replit, superpowers or keel
 * --task      folder in bench/tasks
 * --max-usd   spending limit of the run, required
 * --check     prepare and measure without starting the agent: it spends nothing
 * --model     model alias or name; default: the agent's own
 * --keel      Keel release tag; default: the version in package.json, or with --check the one the starter uses
 * --agent     agent executable; default: claude
 */
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { parseArgs } from "node:util";
import { runSession } from "./agent.mjs";
import { launch } from "./command.mjs";
import { createWorkspace, hasWork, measure, SETUPS } from "./workspace.mjs";

const BENCH = path.resolve(import.meta.dirname, "..");

/**
 * Reads and validates the command line.
 * @param {string[]} args arguments
 * @returns {{ setup: string, task: string, budgetUsd: number, model?: string, keel?: string, agent: string, check: boolean }}
 */
export function readOptions(args) {
  const text = Object.fromEntries(["setup", "task", "max-usd", "model", "keel", "agent"].map((name) => [name, { type: "string" }]));
  const { values } = parseArgs({ args, options: { ...text, check: { type: "boolean", default: false } } });
  const budgetUsd = values.check ? 0 : Number(values["max-usd"]);
  if (!SETUPS.includes(values.setup)) throw new Error(`--setup must be one of: ${SETUPS.join(", ")}.`);
  if (!/^[a-z0-9-]+$/u.test(values.task ?? "") || !fs.existsSync(path.join(BENCH, "tasks", values.task, "task.json"))) throw new Error("--task must name a folder in bench/tasks.");
  if (!values.check && !(budgetUsd > 0)) throw new Error("--max-usd is required: it limits what the run can spend.");
  return { setup: values.setup, task: values.task, budgetUsd, model: values.model, keel: values.keel ?? (values.check ? undefined : currentKeel()), agent: values.agent ?? "claude", check: values.check };
}

/**
 * Names the release of this checkout, which the starter must use too.
 * @returns {string} tag
 */
export function currentKeel() {
  return `v${JSON.parse(fs.readFileSync(path.join(BENCH, "../package.json"), "utf8")).version}`;
}

/**
 * Checks that the agent is installed.
 * @param {string} agent executable
 * @returns {string} version
 */
export function agentVersion(agent) {
  const { status, stdout } = launch(agent, ["--version"], {});
  if (status !== 0) throw new Error(`'${agent}' was not found. Install Claude Code (https://claude.com/claude-code), run '${agent}' once to sign in, then try again.`);
  return stdout.trim();
}

/**
 * Prepares the product of a task and measures it as it is, to find problems of this computer.
 * @param {ReturnType<typeof readOptions>} options run options
 * @returns {object} measurements; before any work the hidden tests fail
 */
export function checkComputer(options) {
  const { dir, seed, startsRed, ...task } = readTask(options.task);
  const root = fs.mkdtempSync(path.join(os.tmpdir(), "keel-bench-"));
  const { cwd, base } = createWorkspace(root, { ...options, seed });
  const outcome = measure(cwd, base, task);
  if (!outcome.typecheck || outcome.tests === startsRed) throw new Error(`The product does not pass its own checks on this computer. It is in ${cwd}.`);
  if (outcome.hidden.total === 0) throw new Error(`The hidden tests did not run on this computer. The product is in ${cwd}.`);
  return { task: dir, outcome };
}

/**
 * Reads a task with absolute paths.
 * @param {string} name folder in bench/tasks
 * @returns {{ dir: string, prompt: string, seed?: string, startsRed: boolean, hidden: { from: string, to: string }[], mistakes: { file: string, from: string[] } }}
 */
export function readTask(name) {
  const dir = path.join(BENCH, "tasks", name);
  const task = JSON.parse(fs.readFileSync(path.join(dir, "task.json"), "utf8"));
  const absolute = (file) => path.join(dir, file);
  return {
    dir,
    prompt: fs.readFileSync(absolute(task.prompt), "utf8"),
    seed: task.seed && absolute(task.seed),
    startsRed: Boolean(task.startsRed),
    hidden: task.hidden.map(({ from, to }) => ({ from: absolute(from), to })),
    mistakes: { file: task.mistakes.file, from: task.mistakes.from.map(absolute) },
  };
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
export function runBenchmark(options) {
  const { prompt, seed, hidden, mistakes } = readTask(options.task);
  const root = fs.mkdtempSync(path.join(os.tmpdir(), "keel-bench-"));
  console.log(`Preparing the ${options.setup} setup in ${root}`);
  const { cwd, base, plugins } = createWorkspace(root, { ...options, seed });
  console.log(`Running the agent, at most $${options.budgetUsd.toFixed(2)}`);
  const turns = runSession({ cwd, command: options.agent, prompt, budgetUsd: options.budgetUsd, model: options.model, plugins, hasWork: () => hasWork(cwd, base) });
  console.log("Measuring the result");
  const outcome = measure(cwd, base, { hidden, mistakes });
  const date = new Date().toISOString();
  const result = { date, ...options, models: [...new Set(turns.flatMap((turn) => turn.models))], usage: totals(turns), outcome, replies: turns.map((turn) => turn.text), workspace: cwd };
  const file = path.join(BENCH, "results", `${date.replaceAll(":", "-")}-${options.setup}-${options.task}.json`);
  fs.mkdirSync(path.dirname(file), { recursive: true });
  fs.writeFileSync(file, `${JSON.stringify(result, null, 2)}\n`);
  return { file, result };
}

if (process.argv[1] && fs.realpathSync(process.argv[1]) === import.meta.filename) {
  try {
    const options = readOptions(process.argv.slice(2));
    if (options.check) {
      console.log(JSON.stringify(checkComputer(options).outcome, null, 2));
      console.log(`The computer can run this task. Agent: ${agentVersion(options.agent)}.`);
      process.exit(0);
    }
    agentVersion(options.agent);
    const { file, result } = runBenchmark(options);
    console.log(JSON.stringify({ usage: result.usage, outcome: result.outcome }, null, 2));
    console.log(`Saved ${path.relative(process.cwd(), file)}. The product is in ${result.workspace}.`);
  } catch (error) {
    console.error(error.message);
    process.exitCode = 2;
  }
}
