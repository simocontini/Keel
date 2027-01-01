/**
 * Check `evidence` (TST-14): every proof of a plan changed by the branch names a test that ran and
 * passed. The results come from the test reports, not from what the specification says.
 */
import fs from "node:fs";
import process from "node:process";
import { git, showFile } from "./lib/git.mjs";
import { changedPlans } from "./lib/plan-history.mjs";
import { readProofs } from "./lib/plan.mjs";
import { readResults, testKey } from "./lib/test-results.mjs";
import { readTests } from "./lib/test-source.mjs";
import { createResult } from "./result.mjs";

/** @typedef {{ spec: string, id: string, criteria: { id: string, text: string }[], file: string, title: string, expected: string, line?: number, assertions: string[], outcome: string }} Row */

/**
 * Finds the outcome of a proof. With several tests of the same title, one that did not pass decides.
 * @param {import("./lib/test-results.mjs").Results} results reports
 * @param {{ file: string, title: string }} proof proof row
 * @returns {string}
 */
function outcomeOf(results, { file, title }) {
  const statuses = results.tests.get(testKey(file, title));
  if (!statuses) return "did not run";
  return statuses.find((status) => status !== "passed") ?? "passed";
}

/**
 * Joins the proofs of the changed plans with the code and the result of their tests.
 * @param {{ cwd: string, base: string, specsDir: string }} context repository, base and specs folder
 * @param {import("./lib/test-results.mjs").Results} results reports
 * @returns {Row[]}
 */
function collectRows(context, results) {
  return changedPlans(context).flatMap((spec) =>
    readProofs(showFile("HEAD", spec, context.cwd) ?? "").map((proof) => {
      const source = readTests(proof.file, context.cwd).get(proof.title);
      return { spec, ...proof, line: source?.line, assertions: source?.assertions ?? [], outcome: outcomeOf(results, proof) };
    }));
}

/**
 * Describes a row for the terminal.
 * @param {Row} row proof with its result
 * @returns {string[]}
 */
function describeRow({ spec, id, criteria, file, line, expected, assertions, outcome }) {
  return [
    `${spec} ${id}: ${outcome} — ${file}:${line ?? "?"}`,
    ...criteria.map((criterion) => `  criterion ${criterion.id}: ${criterion.text}`),
    `  expected: ${expected}`,
    ...assertions.map((assertion) => `  asserted: ${assertion}`),
  ];
}

/**
 * Makes repository text safe inside a Markdown table cell.
 * @param {string} text text from a specification or a test
 * @returns {string} inline code
 */
function cell(text) {
  return `<code>${text.replaceAll("&", "&amp;").replaceAll("<", "&lt;").replaceAll(">", "&gt;").replaceAll("|", "&#124;").replaceAll("`", "&#96;").replaceAll("[", "&#91;").replaceAll("*", "&#42;").replaceAll("_", "&#95;")}</code>`;
}

/**
 * Adds the comparison to the summary of the CI run, with the commit and the run it belongs to.
 * @param {Row[]} rows proofs with their result
 * @param {string} commit checked commit
 */
function writeSummary(rows, commit) {
  const { GITHUB_STEP_SUMMARY: file, GITHUB_SERVER_URL: server, GITHUB_REPOSITORY: repository, GITHUB_RUN_ID: run } = process.env;
  if (!file || rows.length === 0) return;
  const lines = rows.map(({ criteria, expected, assertions, outcome, ...row }) => [
    criteria.map(({ id, text }) => cell(`${id}. ${text}`)).join("<br>"),
    cell(expected),
    `${assertions.map(cell).join("<br>") || "none found"}<br>${cell(`${row.file}:${row.line ?? "?"}`)}`,
    cell(outcome),
  ].join(" | "));
  fs.appendFileSync(file, [
    "## Keel: proofs to compare", "",
    `Commit \`${commit}\`, [run ${run}](${server}/${repository}/actions/runs/${run}). Check that each assertion proves its criterion: a passing test can expect the wrong value.`, "",
    "| Criterion | Expected | Assertions in the test | Result |", "|---|---|---|---|",
    ...lines.map((line) => `| ${line} |`), "",
  ].join("\n"));
}

/**
 * Runs the evidence check.
 * @param {{ cwd: string, base: string, config: typeof import("./lib/config.mjs").DEFAULT_CONFIG }} context
 * @returns {import("./result.mjs").CheckResult}
 */
export function checkEvidence({ cwd, base, config }) {
  const result = createResult("evidence");
  const { resultsDir, requireResults } = config.tests;
  const results = readResults(cwd, resultsDir);
  const rows = collectRows({ cwd, base, specsDir: config.specs.dir }, results);
  if (rows.length === 0) {
    result.notes.push("No plan with proofs changed.");
    return result;
  }
  result.errors.push(...results.errors);
  if (results.reports === 0) {
    const message = `No test report in ${resultsDir}/. Make the test runner write its JSON report there, then run the tests.`;
    if (requireResults) result.errors.push(message);
    else result.warnings.push(`${message} Without it the proofs are only declared. Reports become mandatory with Keel 0.9.`);
    return result;
  }
  const commit = git(["rev-parse", "HEAD"], cwd);
  if (results.started < Number(git(["show", "-s", "--format=%ct", "HEAD"], cwd)) * 1000) result.warnings.push("The test report was written before the checked commit: run the tests again.");
  result.notes.push(...rows.flatMap(describeRow));
  result.errors.push(...rows.filter(({ outcome }) => outcome !== "passed").map(({ spec, id, title, file, outcome }) => `${spec} ${id}: the test "${title}" in ${file} ${["did not run", "failed"].includes(outcome) ? outcome : `was ${outcome}`}.`));
  writeSummary(rows, commit);
  return result;
}
