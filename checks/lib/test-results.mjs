/**
 * Reads the JSON reports of Vitest, Jest and Playwright. The tests write them, and the tests are
 * code of the branch: a report stops an agent in a hurry, not one that forges it (ADR-0020).
 */
import fs from "node:fs";
import path from "node:path";

/** @typedef {{ tests: Map<string, string[]>, files: Set<string>, started: number, errors: string[], reports: number }} Results */

/**
 * Builds the key of a test.
 * @param {string} file repository-relative path
 * @param {string} title test title
 * @returns {string}
 */
export function testKey(file, title) {
  return `${file}\0${title}`;
}

/**
 * Lists the outcomes of a Vitest or Jest report.
 * @param {any} report parsed report
 * @returns {{ file: string, title: string, status: string }[]}
 */
function jestOutcomes(report) {
  return report.testResults.flatMap(({ name, assertionResults }) => assertionResults.map(({ title, status }) => ({ file: name, title, status })));
}

/**
 * Lists the outcomes of a Playwright report. The last attempt counts; `expected` alone would also
 * accept a test that is declared to fail.
 * @param {any} report parsed report
 * @returns {{ file: string, title: string, status: string }[]}
 */
function playwrightOutcomes(report) {
  const collect = (suite) => [
    ...(suite.specs ?? []).flatMap(({ file, title, tests }) => tests.map(({ results }) => ({ file: path.resolve(report.config.rootDir, file), title, status: results.at(-1)?.status ?? "not run" }))),
    ...(suite.suites ?? []).flatMap(collect),
  ];
  return report.suites.flatMap(collect);
}

/**
 * Parses one report.
 * @param {string} file absolute path
 * @returns {{ outcomes: { file: string, title: string, status: string }[], started: number }}
 */
function readReport(file) {
  const report = JSON.parse(fs.readFileSync(file, "utf8"));
  if (Array.isArray(report.testResults)) return { outcomes: jestOutcomes(report), started: Number(report.startTime) };
  if (Array.isArray(report.suites) && report.config?.rootDir) return { outcomes: playwrightOutcomes(report), started: Date.parse(report.stats?.startTime) };
  throw new Error("is not a JSON report of Vitest, Jest or Playwright");
}

/**
 * Reads every report of a folder.
 * @param {string} cwd repository root
 * @param {string} dir folder with the reports
 * @returns {Results} outcomes by test, oldest start and unreadable reports
 */
export function readResults(cwd, dir) {
  const root = fs.realpathSync(cwd);
  const folder = path.join(cwd, dir);
  const names = fs.existsSync(folder) ? fs.readdirSync(folder).filter((name) => name.endsWith(".json")).sort() : [];
  const results = { tests: new Map(), files: new Set(), started: Infinity, errors: [], reports: names.length };
  for (const name of names) {
    try {
      const { outcomes, started } = readReport(path.join(folder, name));
      results.started = Math.min(results.started, started);
      for (const { file, title, status } of outcomes) {
        const relative = path.relative(file.startsWith(root) ? root : cwd, file).split(path.sep).join("/");
        const key = testKey(relative, title);
        results.files.add(relative);
        results.tests.set(key, [...(results.tests.get(key) ?? []), status]);
      }
    } catch (error) {
      results.errors.push(`${dir}/${name}: ${error.message}.`);
    }
  }
  return results;
}
