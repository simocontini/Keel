/**
 * Creates the tag and the GitHub release of a version that is already on main with a green CI.
 */
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { KEEL_REPO, must, tagCommit } from "./run.mjs";
import { currentVersion, versionProblems } from "./versions.mjs";

const REQUIRED_JOBS = ["verify", "Fresh consumer smoke"];
/** Job of `keel-gates.yml`: GitHub attaches it to main, but it judges some other pull request. */
const PULL_REQUEST_JOB = "gates";
const HARMLESS = new Set(["success", "skipped", "neutral"]);

/**
 * Prepares the notes for the release page, where relative links do not work.
 * @param {string} notes English release notes
 * @param {string} version release version
 * @returns {string} Markdown without title and with absolute links
 */
export function releaseBody(notes, version) {
  const base = `https://github.com/${KEEL_REPO}/blob/v${version}/docs/releases/`;
  const body = notes.slice(Math.max(notes.indexOf("\n## ") + 1, 0));
  return body.replace(/\]\((?!https?:|#)([^)]+)\)/gu, (_, target) => `](${new URL(target, base).href})`);
}

/**
 * Checks that the local checkout is exactly the main branch on GitHub.
 * @param {import("./run.mjs").Runner} run command runner
 * @param {string} root repository root
 * @param {string} head local commit
 * @returns {string[]} problems
 */
function checkoutProblems(run, root, head) {
  const problems = [];
  if (must(run, "git", ["status", "--porcelain"], { cwd: root })) problems.push("The checkout has uncommitted changes.");
  if (must(run, "git", ["rev-parse", "origin/main"], { cwd: root }) !== head) problems.push(`HEAD ${head.slice(0, 7)} is not origin/main: run 'git switch main && git pull'.`);
  return problems;
}

/**
 * Checks every CI job of a commit.
 * @param {import("./run.mjs").Runner} run command runner
 * @param {string} commit commit SHA
 * @returns {string[]} problems
 */
function ciProblems(run, commit) {
  const all = JSON.parse(must(run, "gh", ["api", `repos/${KEEL_REPO}/commits/${commit}/check-runs?per_page=100`, "--jq", "[.check_runs[] | {name, status, conclusion}]"]));
  const jobs = all.filter(({ name }) => name !== PULL_REQUEST_JOB);
  const missing = REQUIRED_JOBS.filter((name) => !jobs.some((job) => job.name === name && job.conclusion !== "skipped"));
  const unfinished = jobs.filter((job) => !HARMLESS.has(job.conclusion));
  return [...missing.map((name) => `CI job ${name}: missing.`), ...unfinished.map(({ name, status, conclusion }) => `CI job ${name}: ${conclusion ?? status}.`)];
}

/**
 * Tells whether the GitHub release exists.
 * @param {import("./run.mjs").Runner} run command runner
 * @param {string} version release version
 * @returns {boolean}
 */
function releaseExists(run, version) {
  const { status, stderr } = run("gh", ["api", `repos/${KEEL_REPO}/releases/tags/v${version}`, "--silent"]);
  if (status !== 0 && !stderr.includes("404")) throw new Error(`Cannot read the releases: ${stderr.trim()}`);
  return status === 0;
}

/**
 * Verifies a release and, on request, creates it. A second run completes what the first one left.
 * @param {{ root: string, run: import("./run.mjs").Runner, yes: boolean }} options repository root, runner and confirmation
 * @returns {{ problems: string[], done: boolean, message?: string }}
 */
export function publish({ root, run, yes }) {
  const version = currentVersion(root);
  must(run, "git", ["fetch", "--quiet", "origin", "main"], { cwd: root });
  const head = must(run, "git", ["rev-parse", "HEAD"], { cwd: root });
  const tagged = tagCommit(run, version);
  if (tagged && tagged !== head) return { problems: [`v${version} is already on ${tagged.slice(0, 7)}, not on HEAD ${head.slice(0, 7)}. Prepare a new version.`], done: false };
  const problems = [...checkoutProblems(run, root, head), ...versionProblems(root), ...ciProblems(run, head)];
  let released = false;
  try {
    released = releaseExists(run, version);
  } catch (error) {
    problems.push(error.message);
  }
  if (problems.length > 0) return { problems, done: false };
  if (tagged && released) return { problems, done: true, message: `v${version} is already published.` };
  if (!yes) return { problems, done: false, message: `Ready: ${tagged ? "the release" : "the tag and the release"} v${version} on ${head}. Repeat with --yes to publish.` };
  createRelease({ root, run, version, target: tagged ? ["--verify-tag"] : ["--target", head] });
  return { problems, done: true, message: `Published https://github.com/${KEEL_REPO}/releases/tag/v${version}` };
}

/**
 * Creates the release, and the tag when it does not exist.
 * @param {{ root: string, run: import("./run.mjs").Runner, version: string, target: string[] }} options release and tag options
 */
function createRelease({ root, run, version, target }) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "keel-notes-"));
  try {
    const notes = path.join(dir, "notes.md");
    fs.writeFileSync(notes, releaseBody(fs.readFileSync(path.join(root, `docs/releases/v${version}.en.md`), "utf8"), version));
    must(run, "gh", ["release", "create", `v${version}`, "--repo", KEEL_REPO, "--title", `v${version}`, "--notes-file", notes, ...target]);
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
}
