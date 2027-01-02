/**
 * Moves Keel-starter to a published release: prepares and checks the change in a temporary clone,
 * then opens a draft pull request on request.
 */
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { KEEL_REPO, must, tagCommit } from "./run.mjs";
import { applyChanges } from "./versions.mjs";

export const STARTER_REPO = "simocontini/Keel-starter";
const PACKAGE = "@keel/ai-framework";
const APPROVALS = ".framework/approved-dependencies.json";
const CHECKS = [["run", "typecheck"], ["run", "lint"], ["run", "test"], ["exec", "keel-check", "all", "--base", "origin/main"]];

/** @typedef {{ version: string, date: string, tools: Record<string, string> }} Target */

const toJson = (value) => `${JSON.stringify(value, null, 2)}\n`;

/**
 * Updates the approvals of the dependencies whose range changes.
 * @param {Record<string, any>[]} approvals current entries
 * @param {{ specs: [string, string][], version: string, date: string }} change new ranges
 * @returns {Record<string, any>[]}
 */
function updateApprovals(approvals, { specs, version, date }) {
  const owner = approvals.find(({ name }) => name === PACKAGE)?.approvedBy;
  const entries = specs.map(([name, spec]) => ({
    name,
    section: "devDependencies",
    spec,
    reason: name === PACKAGE ? `Use the official Keel v${version} tag for the framework and the Claude marketplace. See ADR 0001.` : `Range that Keel v${version} installs and tests with.`,
    approvedBy: owner,
    date,
  }));
  const isReplaced = ({ name }) => specs.some(([item]) => item === name);
  return [...entries, ...approvals.filter((entry) => !isReplaced(entry))];
}

/**
 * Plans the files of the starter that `keel sync` does not write.
 * @param {string} root starter root
 * @param {Target} target release, date and tool ranges
 * @returns {import("./versions.mjs").Change[]}
 */
export function starterChanges(root, { version, date, tools }) {
  const read = (file) => fs.readFileSync(path.join(root, file), "utf8");
  const manifest = JSON.parse(read("package.json"));
  const before = manifest.devDependencies;
  const current = /#v(\d+\.\d+\.\d+)$/u.exec(before[PACKAGE])?.[1];
  if (!current) throw new Error(`The starter does not pin a Keel release: ${before[PACKAGE]}`);
  const wanted = { ...tools, [PACKAGE]: `git+https://github.com/${KEEL_REPO}.git#v${version}` };
  const specs = Object.keys(before).filter((name) => wanted[name] && wanted[name] !== before[name]).map((name) => [name, wanted[name]]);
  const approvals = JSON.parse(read(APPROVALS));
  const release = new RegExp(`(?<![\\d.])${current.replaceAll(".", "\\.")}(?![\\d.]*\\d)`, "gu");
  const entry = `- Framework on [Keel v${version}](https://github.com/${KEEL_REPO}/blob/v${version}/docs/releases/v${version}.en.md).`;
  return [
    { file: "package.json", content: toJson({ ...manifest, devDependencies: { ...before, ...Object.fromEntries(specs) } }) },
    { file: APPROVALS, content: toJson({ ...approvals, dependencies: updateApprovals(approvals.dependencies, { specs, version, date }) }) },
    ...["README.md", "AGENTS.md"].map((file) => ({ file, content: read(file).replace(release, version) })),
    { file: "CHANGELOG.md", content: read("CHANGELOG.md").replace("### Changed\n", `### Changed\n${entry}\n`) },
  ];
}

/**
 * Writes the description of the pull request.
 * @param {string} version release version
 * @param {string} steps what `keel sync` leaves to do by hand
 * @returns {string}
 */
function pullRequestBody(version, steps) {
  return `## What and why
Moves the starter to [Keel v${version}](https://github.com/${KEEL_REPO}/releases/tag/v${version}), so new products install that release.

## Please check
- The approval entries in \`${APPROVALS}\`: merging this pull request confirms them.
- The steps printed by \`keel sync\`, which the script does not follow: migrations and files with a newer template.
${steps ? `
\`\`\`
${steps}
\`\`\`
` : ""}
## Evidence
Prepared with \`.github/scripts/release.mjs starter\`. Install, typecheck, lint, test and \`keel-check all\` passed in a clean clone.

After the merge run \`node .github/scripts/release.mjs verify\` in the Keel repository.
`;
}

/**
 * Applies the update in the clone and runs the starter's checks.
 * @param {import("./run.mjs").Runner} run command runner
 * @param {string} cwd clone
 * @param {Target} target release, date and tool ranges
 * @returns {string} what `keel sync` leaves to do by hand
 */
function prepareClone(run, cwd, target) {
  applyChanges(cwd, starterChanges(cwd, target));
  must(run, "pnpm", ["install", "--no-frozen-lockfile"], { cwd });
  const steps = must(run, "pnpm", ["exec", "keel", "sync"], { cwd }).split(/^(?=From \d)/mu)[1] ?? "";
  must(run, "git", ["add", "--all"], { cwd });
  must(run, "git", ["commit", "--quiet", "-m", `chore(deps): pin Keel and the Claude marketplace to v${target.version}`], { cwd });
  // The gate that requires a bootstrapped product does not apply to the template itself (DOC-12).
  for (const args of CHECKS) must(run, "pnpm", args, { cwd, env: { FRAMEWORK_TEMPLATE_REPOSITORY: "true" } });
  return steps;
}

/**
 * Finds the open pull request of a branch, or creates it as a draft.
 * @param {import("./run.mjs").Runner} run command runner
 * @param {string} branch pushed branch
 * @param {string} version release version
 * @param {string} [steps] what `keel sync` leaves to do by hand
 * @returns {string} pull request URL
 */
function ensurePullRequest(run, branch, version, steps = "") {
  const owner = STARTER_REPO.split("/")[0];
  const existing = must(run, "gh", ["api", `repos/${STARTER_REPO}/pulls?state=open&head=${owner}:${branch}`, "--jq", ".[0].html_url // empty"]);
  if (existing) return existing;
  const fields = [["-f", `title=chore(deps): pin Keel and the Claude marketplace to v${version}`], ["-f", `head=${branch}`], ["-f", "base=main"], ["-F", "draft=true"], ["-f", `body=${pullRequestBody(version, steps)}`]];
  return must(run, "gh", ["api", `repos/${STARTER_REPO}/pulls`, "-X", "POST", "--jq", ".html_url", ...fields.flat()]);
}

/**
 * Prepares the starter for a release and, on request, opens the draft pull request.
 * @param {Target & { run: import("./run.mjs").Runner, yes: boolean, repository?: string }} options release, runner, confirmation and starter address
 * @returns {{ message: string, url?: string }}
 */
export function updateStarter({ run, yes, repository = `https://github.com/${STARTER_REPO}.git`, ...target }) {
  const { version } = target;
  if (!tagCommit(run, version)) throw new Error(`The tag v${version} does not exist: run 'publish' first.`);
  const branch = `chore/keel-v${version}`;
  const isPushed = must(run, "git", ["ls-remote", "--heads", repository, branch]) !== "";
  if (isPushed && !yes) return { message: `The branch ${branch} is already on ${STARTER_REPO}. Repeat with --yes to open its pull request if it is missing.` };
  if (isPushed) return describePullRequest(ensurePullRequest(run, branch, version));
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "keel-starter-"));
  try {
    must(run, "git", ["clone", "--quiet", repository, dir]);
    must(run, "git", ["switch", "--quiet", "--create", branch], { cwd: dir });
    const steps = prepareClone(run, dir, target);
    const summary = must(run, "git", ["diff", "--stat", "origin/main", "HEAD"], { cwd: dir });
    if (!yes) return { message: `${summary}\n\n${steps}\nThe starter passes its checks on v${version}. Repeat with --yes to push ${branch} and open a draft pull request.` };
    must(run, "git", ["push", "--quiet", "origin", branch], { cwd: dir });
    return describePullRequest(ensurePullRequest(run, branch, version, steps));
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
}

/**
 * Reports an open pull request.
 * @param {string} url pull request URL
 * @returns {{ message: string, url: string }}
 */
function describePullRequest(url) {
  return { message: `Review and merge ${url}, then run 'verify'.`, url };
}
