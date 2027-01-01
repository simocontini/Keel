/** Enforces test changes and coverage for production files touched by a pull request. */
import fs from "node:fs";
import path from "node:path";
import { git } from "./lib/git.mjs";
import { classifyChange } from "./lib/change-class.mjs";
import { applyExceptions, oldFormWarning } from "./lib/exceptions.mjs";
import { matchesAny } from "./lib/glob.mjs";
import { readLineCoverage } from "./lib/lcov.mjs";
import { createResult } from "./result.mjs";

const SOURCE_EXTENSION = /\.(?:[cm]?[jt]s|[jt]sx)$/u;
const TEST_EXTENSION = /\.(?:test|spec)\.(?:[cm]?[jt]s|[jt]sx)$/u;
const TYPE_DECLARATION = /\.d\.[cm]?ts$/u;

function stem(file) {
  return file.replace(/(^|\/)(?:test|tests|__tests__)\//gu, "$1").replace(TEST_EXTENSION, "").replace(SOURCE_EXTENSION, "");
}

function readPrBody(cwd, explicit, eventPath) {
  if (explicit) return fs.readFileSync(path.resolve(cwd, explicit), "utf8");
  if (!eventPath) return "";
  const event = JSON.parse(fs.readFileSync(eventPath, "utf8"));
  return typeof event.pull_request?.body === "string" ? event.pull_request.body : "";
}

/**
 * Reads a reason from a visible Tests-Waiver line in the pull request body.
 * @param {string} text pull request body
 * @returns {string | undefined} waiver reason when present
 */
export function readTestWaiver(text) {
  const prose = text.replace(/<!--[\s\S]*?-->/gu, "").replace(/^\s*(```|~~~)[^\n]*\n[\s\S]*?^\s*\1[^\n]*$/gmu, "");
  const reason = /^Tests-Waiver:[ \t]*(\S[^\r\n]*)$/imu.exec(prose)?.[1]?.trim();
  return reason && !/^(?:<[^>]+>|none|n\/a|todo|reason)$/iu.test(reason) ? reason : undefined;
}

function hasChangedTest(file, tests, mappings) {
  const related = mappings.filter((mapping) => matchesAny(file, [mapping.source]));
  return tests.some((test) => stem(file) === stem(test) ||
    related.some((mapping) => matchesAny(test, mapping.tests)));
}

function enforceCoverage(files, options, cwd, result) {
  const report = path.resolve(cwd, options.coverageReport);
  if (!fs.existsSync(report)) {
    result.errors.push(`Missing coverage report ${options.coverageReport}. Run the test suite with LCOV output first.`);
    return;
  }
  const coverage = readLineCoverage(fs.readFileSync(report, "utf8"), cwd);
  for (const file of files) {
    const lines = coverage.get(file);
    if (!lines || lines.total === 0) {
      result.errors.push(`No executable line coverage reported for ${file}.`);
      continue;
    }
    const percent = lines.covered * 100 / lines.total;
    if (percent < options.minLineCoverage) {
      result.errors.push(`${file} has ${percent.toFixed(1)}% line coverage. Required: ${options.minLineCoverage}%.`);
    }
  }
}

function changedProductionFiles(files, options, tests) {
  const changedTests = new Set(tests);
  return files.filter((file) => !changedTests.has(file) && !TYPE_DECLARATION.test(file) &&
    SOURCE_EXTENSION.test(file) && matchesAny(file, options.sourceGlobs) && !matchesAny(file, options.ignoreGlobs));
}

/**
 * Checks related tests and per-file coverage against the PR merge base.
 * @param {{cwd: string, base: string, config: typeof import("./lib/config.mjs").DEFAULT_CONFIG, prBodyFile?: string}} context check context
 * @returns {import("./result.mjs").CheckResult} check outcome
 */
export function checkTests({ cwd, base, config, prBodyFile }) {
  const result = createResult("tests");
  try {
    const options = config.tests;
    const files = git(["diff", "--name-only", "-z", "--diff-filter=ACMRT", `${base}...HEAD`], cwd, false).split("\0").filter(Boolean);
    const tests = files.filter((file) => TEST_EXTENSION.test(file));
    const changed = changedProductionFiles(files, options, tests);
    if (changed.length === 0) {
      result.notes.push("No production files in the covered layers changed.");
      return result;
    }
    const { kind, summary } = classifyChange({ cwd, base, config });
    if (kind === "comments" || kind === "text") {
      result.notes.push(`No new test needed: ${summary}. The existing tests still run.`);
      return result;
    }
    const githubEvent = process.env.GITHUB_EVENT_NAME === "pull_request" ? process.env.GITHUB_EVENT_PATH : undefined;
    const waiver = readTestWaiver(readPrBody(cwd, prBodyFile, githubEvent));
    if (waiver) {
      result.warnings.push(oldFormWarning("Tests-Waiver", "TST-12", waiver));
      return result;
    }
    const { files: production, warnings } = applyExceptions(cwd, "TST-12", changed);
    result.warnings.push(...warnings);
    if (production.length === 0) return result;
    if (!Number.isFinite(options.minLineCoverage) || options.minLineCoverage <= 0 || options.minLineCoverage > 100) {
      throw new Error("tests.minLineCoverage must be a percentage greater than 0 and at most 100.");
    }
    for (const file of production) {
      if (!hasChangedTest(file, tests, options.mappings)) result.errors.push(`Add or change a corresponding test for ${file}.`);
    }
    enforceCoverage(production, options, cwd, result);
    result.notes.push(`${production.length} changed production file(s) checked for related tests and coverage.`);
  } catch (error) {
    result.errors.push(error.message);
  }
  return result;
}
