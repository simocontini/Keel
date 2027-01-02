/**
 * `keel bootstrap`: the deterministic part of starting a product from the Keel starter.
 * The `bootstrap-mvp` skill asks the questions; this module installs the framework with the
 * blueprints that match the answers and records the choices in `.framework/project.json` (DOC-12).
 */
import fs from "node:fs";
import path from "node:path";
import { CONFIG_FILE } from "../checks/lib/config.mjs";
import { REVIEW_MODES } from "../checks/lib/workflow.mjs";
import { approveBlueprintDependencies } from "./approvals.mjs";
import { applyBrand, applyLanguage, applyProductName } from "./brand.mjs";
import { readText } from "./files.mjs";
import { BLUEPRINTS, FRAMEWORK_ROOT, FRAMEWORK_VERSION, install, readLock } from "./index.mjs";
import { applyOwner } from "./owners.mjs";
import { STARTER_NAME, STARTER_README } from "./diagnosis.mjs";
import { buildProjectSettings, PROJECT_FILE, readProjectSettings, validateProjectSettings, writeProjectSettings } from "./project.mjs";

/**
 * Placeholder `test` script of the starter template, which has no code to test before the
 * bootstrap. The bootstrap removes it so that the web blueprint installs the real script.
 */
export const STARTER_TEST_SCRIPT = "node -e \"console.log('No tests before bootstrap: run the bootstrap-mvp skill.')\"";

/** Blueprints applied for each design system choice. Entries missing from this framework version are skipped. */
export const DESIGN_BLUEPRINTS = {
  "keel-admin-ui": ["web-vite-shadcn", "keel-admin-ui"],
  custom: ["web-vite-shadcn"],
};

/**
 * Lists the blueprints a design system choice needs and this framework version provides.
 * @param {string} system design system identifier
 * @param {string[]} [available] blueprint names shipped with the framework
 * @returns {string[]}
 */
export function blueprintsForDesign(system, available = BLUEPRINTS) {
  return (DESIGN_BLUEPRINTS[system] ?? []).filter((name) => available.includes(name));
}

/**
 * Reports whether the project already completed the bootstrap.
 * @param {unknown} settings parsed project settings or null
 * @returns {boolean}
 */
export function isBootstrapped(settings) {
  return typeof settings?.bootstrap?.completedAt === "string";
}

/**
 * Converts a product name to a package name.
 * @param {string} name product name
 * @returns {string}
 */
export function toPackageName(name) {
  return name.toLowerCase().replace(/[^a-z0-9._-]+/g, "-").replace(/^[._-]+|[._-]+$/g, "").slice(0, 120) || "app";
}

/**
 * Drops the starter's placeholder test script; any other test script is kept.
 * @param {{ scripts?: Record<string, string> }} manifest parsed package.json
 * @returns {object}
 */
function withoutPlaceholderTest(manifest) {
  if (manifest.scripts?.test !== STARTER_TEST_SCRIPT) return manifest;
  const { test: _placeholder, ...scripts } = manifest.scripts;
  return { ...manifest, scripts };
}

/**
 * Starts the product's own changelog: the starter's entries describe the template, not the product.
 * @param {string} productName product name from the answers
 * @returns {string} CHANGELOG.md text
 */
export function productChangelog(productName) {
  return [
    "# Changelog",
    "",
    "All notable changes to this project. Format: Keep a Changelog; versioning: SemVer.",
    "",
    "## [Unreleased]",
    "",
    "### Added",
    `- ${productName} created from the Keel starter (framework v${FRAMEWORK_VERSION}).`,
    "",
  ].join("\n");
}

/**
 * Writes the first README of a product in place of the starter's.
 * @param {{ name: string, summary: string }} product product section of the settings
 * @returns {string} README.md text
 */
export function productReadme({ name, summary }) {
  const commands = ["pnpm install", "pnpm run test", "pnpm run build", "pnpm exec keel status"];
  return [`# ${name}`, "", summary, "", "## Start", "```sh", ...commands, "```", "", "Rules for people and agents: [AGENTS.md](AGENTS.md).", ""].join("\n");
}

/**
 * Renames a project still named after the starter: package name, AGENTS.md title and, on the
 * first bootstrap only, a fresh CHANGELOG.md and README.md. Also drops the starter's placeholder test script.
 * @param {string} projectRoot project root
 * @param {{ name: string, summary: string }} product product section of the settings
 * @param {{ dryRun: boolean, firstRun: boolean }} options report without writing; no earlier bootstrap
 * @returns {{ path: string, action: string }[]}
 */
function renameStarter(projectRoot, product, { dryRun, firstRun }) {
  const manifestFile = path.join(projectRoot, "package.json");
  const manifest = JSON.parse(readText(manifestFile) ?? "{}");
  if (manifest.name !== STARTER_NAME) return [];
  const log = [{ path: "package.json", action: "updated" }];
  if (firstRun) log.push({ path: "CHANGELOG.md", action: "updated" });
  const agentsFile = path.join(projectRoot, "AGENTS.md");
  const agents = readText(agentsFile);
  const hasStarterReadme = firstRun && readText(path.join(projectRoot, "README.md"))?.replaceAll("\r\n", "\n").startsWith(STARTER_README);
  if (hasStarterReadme) log.push({ path: "README.md", action: "updated" });
  const title = `# AGENTS.md — ${STARTER_NAME}\n`;
  if (agents?.startsWith(title)) log.push({ path: "AGENTS.md", action: "updated" });
  if (dryRun) return log;
  fs.writeFileSync(manifestFile, `${JSON.stringify({ ...withoutPlaceholderTest(manifest), name: toPackageName(product.name) }, null, 2)}\n`);
  if (agents?.startsWith(title)) fs.writeFileSync(agentsFile, `# AGENTS.md — ${product.name}\n${agents.slice(title.length)}`);
  if (firstRun) fs.writeFileSync(path.join(projectRoot, "CHANGELOG.md"), productChangelog(product.name));
  if (hasStarterReadme) fs.writeFileSync(path.join(projectRoot, "README.md"), productReadme(product));
  return log;
}

/**
 * Installs or extends the framework installation with the selected blueprints.
 * @param {string} projectRoot project root
 * @param {string[]} blueprints blueprints required by the answers
 * @param {{ tools?: string[], dryRun: boolean }} options install options
 * @returns {{ path: string, action: string }[]}
 */
function installForBootstrap(projectRoot, blueprints, { tools, dryRun }) {
  const lock = readLock(projectRoot);
  if (lock === null) return install(projectRoot, { tools, blueprints, dryRun });
  const installed = lock.blueprints ?? [];
  const applyBlueprints = blueprints.filter((name) => !installed.includes(name));
  return install(projectRoot, { ...lock, blueprints: [...installed, ...applyBlueprints], applyBlueprints, dryRun });
}

/**
 * Reads the settings a forced bootstrap replaces, or null when the file is missing or malformed.
 * @param {string} projectRoot project root
 * @returns {any} parsed settings or null
 */
function readPreviousSettings(projectRoot) {
  try {
    return readProjectSettings(projectRoot);
  } catch {
    return null;
  }
}

/**
 * Records who decides on pull requests. Without an answer the default applies.
 * @param {string} projectRoot project root
 * @param {string | undefined} review `solo` or `team`
 * @param {boolean} dryRun report without writing
 * @returns {{ path: string, action: string }[]}
 */
function applyReview(projectRoot, review, dryRun) {
  if (review === undefined) return [];
  const file = path.join(projectRoot, CONFIG_FILE);
  const config = JSON.parse(readText(file) ?? "{}");
  if (!dryRun) fs.writeFileSync(file, `${JSON.stringify({ ...config, workflow: { ...config.workflow, review } }, null, 2)}\n`);
  return [{ path: CONFIG_FILE, action: "updated" }];
}

/**
 * Runs the bootstrap: validates the answers, installs the framework and writes the project file.
 * @param {string} projectRoot project root
 * @param {Parameters<typeof buildProjectSettings>[0] & { force?: boolean, review?: string }} answers user answers
 * @param {{ tools?: string[], dryRun?: boolean, now?: Date }} [options] install options and clock
 * @returns {{ settings: object, log: { path: string, action: string }[] }}
 */
export function bootstrapProject(projectRoot, answers, { tools, dryRun = false, now = new Date() } = {}) {
  const previous = answers.force ? readPreviousSettings(projectRoot) : readProjectSettings(projectRoot);
  const firstRun = answers.force ? !fs.existsSync(path.join(projectRoot, PROJECT_FILE)) : !isBootstrapped(previous);
  if (!answers.force && !firstRun) {
    throw new Error(`${PROJECT_FILE} already records a completed bootstrap. Change it through a reviewed PR, or pass --force to replace it.`);
  }
  if (answers.review !== undefined && !REVIEW_MODES.includes(answers.review)) throw new Error("--review takes solo or team.");
  const settings = buildProjectSettings({ ...answers, owner: answers.owner ?? previous?.owner }, { version: FRAMEWORK_VERSION, now });
  const errors = validateProjectSettings(settings);
  if (errors.length > 0) throw new Error(`Invalid bootstrap answers:\n- ${errors.join("\n- ")}`);
  const renamed = renameStarter(projectRoot, settings.product, { dryRun, firstRun });
  const blueprints = blueprintsForDesign(settings.design.system);
  const log = installForBootstrap(projectRoot, blueprints, { tools, dryRun });
  const owners = applyOwner(projectRoot, { owner: settings.owner, previousOwner: previous?.owner, dryRun });
  const review = applyReview(projectRoot, answers.review, dryRun);
  const date = now.toISOString().slice(0, 10);
  const approvals = approveBlueprintDependencies(projectRoot, { frameworkRoot: FRAMEWORK_ROOT, blueprints, version: FRAMEWORK_VERSION, date, dryRun });
  const brand = [
    ...applyBrand(projectRoot, settings.design.accent, { dryRun, rerun: !firstRun, previousAccent: previous?.design?.accent }),
    ...applyLanguage(projectRoot, settings.design.locale, dryRun),
    ...applyProductName(projectRoot, settings.product.name, dryRun),
  ];
  if (!dryRun) writeProjectSettings(projectRoot, settings);
  return { settings, log: [...renamed, ...log, ...owners, ...review, ...approvals, ...brand, { path: PROJECT_FILE, action: answers.force ? "updated" : "created" }] };
}
