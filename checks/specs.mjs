/**
 * Check `specs` (standards DOC-3 and TST-2): feature code ships after its spec. A change under
 * `features/<name>/` needs `docs/features/<name>.md` with testable acceptance criteria, and a spec
 * added on the branch, or one that had no acceptance criteria at the base, must be committed no later
 * than the first commit that touches the feature.
 */
import fs from "node:fs";
import path from "node:path";
import { changedFiles, commitMessages, git, showFile } from "./lib/git.mjs";
import { classifyChange } from "./lib/change-class.mjs";
import { applyExceptions, oldFormWarning } from "./lib/exceptions.mjs";
import { matchesAny } from "./lib/glob.mjs";
import { checkPlans, touchesPlan } from "./lib/plan-history.mjs";
import { createResult } from "./result.mjs";

const WAIVER = /^Spec-Impact:\s*none\s*[-–—:]\s*(\S.{9,})$/im;
const CRITERIA_HEADING = /^#{2,3}\s+(?:acceptance criteria|criteri di accettazione)\s*$/im;
const LIST_ITEM = /^\s*(?:[-*]|\d+\.)\s+\S/;

/**
 * Lists the features touched by changed source files.
 * @param {string[]} files changed paths
 * @param {{ featureGlobs: string[], ignoreGlobs: string[] }} specsConfig
 * @returns {Map<string, string[]>} feature name to its changed files
 */
export function touchedFeatures(files, specsConfig) {
  const features = new Map();
  for (const file of files) {
    if (!matchesAny(file, specsConfig.featureGlobs) || matchesAny(file, specsConfig.ignoreGlobs)) continue;
    const name = /(?:^|\/)features\/([^/]+)\//.exec(file)?.[1];
    if (name === undefined) continue;
    features.set(name, [...(features.get(name) ?? []), file]);
  }
  return features;
}

/**
 * Counts the acceptance criteria of a spec: list items under its "Acceptance criteria" heading.
 * @param {string} markdown spec text
 * @returns {number}
 */
export function countAcceptanceCriteria(markdown) {
  const heading = CRITERIA_HEADING.exec(markdown);
  if (heading === null) return 0;
  const section = markdown.slice(heading.index + heading[0].length).split(/^#{1,3}\s/m)[0];
  return section.split("\n").filter((line) => LIST_ITEM.test(line)).length;
}

/**
 * Returns the waiver reason found in commit messages, if any.
 * @param {string} messages concatenated commit messages
 * @returns {string | null}
 */
export function findSpecWaiver(messages) {
  return WAIVER.exec(messages)?.[1].trim() ?? null;
}

/**
 * Lists commits of base..HEAD, oldest first, with the files each one touches.
 * @param {string} base base ref
 * @param {string} cwd repository root
 * @returns {string[][]} files per commit
 */
function commitFiles(base, cwd) {
  const output = git(["log", "--reverse", "--format=format:---keel---", "--name-only", `${base}..HEAD`], cwd);
  return output.split("---keel---").slice(1).map((block) => block.split("\n").filter(Boolean));
}

/**
 * Finds a spec committed after the first commit that changed its feature.
 * @param {string[][]} commits files per commit, oldest first
 * @param {string} specFile spec path
 * @param {string[]} featureFiles changed feature files
 * @returns {boolean}
 */
export function isSpecLate(commits, specFile, featureFiles) {
  const firstCode = commits.findIndex((files) => files.some((file) => featureFiles.includes(file)));
  const firstSpec = commits.findIndex((files) => files.includes(specFile));
  return firstSpec > firstCode && firstCode !== -1;
}

/**
 * Tells whether the spec already had acceptance criteria at the merge base of `base` and HEAD, so it
 * came before any branch code. The target branch's tip is not used: a spec added there later does not count.
 * @param {string} base base ref
 * @param {string} specFile spec path
 * @param {string} cwd repository root
 * @returns {boolean}
 */
function isValidAtBase(base, specFile, cwd) {
  const original = showFile(git(["merge-base", base, "HEAD"], cwd), specFile, cwd);
  return original !== null && countAcceptanceCriteria(original) > 0;
}

/**
 * Validates one feature: its spec exists, has acceptance criteria and was not written after the code.
 * A spec that was already valid at the base may be edited later in the branch.
 * @param {{ cwd: string, base: string, name: string, files: string[], specsDir: string, commits: string[][], changed: string[] }} context
 * @returns {string | null} error message
 */
function checkFeature({ cwd, base, name, files, specsDir, commits, changed }) {
  const specFile = `${specsDir}/${name}.md`;
  const absolute = path.join(cwd, specFile);
  if (!fs.existsSync(absolute)) return `Feature "${name}" changed (${files[0]}) without ${specFile}. Write the spec with acceptance criteria first (DOC-3).`;
  if (countAcceptanceCriteria(fs.readFileSync(absolute, "utf8")) === 0) return `${specFile} has no list item under an "Acceptance criteria" heading (TST-2).`;
  if (changed.includes(specFile) && isSpecLate(commits, specFile, files) && !isValidAtBase(base, specFile, cwd)) return `${specFile} was committed after the first change to feature "${name}". Commit the spec before or with the code (DOC-3).`;
  return null;
}

/**
 * Finds the changed feature files that a DOC-3 exception covers.
 * @param {{ cwd: string, base: string, config: typeof import("./lib/config.mjs").DEFAULT_CONFIG }} context
 * @returns {{ files: Set<string>, warnings: string[] }}
 */
function exceptedFiles({ cwd, base, config }) {
  const files = [...touchedFeatures(changedFiles(base, cwd), config.specs).values()].flat();
  const { files: remaining, warnings } = applyExceptions(cwd, "DOC-3", files);
  return { files: new Set(files.filter((file) => !remaining.includes(file))), warnings };
}

/**
 * Runs the specs check.
 * @param {{ cwd: string, base: string, config: typeof import("./lib/config.mjs").DEFAULT_CONFIG }} context
 * @returns {import("./result.mjs").CheckResult}
 */
export function checkSpecs({ cwd, base, config }) {
  const result = createResult("specs");
  const specsDir = config.specs.dir;
  const excepted = exceptedFiles({ cwd, base, config });
  result.warnings.push(...excepted.warnings);
  const applies = (file) => !excepted.files.has(file);
  const changed = changedFiles(base, cwd).filter(applies);
  const specifications = changed.filter((file) => file.startsWith(`${specsDir}/`) && file.endsWith(".md") && !path.posix.basename(file).startsWith("_"));
  const specErrors = specifications
    .filter((file) => fs.existsSync(path.join(cwd, file)) && countAcceptanceCriteria(fs.readFileSync(path.join(cwd, file), "utf8")) === 0)
    .map((file) => `${file} has no list item under an "Acceptance criteria" heading (TST-2).`);
  const features = touchedFeatures(changed, config.specs);
  if (features.size > 0) {
    const { kind, summary } = classifyChange({ cwd, base, config });
    result.notes.push(`${kind === "full" ? "Full" : "Short"} path: ${summary}.`);
    // Touching an agreed plan means a new agreement, whatever the size.
    if (kind !== "full" && !touchesPlan({ cwd, base, specsDir })) {
      result.errors.push(...specErrors);
      return result;
    }
  }
  const paths = git(["diff", "--no-renames", "--name-only", "-z", `${base}...HEAD`], cwd, false).split("\0").filter(Boolean).filter(applies);
  const scope = touchedFeatures(paths, config.specs);
  const plans = checkPlans({ cwd, base, specsDir, measured: config.tests.requireResults }, paths, scope);
  specErrors.push(...plans.errors);
  result.warnings.push(...plans.warnings);
  result.notes.push(...plans.notes);
  const commits = features.size > 0 ? commitFiles(base, cwd) : [];
  const featureErrors = [...features].map(([name, files]) => checkFeature({ cwd, base, name, files, specsDir, commits, changed })).filter((error) => error !== null);
  const waiver = featureErrors.length > 0 ? findSpecWaiver(commitMessages(base, cwd)) : null;
  const errors = new Set(specErrors);
  if (waiver !== null) result.warnings.push(oldFormWarning("Spec-Impact", "DOC-3", waiver));
  else featureErrors.forEach((error) => errors.add(error));
  result.errors.push(...errors);
  if (result.errors.length === 0) result.notes.push(features.size === 0 ? "No feature code changed." : `${features.size} feature(s) checked against ${specsDir}/: ${[...features.keys()].join(", ")}.`);
  return result;
}
