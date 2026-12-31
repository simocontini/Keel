/**
 * Prepares one disposable copy of the same product for each setup and measures the result.
 */
import { spawnSync } from "node:child_process";
import fs from "node:fs";
import path from "node:path";
import { keelPlugins } from "./agent.mjs";

const REPLIT_SKILLS = { url: "https://github.com/replit/agent-skills", commit: "669f943ba52f303be5f3ceda5470ca9da12b444b" };
/** Everything Keel adds to a product; the other setups keep only the application. */
const KEEL_PATHS = [".agents", ".claude", ".cursor", ".framework", ".github", "AGENTS.md", "CLAUDE.md", "replit.md", "eslint.config.mjs", "docs/adr", "docs/features", "docs/glossary.md"];
const KEEL_SCRIPTS = ["check", "codegen", "lint"];
const KEEL_PACKAGES = ["@keel/ai-framework", "eslint"];
export const SETUPS = ["none", "replit", "keel"];

/**
 * Runs a command and stops on failure.
 * @param {string} cwd folder
 * @param {string} command executable
 * @param {string[]} args arguments
 * @returns {string} standard output
 */
export function run(cwd, command, args) {
  const result = spawnSync(command, args, { cwd, encoding: "utf8", maxBuffer: 64 * 1024 * 1024 });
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
 * Installs the Replit Agent Skills where Claude Code finds project skills.
 * @param {string} cwd workspace
 */
function addReplitSkills(cwd) {
  const clone = path.join(cwd, "..", "replit-skills");
  run(path.dirname(cwd), "git", ["clone", "--quiet", REPLIT_SKILLS.url, clone]);
  run(clone, "git", ["checkout", "--quiet", REPLIT_SKILLS.commit]);
  fs.cpSync(path.join(clone, "skills"), path.join(cwd, ".claude/skills"), { recursive: true });
}

/**
 * Creates the product and commits the starting point on main.
 * @param {string} root empty folder
 * @param {{ setup: string, keel: string }} options setup under test and Keel release tag
 * @returns {{ cwd: string, base: string, plugins: string[] }}
 */
export function createWorkspace(root, { setup, keel }) {
  const cwd = path.join(root, "product");
  run(root, "git", ["clone", "--quiet", "https://github.com/simocontini/Keel-starter", cwd]);
  fs.rmSync(path.join(cwd, ".git"), { recursive: true });
  const pinned = JSON.parse(fs.readFileSync(path.join(cwd, "package.json"), "utf8")).devDependencies["@keel/ai-framework"];
  if (!pinned.endsWith(`#${keel}`)) throw new Error(`The starter uses ${pinned}. Pass --keel with that tag, or update the starter first.`);
  run(cwd, "git", ["init", "--quiet", "--initial-branch=main"]);
  run(cwd, "git", ["config", "user.name", "Benchmark"]);
  run(cwd, "git", ["config", "user.email", "benchmark@example.invalid"]);
  run(cwd, "pnpm", ["install", "--frozen-lockfile"]);
  run(cwd, "pnpm", ["exec", "keel", "bootstrap", "--name", "Demo shop", "--summary", "A small shop.", "--owner", "demo"]);
  if (setup !== "keel") stripKeel(cwd);
  if (setup === "replit") addReplitSkills(cwd);
  run(cwd, "pnpm", ["install", "--no-frozen-lockfile"]);
  run(cwd, "git", ["add", "--all"]);
  run(cwd, "git", ["commit", "--quiet", "--message", "chore: starting point"]);
  return { cwd, base: run(cwd, "git", ["rev-parse", "HEAD"]), plugins: setup === "keel" ? keelPlugins(cwd) : [] };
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
 * Counts passed and failed tests in a Vitest JSON report.
 * @param {string} file report path
 * @returns {{ passed: number, total: number }}
 */
export function readReport(file) {
  if (!fs.existsSync(file)) return { passed: 0, total: 0 };
  const report = JSON.parse(fs.readFileSync(file, "utf8"));
  return { passed: report.numPassedTests, total: report.numTotalTests };
}

/**
 * Runs the project's own checks, then the hidden tests the agent never saw.
 * @param {string} cwd workspace
 * @param {string} base starting commit
 * @param {{ from: string, to: string }[]} hidden absolute source and workspace target of each hidden test
 * @returns {object} measurements
 */
export function measure(cwd, base, hidden) {
  const passes = (script) => spawnSync("pnpm", ["run", script], { cwd }).status === 0;
  const committed = run(cwd, "git", ["status", "--porcelain"]) === "";
  const files = run(cwd, "git", ["diff", "--name-only", base]).split("\n").filter(Boolean);
  const own = { typecheck: passes("typecheck"), tests: passes("test") };
  for (const { from, to } of hidden) {
    fs.mkdirSync(path.dirname(path.join(cwd, to)), { recursive: true });
    fs.copyFileSync(from, path.join(cwd, to));
  }
  const report = path.join(cwd, "..", "hidden.json");
  const web = path.join(cwd, "apps/web");
  const targets = hidden.map(({ to }) => path.relative(web, path.join(cwd, to)));
  spawnSync("pnpm", ["exec", "vitest", "run", "--reporter=json", `--outputFile=${report}`, ...targets], { cwd: web });
  return { committed, filesChanged: files.length, ownTestFiles: files.filter((file) => /\.test\./u.test(file)).length, ...own, hidden: readReport(report) };
}
