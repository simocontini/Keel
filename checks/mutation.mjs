/**
 * `keel mutation`: alters the calculations a branch changed, with Stryker, and reports the
 * alterations no test notices (ADR-0021). It runs the tests of the project, so it is a command of
 * its own and not a gate of `keel-check`. It observes and never fails because of what it finds.
 */
import { spawnSync } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { git } from "./lib/git.mjs";
import { matchesAny } from "./lib/glob.mjs";
import { addedLines } from "./secrets.mjs";

const RUNNER = "node_modules/@stryker-mutator/core/bin/stryker.js";
const TEMP_DIR = ".stryker-tmp";
const UNDETECTED = { Survived: "no test failed", NoCoverage: "no test runs this line" };
const DETECTED = ["Killed", "Timeout"];

/** @typedef {{ cwd: string, base: string, config: typeof import("./lib/config.mjs").DEFAULT_CONFIG }} Context */
/** @typedef {{ dir: string, mutate: string[] }} Workspace */
/** @typedef {{ status: number | null, timedOut?: boolean, output?: string }} Outcome */
/** @typedef {{ text: string, file?: string, line?: number }} Warning */

/**
 * Groups consecutive line numbers in Stryker's `file:start-end` form.
 * @param {string} file path inside the workspace
 * @param {number[]} lines added lines in ascending order
 * @returns {string[]}
 */
function toRanges(file, lines) {
  const ranges = [];
  for (const line of lines) {
    const last = ranges.at(-1);
    if (last && line === last[1] + 1) last[1] = line;
    else ranges.push([line, line]);
  }
  const literal = file.replace(/[[\]{}()*?!]/gu, "\\$&");
  return ranges.map(([start, end]) => `${literal}:${start}-${end}`);
}

/**
 * Finds the workspace of a file: the nearest folder with a package.json.
 * @param {string} cwd repository root
 * @param {string} file repository-relative path
 * @returns {string} repository-relative folder, `.` for the root
 */
function workspaceOf(cwd, file) {
  let dir = path.posix.dirname(file);
  while (dir !== "." && !fs.existsSync(path.join(cwd, dir, "package.json"))) dir = path.posix.dirname(dir);
  return dir;
}

/**
 * Tells whether a workspace declares Vitest, the only runner supported.
 * @param {string} cwd repository root
 * @param {string} dir workspace folder
 * @returns {boolean}
 */
function usesVitest(cwd, dir) {
  const { dependencies, devDependencies } = JSON.parse(fs.readFileSync(path.join(cwd, dir, "package.json"), "utf8"));
  return Boolean({ ...dependencies, ...devDependencies }.vitest);
}

/**
 * Lists the changed lines to alter, by workspace.
 * @param {Context} context repository, base and settings
 * @returns {{ workspaces: Workspace[], skipped: string[] }}
 */
export function planMutation({ cwd, base, config }) {
  const { sourceGlobs, ignoreGlobs } = config.mutation;
  const byFile = new Map();
  for (const { file, line } of addedLines(git(["diff", "-U0", "--no-color", `${base}...HEAD`], cwd))) {
    if (!matchesAny(file, sourceGlobs) || matchesAny(file, ignoreGlobs)) continue;
    byFile.set(file, [...(byFile.get(file) ?? []), line]);
  }
  const groups = new Map();
  for (const [file, lines] of byFile) {
    const dir = workspaceOf(cwd, file);
    groups.set(dir, [...(groups.get(dir) ?? []), ...toRanges(path.posix.relative(dir, file), lines)]);
  }
  const all = [...groups].map(([dir, mutate]) => ({ dir, mutate }));
  return {
    workspaces: all.filter(({ dir }) => usesVitest(cwd, dir)),
    skipped: all.filter(({ dir }) => !usesVitest(cwd, dir)).map(({ dir }) => `${dir} does not use Vitest: its changed calculations are not checked.`),
  };
}

/**
 * Runs the Stryker installed in the repository.
 * @param {{ cwd: string, root: string, settings: object, timeout: number }} options workspace, repository root, settings and limit in ms
 * @returns {Outcome}
 */
function runStryker({ cwd, root, settings, timeout }) {
  const runner = [cwd, root].map((dir) => path.join(dir, RUNNER)).find((file) => fs.existsSync(file));
  if (!runner) throw new Error("Stryker is not installed. Run 'keel add mutation-testing', install, and approve the two dependencies (DEP-1).");
  const file = `${settings.jsonReporter.fileName}.config.json`;
  fs.writeFileSync(file, JSON.stringify(settings));
  const { status, error, stdout, stderr } = spawnSync(process.execPath, [runner, "run", file], { cwd, encoding: "utf8", timeout, killSignal: "SIGKILL", maxBuffer: 64 * 1024 * 1024 });
  return { status, timedOut: error?.code === "ETIMEDOUT", output: `${stdout}${stderr}` };
}

/**
 * Reads the text a mutant replaces.
 * @param {string} source file content
 * @param {{ start: { line: number, column: number }, end: { line: number, column: number } }} location position, counted from 1
 * @returns {string} the first line of the text
 */
function originalText(source, { start, end }) {
  const line = source.split("\n")[start.line - 1] ?? "";
  return line.slice(start.column - 1, end.line === start.line ? end.column - 1 : undefined);
}

/**
 * Turns the mutants of a report into warnings.
 * @param {{ cwd: string, dir: string, report: any }} context repository, workspace and Stryker report
 * @returns {{ warnings: Warning[], total: number }}
 */
function readMutants({ cwd, dir, report }) {
  const short = (text) => text.replace(/\s+/gu, " ").slice(0, 80);
  const warnings = [];
  let total = 0;
  for (const [name, { mutants }] of Object.entries(report.files)) {
    const file = path.posix.join(dir, name);
    const source = fs.readFileSync(path.join(cwd, file), "utf8");
    for (const { status, replacement, location } of mutants) {
      if (DETECTED.includes(status) || UNDETECTED[status]) total += 1;
      if (!UNDETECTED[status]) continue;
      const change = replacement === "{}" ? "The whole block was removed" : `'${short(originalText(source, location))}' became '${short(replacement ?? "")}'`;
      warnings.push({ file, line: location.start.line, text: `${change} and ${UNDETECTED[status]}.` });
    }
  }
  return { warnings, total };
}

/**
 * Checks one workspace.
 * @param {Context} context repository and settings
 * @param {Workspace} workspace lines to alter
 * @param {typeof runStryker} run runner
 * @returns {{ warnings: Warning[], total: number }}
 */
function mutateWorkspace({ cwd, config }, { dir, mutate }, run) {
  const output = fs.mkdtempSync(path.join(os.tmpdir(), "keel-mutation-"));
  const workspace = path.join(cwd, dir);
  const { timeoutMinutes } = config.mutation;
  const settings = {
    testRunner: "vitest", plugins: ["@stryker-mutator/vitest-runner"], mutate, coverageAnalysis: "perTest",
    reporters: ["json"], jsonReporter: { fileName: path.join(output, "report.json") }, tempDirName: TEMP_DIR, thresholds: { break: null },
  };
  try {
    const { timedOut, output: log = "" } = run({ cwd: workspace, root: cwd, settings, timeout: timeoutMinutes * 60_000 });
    if (timedOut) return { warnings: [{ text: `${dir}: stopped after ${timeoutMinutes} minutes without a result. Split the pull request or raise mutation.timeoutMinutes.` }], total: 0 };
    if (!fs.existsSync(settings.jsonReporter.fileName)) return { warnings: [{ text: `${dir}: Stryker did not finish. ${log.trim().split("\n").slice(-5).join(" ")}` }], total: 0 };
    return readMutants({ cwd, dir, report: JSON.parse(fs.readFileSync(settings.jsonReporter.fileName, "utf8")) });
  } finally {
    fs.rmSync(path.join(workspace, TEMP_DIR), { recursive: true, force: true });
    fs.rmSync(output, { recursive: true, force: true });
  }
}

/**
 * Alters the changed calculations and collects what no test noticed.
 * @param {Context} context repository, base and settings
 * @param {typeof runStryker} [run] runner
 * @returns {{ status: number, notes: string[], warnings: Warning[] }}
 */
export function runMutation(context, run = runStryker) {
  const { workspaces, skipped } = planMutation(context);
  const notes = [...skipped];
  if (workspaces.length === 0) return { status: 0, notes: [...notes, "No changed calculation to check."], warnings: [] };
  const started = Date.now();
  const results = workspaces.map((workspace) => mutateWorkspace(context, workspace, run));
  const warnings = results.flatMap((result) => result.warnings);
  const total = results.reduce((sum, result) => sum + result.total, 0);
  const noticed = total - warnings.filter(({ file }) => file).length;
  notes.push(`The tests noticed ${noticed} of ${total} alterations to the changed lines, in ${Math.round((Date.now() - started) / 1000)} seconds.`);
  return { status: 0, notes, warnings };
}
