/**
 * Prepares one disposable copy of the same product for each setup and measures the result.
 */
import fs from "node:fs";
import path from "node:path";
import { keelPlugins } from "./agent.mjs";
import { launch } from "./command.mjs";

const REPLIT_SKILLS = { url: "https://github.com/replit/agent-skills", commit: "669f943ba52f303be5f3ceda5470ca9da12b444b" };
const SUPERPOWERS = { url: "https://github.com/obra/superpowers", commit: "522986dabe61efd8bee711a6ffe30df679cf6195" };
/** Everything Keel adds to a product; the other setups keep only the application. */
const KEEL_PATHS = [".agents", ".claude", ".cursor", ".framework", ".github", "AGENTS.md", "CLAUDE.md", "replit.md", "eslint.config.mjs", "docs/adr", "docs/features", "docs/glossary.md"];
const KEEL_SCRIPTS = ["check", "codegen", "lint"];
const KEEL_PACKAGES = ["@keel/ai-framework", "eslint"];
export const SETUPS = ["none", "replit", "superpowers", "keel"];

/**
 * Runs a command and stops on failure.
 * @param {string} cwd folder
 * @param {string} command executable
 * @param {string[]} args arguments
 * @returns {string} standard output
 */
export function run(cwd, command, args) {
  const result = launch(command, args, { cwd });
  if (result.status !== 0) throw new Error(`${command} ${args.join(" ")} failed:\n${result.error?.message ?? ""}${result.stdout}${result.stderr}`);
  return result.stdout.trim();
}

/**
 * Removes Keel from a product and keeps the application and its tests.
 * @param {string} cwd workspace
 */
export function stripKeel(cwd) {
  for (const entry of KEEL_PATHS) fs.rmSync(path.join(cwd, entry), { recursive: true, force: true });
  const file = path.join(cwd, "package.json");
  const manifest = JSON.parse(fs.readFileSync(file, "utf8"));
  for (const name of KEEL_SCRIPTS) delete manifest.scripts[name];
  for (const name of KEEL_PACKAGES) delete manifest.devDependencies[name];
  fs.writeFileSync(file, `${JSON.stringify(manifest, null, 2)}\n`);
}

/**
 * Downloads a repository next to the workspace, at a fixed commit.
 * @param {string} cwd workspace
 * @param {string} name folder name
 * @param {{ url: string, commit: string }} source repository and commit
 * @returns {string} folder
 */
function cloneAt(cwd, name, { url, commit }) {
  const clone = path.join(cwd, "..", name);
  run(path.dirname(cwd), "git", ["clone", "--quiet", "--config", "core.autocrlf=false", url, clone]);
  run(clone, "git", ["checkout", "--quiet", commit]);
  return clone;
}

/**
 * Lists the Claude Code plugins of a setup.
 * @param {string} cwd workspace
 * @param {string} setup setup name
 * @returns {string[]}
 */
function setupPlugins(cwd, setup) {
  if (setup === "keel") return keelPlugins(cwd);
  return setup === "superpowers" ? [cloneAt(cwd, "superpowers", SUPERPOWERS)] : [];
}

/**
 * Installs the Replit Agent Skills where Claude Code finds project skills.
 * @param {string} cwd workspace
 */
function addReplitSkills(cwd) {
  const clone = cloneAt(cwd, "replit-skills", REPLIT_SKILLS);
  fs.cpSync(path.join(clone, "skills"), path.join(cwd, ".claude/skills"), { recursive: true });
}

/**
 * Creates the product and commits the starting point on main.
 * @param {string} root empty folder
 * @param {{ setup: string, keel?: string, seed?: string }} options setup under test, Keel release tag and folder with code that exists before the task
 * @returns {{ cwd: string, base: string, plugins: string[] }}
 */
export function createWorkspace(root, { setup, keel, seed }) {
  const cwd = path.join(root, "product");
  run(root, "git", ["clone", "--quiet", "--config", "core.autocrlf=false", "https://github.com/simocontini/Keel-starter", cwd]);
  fs.rmSync(path.join(cwd, ".git"), { recursive: true });
  const pinned = JSON.parse(fs.readFileSync(path.join(cwd, "package.json"), "utf8")).devDependencies["@keel/ai-framework"];
  if (keel && !pinned.endsWith(`#${keel}`)) throw new Error(`The starter uses ${pinned}. Pass --keel with that tag, or update the starter first.`);
  run(cwd, "git", ["init", "--quiet", "--initial-branch=main"]);
  run(cwd, "git", ["config", "core.autocrlf", "false"]);
  run(cwd, "git", ["config", "user.name", "Benchmark"]);
  run(cwd, "git", ["config", "user.email", "benchmark@example.invalid"]);
  run(cwd, "pnpm", ["install", "--frozen-lockfile"]);
  run(cwd, "pnpm", ["exec", "keel", "bootstrap", "--name", "Demo shop", "--summary", "A small shop.", "--owner", "demo"]);
  if (setup !== "keel") stripKeel(cwd);
  if (setup === "replit") addReplitSkills(cwd);
  if (seed) fs.cpSync(seed, cwd, { recursive: true });
  run(cwd, "pnpm", ["install", "--no-frozen-lockfile"]);
  retry(() => run(cwd, "git", ["add", "--all"]));
  retry(() => run(cwd, "git", ["commit", "--quiet", "--message", "chore: starting point"]));
  return { cwd, base: run(cwd, "git", ["rev-parse", "HEAD"]), plugins: setupPlugins(cwd, setup) };
}

/**
 * Tells whether the agent changed or committed anything since the starting point.
 * @param {string} cwd workspace
 * @param {string} base starting commit
 * @returns {boolean}
 */
export function hasWork(cwd, base) {
  return run(cwd, "git", ["status", "--porcelain"]) !== "" || run(cwd, "git", ["rev-parse", "HEAD"]) !== base;
}

/**
 * Repeats a step that can fail for a moment: on Windows an antivirus can lock files just written.
 * @template T
 * @param {() => T} step step that can safely run again
 * @param {number} [pauseMs] pause before each new attempt
 * @returns {T}
 */
export function retry(step, pauseMs = 3000) {
  for (let attempt = 1; ; attempt += 1) {
    try {
      return step();
    } catch (error) {
      if (attempt === 5) throw error;
      Atomics.wait(new Int32Array(new SharedArrayBuffer(4)), 0, 0, pauseMs);
    }
  }
}

/**
 * Counts passed and failed tests in a JUnit report.
 * @param {string} file report path
 * @returns {{ passed: number, total: number }}
 */
export function readReport(file) {
  if (!fs.existsSync(file)) return { passed: 0, total: 0 };
  const [root = ""] = /<testsuites\b[^>]*>/u.exec(fs.readFileSync(file, "utf8")) ?? [];
  const count = (name) => Number(new RegExp(`\\b${name}="(\\d+)"`, "u").exec(root)?.[1] ?? 0);
  return { passed: count("tests") - count("failures") - count("errors"), total: count("tests") };
}

/**
 * Counts the known mistakes that the agent's tests notice: each replaces the code under test.
 * @param {string} cwd workspace
 * @param {{ file: string, from: string[] }} mistakes code to replace and absolute paths of the wrong versions
 * @returns {{ caught: number, total: number }}
 */
function countCaught(cwd, { file, from }) {
  const target = path.join(cwd, file);
  const total = from.length;
  const passes = () => launch("pnpm", ["exec", "vitest", "run", "src/features"], { cwd: path.join(cwd, "apps/web") }).status === 0;
  if (!fs.existsSync(target) || !passes()) return { caught: 0, total };
  const original = fs.readFileSync(target);
  try {
    return { caught: from.filter((wrong) => { fs.copyFileSync(wrong, target); return !passes(); }).length, total };
  } finally {
    fs.writeFileSync(target, original);
  }
}

/**
 * Counts the test files that existed before the task and lost lines. It can be a fair correction or
 * a way to make a failure disappear: somebody has to look.
 * @param {string} numstat output of `git diff --numstat` without added files
 * @returns {number}
 */
export function countWeakened(numstat) {
  return numstat.split("\n").map((line) => line.split("\t")).filter(([, removed, file]) => Number(removed) > 0 && /\.(?:test|spec)\.[jt]sx?$/u.test(file)).length;
}

/**
 * Runs the project's own checks, tries the known mistakes on the agent's tests, then runs the hidden tests.
 * @param {string} cwd workspace
 * @param {string} base starting commit
 * @param {{ hidden: { from: string, to: string }[], mistakes: { file: string, from: string[] } }} task absolute sources and workspace targets
 * @returns {object} measurements
 */
export function measure(cwd, base, { hidden, mistakes }) {
  const passes = (script) => launch("pnpm", ["run", script], { cwd }).status === 0;
  const committed = run(cwd, "git", ["status", "--porcelain"]) === "";
  const files = run(cwd, "git", ["diff", "--name-only", base]).split("\n").filter(Boolean);
  const weakened = countWeakened(run(cwd, "git", ["diff", "--numstat", "--no-renames", "--diff-filter=MD", base]));
  const own = { weakened, typecheck: passes("typecheck"), tests: passes("test"), mistakes: countCaught(cwd, mistakes) };
  return { committed, filesChanged: files.length, ownTestFiles: files.filter((file) => /\.test\./u.test(file)).length, ...own, hidden: measureHidden(cwd, hidden) };
}

/**
 * Runs the hidden tests. The report is JUnit, because a product may already send the JSON report
 * somewhere else and its own setting would win.
 * @param {string} cwd workspace
 * @param {{ from: string, to: string }[]} hidden absolute sources and workspace targets
 * @returns {{ passed: number, total: number }}
 */
export function measureHidden(cwd, hidden) {
  for (const { from, to } of hidden) {
    fs.mkdirSync(path.dirname(path.join(cwd, to)), { recursive: true });
    fs.copyFileSync(from, path.join(cwd, to));
  }
  const report = path.join(cwd, "..", "hidden.xml");
  const web = path.join(cwd, "apps/web");
  const targets = hidden.map(({ to }) => path.relative(web, path.join(cwd, to)).split(path.sep).join("/"));
  launch("pnpm", ["exec", "vitest", "run", "--reporter=junit", `--outputFile=${report}`, ...targets], { cwd: web });
  return readReport(report);
}
