#!/usr/bin/env node
/**
 * Runs the whole comparison within one spending limit. Stop it at any time and repeat the same
 * command: finished runs are kept and not repeated.
 *
 *   node bench/scripts/series.mjs --max-usd 30
 *
 * --max-usd      limit for the whole series, earlier runs included; required
 * --run-max-usd  limit for one run; default 5
 * --runs         runs for each setup and task; default 3
 * --setups       default none,keel
 * --tasks        default: every folder in bench/tasks
 * --model        model alias or name; default: the agent's own
 * --report       print the results so far without running anything
 */
import fs from "node:fs";
import path from "node:path";
import { parseArgs } from "node:util";
import { agentVersion, currentKeel, readOptions, readTask, runBenchmark } from "./run.mjs";
import { measureHidden } from "./workspace.mjs";

const BENCH = path.resolve(import.meta.dirname, "..");
const RESULTS = path.join(BENCH, "results");
/** Less than this is not enough for an agent to finish anything. */
const MINIMUM_USD = 0.5;
const MAX_FAILURES = 2;

/** @typedef {{ setups: string[], tasks: string[], runs: number, keel: string, model?: string, totalUsd: number, runUsd: number }} Plan */

/**
 * Keeps the results that belong to a series. Without hidden results a run says nothing.
 * @param {Plan} plan series
 * @param {any[]} results saved results
 * @returns {any[]}
 */
function ofSeries({ setups, tasks, keel, model }, results) {
  return results.filter((item) => setups.includes(item.setup) && tasks.includes(item.task) && item.keel === keel && item.model === model && item.outcome.mistakes && item.outcome.hidden.total > 0);
}

/**
 * Measures again the runs whose hidden tests left no result. It starts no agent and spends nothing.
 * @param {any[]} results saved results
 * @param {{ measure: (item: any) => { passed: number, total: number } | null, save: (item: any) => void, log: (text: string) => void }} tools measurement, null when the product is gone; storage and output
 * @returns {any[]}
 */
export function repairResults(results, { measure, save, log }) {
  return results.map((item) => {
    if (item.outcome.hidden.total > 0) return item;
    const hidden = measure(item);
    log(`Measured again ${item.task}, setup ${item.setup}: ${hidden?.total ? `hidden tests ${hidden.passed}/${hidden.total}` : "not possible, the run will be repeated"}.`);
    if (!hidden?.total) return item;
    const repaired = { ...item, outcome: { ...item.outcome, hidden } };
    save(repaired);
    return repaired;
  });
}

/**
 * Lists the runs still to do. The order of the setups changes at each round, so that the time of
 * day or a change of the service does not always affect the same one.
 * @param {Plan} plan series
 * @param {any[]} results saved results
 * @returns {{ setup: string, task: string }[]}
 */
export function nextRuns(plan, results) {
  const done = new Map();
  for (const { setup, task } of ofSeries(plan, results)) done.set(`${setup} ${task}`, (done.get(`${setup} ${task}`) ?? 0) + 1);
  return Array.from({ length: plan.runs }, (_, round) => {
    const shift = round % plan.setups.length;
    const setups = [...plan.setups.slice(shift), ...plan.setups.slice(0, shift)];
    return plan.tasks.flatMap((task) => setups.map((setup) => ({ setup, task })))
      .filter(({ setup, task }) => (done.get(`${setup} ${task}`) ?? 0) <= round);
  }).flat();
}

/**
 * Runs what is left of a series.
 * @param {Plan} plan series
 * @param {{ results: any[], run: (options: { setup: string, task: string, budgetUsd: number }) => any, log: (text: string) => void }} tools saved results, runner and output
 * @returns {{ results: any[], stopped: string | null }}
 */
export function runSeries(plan, { results, run, log }) {
  const finished = ofSeries(plan, results);
  const pending = nextRuns(plan, results);
  let failures = 0;
  let failed = 0;
  for (const [index, { setup, task }] of pending.entries()) {
    const spent = finished.reduce((sum, item) => sum + item.usage.costUsd, 0);
    const budgetUsd = Math.min(plan.runUsd, plan.totalUsd - spent);
    if (budgetUsd < Math.min(MINIMUM_USD, plan.runUsd)) return { results: finished, stopped: `the limit of $${plan.totalUsd} is almost reached ($${spent.toFixed(2)} used)` };
    log(`\n[${index + 1}/${pending.length}] ${task}, setup ${setup}. Used so far: $${spent.toFixed(2)} of $${plan.totalUsd}.`);
    try {
      finished.push(run({ setup, task, budgetUsd }));
      failures = 0;
    } catch (error) {
      failures += 1;
      failed += 1;
      log(`This run failed and is not counted: ${error.message}`);
      if (failures === MAX_FAILURES) return { results: finished, stopped: `two runs in a row failed: ${error.message}` };
    }
  }
  return { results: finished, stopped: failed > 0 ? `${failed} run${failed > 1 ? "s" : ""} failed` : null };
}

/**
 * Calculates an average.
 * @param {number[]} values numbers
 * @returns {number}
 */
function average(values) {
  return values.reduce((sum, value) => sum + value, 0) / values.length;
}

/**
 * Writes one row of the summary.
 * @param {string} label task name
 * @param {string} setup setup name
 * @param {any[]} items results
 * @returns {string}
 */
function summaryRow(label, setup, items) {
  const share = (pick) => `${Math.round(average(items.map((item) => { const { part, total } = pick(item.outcome); return total === 0 ? 0 : part / total; })) * 100)}%`;
  const solved = items.filter(({ outcome: { hidden } }) => hidden.total > 0 && hidden.passed === hidden.total).length;
  return `| ${[
    label, setup, items.length, `${solved}/${items.length}`,
    share(({ hidden }) => ({ part: hidden.passed, total: hidden.total })),
    share(({ mistakes }) => ({ part: mistakes.caught, total: mistakes.total })),
    average(items.map(({ usage }) => usage.costUsd)).toFixed(2),
    Math.round(average(items.map(({ usage }) => usage.minutes))),
    `${items.filter(({ outcome }) => outcome.weakened > 0).length}/${items.length}`,
  ].join(" | ")} |`;
}

/**
 * Summarizes a series as a Markdown table.
 * @param {any[]} results results
 * @returns {string}
 */
export function summarize(results) {
  const setups = [...new Set(results.map(({ setup }) => setup))];
  const tasks = [...new Set(results.map(({ task }) => task))].sort();
  const rows = [...tasks, null].flatMap((task) => setups
    .map((setup) => ({ setup, items: results.filter((item) => item.setup === setup && (task === null || item.task === task)) }))
    .filter(({ items }) => items.length > 0)
    .map(({ setup, items }) => summaryRow(task ?? "**all**", setup, items)));
  return ["| Task | Setup | Runs | Solved | Hidden tests passed | Mistakes caught by its own tests | Cost ($) | Minutes | Runs that removed lines from old tests |", "|---|---|---|---|---|---|---|---|---|", ...rows].join("\n");
}

/**
 * Reads the saved results.
 * @returns {any[]}
 */
function savedResults() {
  const files = fs.existsSync(RESULTS) ? fs.readdirSync(RESULTS).filter((file) => file.endsWith(".json")).sort() : [];
  return files.map((file) => ({ ...JSON.parse(fs.readFileSync(path.join(RESULTS, file), "utf8")), file: path.join(RESULTS, file) }));
}

/** How to measure and store again a saved result. */
const REPAIR = {
  measure: ({ workspace, task }) => (fs.existsSync(path.join(workspace, "node_modules")) ? measureHidden(workspace, readTask(task).hidden) : null),
  save: ({ file, ...item }) => fs.writeFileSync(file, `${JSON.stringify(item, null, 2)}\n`),
  log: console.log,
};

/**
 * Reads the command line.
 * @param {string[]} args arguments
 * @returns {{ plan: Plan, report: boolean }}
 */
function readSeries(args) {
  const text = Object.fromEntries(["max-usd", "run-max-usd", "runs", "setups", "tasks", "model"].map((name) => [name, { type: "string" }]));
  const { values } = parseArgs({ args, options: { ...text, report: { type: "boolean", default: false } } });
  const plan = {
    setups: (values.setups ?? "none,keel").split(","),
    tasks: values.tasks?.split(",") ?? fs.readdirSync(path.join(BENCH, "tasks")).sort(),
    runs: Number(values.runs ?? 3),
    keel: currentKeel(),
    model: values.model,
    totalUsd: Number(values["max-usd"]),
    runUsd: Number(values["run-max-usd"] ?? 5),
  };
  if (!values.report && !(plan.totalUsd > 0 && plan.runUsd > 0)) throw new Error("--max-usd is required: it limits what the whole series can spend.");
  if (!Number.isInteger(plan.runs) || plan.runs < 1) throw new Error("--runs must be a whole number from 1.");
  for (const setup of plan.setups) for (const task of plan.tasks) readOptions(["--setup", setup, "--task", task, "--check"]);
  return { plan, report: values.report };
}

/**
 * Runs the command.
 * @param {string[]} args arguments
 * @returns {number} exit status: 1 while runs are missing
 */
function main(args) {
  const { plan, report } = readSeries(args);
  const results = repairResults(savedResults(), REPAIR);
  if (report) {
    console.log(summarize(ofSeries(plan, results)));
    return 0;
  }
  const agent = "claude";
  console.log(`${nextRuns(plan, results).length} runs to do with ${agentVersion(agent)}. Press Ctrl+C to stop; repeat the command to go on.`);
  const run = ({ setup, task, budgetUsd }) => {
    const { result } = runBenchmark({ setup, task, budgetUsd, model: plan.model, keel: plan.keel, agent, check: false });
    const { hidden, mistakes } = result.outcome;
    console.log(`Hidden tests ${hidden.passed}/${hidden.total}, mistakes caught ${mistakes.caught}/${mistakes.total}, $${result.usage.costUsd}, ${result.usage.minutes} minutes.`);
    return result;
  };
  const { results: finished, stopped } = runSeries(plan, { results, run, log: console.log });
  console.log(`\n${summarize(finished)}\n`);
  console.log(stopped ? `Stopped: ${stopped}. Repeat the command to go on.` : "The series is complete.");
  return stopped ? 1 : 0;
}

if (process.argv[1] && fs.realpathSync(process.argv[1]) === import.meta.filename) {
  try {
    process.exitCode = main(process.argv.slice(2));
  } catch (error) {
    console.error(error.message);
    process.exitCode = 2;
  }
}
