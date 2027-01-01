/**
 * Installs a release the way a user does: with the command of the README and with `keel new`.
 */
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { must } from "./run.mjs";

const INSTALL_COMMAND = /^pnpm add -D ("[^"]*Keel\.git#v[^"]+"(?: "[^"]+")*)$/mu;
const PACKAGE = "@keel/ai-framework";

const readJson = (...parts) => JSON.parse(fs.readFileSync(path.join(...parts), "utf8"));

/**
 * Runs a check in a disposable folder.
 * @param {(dir: string) => string[]} check receives the folder and returns problems
 * @returns {string[]} problems, including an unexpected failure
 */
function inTemporaryFolder(check) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "keel-verify-"));
  try {
    return check(dir);
  } catch (error) {
    return [error.message];
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
}

/**
 * Tests the public install of a release.
 * @param {{ root: string, version: string, run: import("./run.mjs").Runner }} options repository root, release and runner
 * @returns {string[]} problems
 */
export function verifyPublicInstall({ root, version, run }) {
  const packages = INSTALL_COMMAND.exec(fs.readFileSync(path.join(root, "README.md"), "utf8"))?.[1].split(" ").map((item) => item.slice(1, -1));
  if (!packages) return ["README.md has no install command."];
  const existingProject = inTemporaryFolder((cwd) => {
    fs.writeFileSync(path.join(cwd, "package.json"), '{ "name": "release-check", "private": true, "type": "module" }\n');
    must(run, "git", ["init", "--quiet", "-b", "main"], { cwd });
    must(run, "pnpm", ["add", "-D", ...packages], { cwd });
    must(run, "pnpm", ["exec", "keel", "init"], { cwd });
    const installed = readJson(cwd, "node_modules", PACKAGE, "package.json").version;
    return installed === version ? [] : [`The command in README.md installs ${installed}, expected ${version}.`];
  });
  const newProduct = inTemporaryFolder((cwd) => {
    must(run, "npx", ["--yes", "--package", "github:simocontini/Keel", "keel", "new"], { cwd });
    const spec = readJson(cwd, "package.json").devDependencies[PACKAGE];
    const marketplace = readJson(cwd, ".claude/settings.json").extraKnownMarketplaces.keel.source.ref;
    const wrong = [...new Set([spec.split("#")[1], marketplace])].filter((ref) => ref !== `v${version}`);
    if (wrong.length > 0) return [`The starter still uses ${wrong.join(" and ")}: merge its pull request for v${version}.`];
    // `keel new` only warns when its install fails.
    for (const args of [["install", "--frozen-lockfile"], ["run", "typecheck"], ["run", "lint"], ["run", "test"]]) must(run, "pnpm", args, { cwd });
    return [];
  });
  return [...existingProject, ...newProduct];
}
