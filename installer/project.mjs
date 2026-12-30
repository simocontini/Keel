/**
 * Machine-readable project choices recorded by `keel bootstrap` in `.framework/project.json` (DOC-12).
 * Agents read this file before product or UI work; checks validate it.
 */
import fs from "node:fs";
import path from "node:path";
import { readText } from "./files.mjs";
import { toHandle } from "./owners.mjs";

export const PROJECT_FILE = ".framework/project.json";
export const PROJECT_SCHEMA_VERSION = 1;
export const DEFAULT_DESIGN_SYSTEM = "keel-admin-ui";
export const DESIGN_SYSTEMS = [DEFAULT_DESIGN_SYSTEM, "custom"];
export const LOCALES = ["it-tu", "it-lei", "en"];
export const DEFAULT_ACCENT = "#2557D6";

/** A GitHub user or an organization team, as CODEOWNERS spells it. */
const OWNER_HANDLE = /^@[a-z0-9](?:[a-z0-9-]{0,38})(?:\/[a-z0-9][a-z0-9._-]*)?$/i;
const HEX_COLOR = /^#[0-9a-fA-F]{6}$/;
const RELATIVE_PATH = /^(?!\/)(?!.*(?:^|\/)\.\.(?:\/|$))[^\0]+$/;

/**
 * Reports whether a value is a non-empty string.
 * @param {unknown} value candidate
 * @returns {boolean}
 */
function isFilledString(value) {
  return typeof value === "string" && value.trim().length > 0;
}

/**
 * Validates the product section.
 * @param {unknown} product candidate product section
 * @returns {string[]} errors
 */
function validateProduct(product) {
  if (product === null || typeof product !== "object") return ["product must be an object with name and summary."];
  const errors = [];
  if (!isFilledString(product.name)) errors.push("product.name must be a non-empty string.");
  if (!isFilledString(product.summary)) errors.push("product.summary must describe the product in one sentence.");
  return errors;
}

/**
 * Validates the optional relative path fields of the design section.
 * @param {Record<string, unknown>} design candidate design section
 * @returns {string[]} errors
 */
function validateDesignPaths(design) {
  const errors = [];
  for (const key of ["logo", "source"]) {
    const value = design[key];
    if (value !== null && value !== undefined && !(typeof value === "string" && RELATIVE_PATH.test(value))) {
      errors.push(`design.${key} must be null or a path inside the project.`);
    }
  }
  if (design.system === "custom" && !isFilledString(design.source)) errors.push("design.source must point to the custom design system files.");
  return errors;
}

/**
 * Validates the design section.
 * @param {unknown} design candidate design section
 * @returns {string[]} errors
 */
function validateDesign(design) {
  if (design === null || typeof design !== "object") return ["design must be an object."];
  const errors = [];
  if (!DESIGN_SYSTEMS.includes(design.system)) errors.push(`design.system must be one of: ${DESIGN_SYSTEMS.join(", ")}.`);
  if (typeof design.accent !== "string" || !HEX_COLOR.test(design.accent)) errors.push("design.accent must be a hex colour such as #2557D6.");
  if (typeof design.assistant !== "boolean") errors.push("design.assistant must be true or false.");
  if (!LOCALES.includes(design.locale)) errors.push(`design.locale must be one of: ${LOCALES.join(", ")}.`);
  if (design.tokensPending !== undefined && typeof design.tokensPending !== "boolean") errors.push("design.tokensPending must be true or false when present.");
  return [...errors, ...validateDesignPaths(design)];
}

/**
 * Validates the bootstrap record.
 * @param {unknown} bootstrap candidate bootstrap section
 * @returns {string[]} errors
 */
function validateBootstrap(bootstrap) {
  if (bootstrap === null || typeof bootstrap !== "object") return ["bootstrap must record completedAt and framework."];
  const errors = [];
  if (typeof bootstrap.completedAt !== "string" || Number.isNaN(Date.parse(bootstrap.completedAt))) errors.push("bootstrap.completedAt must be an ISO-8601 timestamp.");
  if (!isFilledString(bootstrap.framework)) errors.push("bootstrap.framework must name the framework version.");
  return errors;
}

/**
 * Validates the optional code owner.
 * @param {unknown} owner candidate handle
 * @returns {string[]} errors
 */
function validateOwner(owner) {
  if (owner === undefined || (typeof owner === "string" && OWNER_HANDLE.test(owner))) return [];
  return ["owner must be a GitHub user or team such as @your-name or @your-org/tech-leads."];
}

/**
 * Validates project settings against schema version 1.
 * @param {unknown} settings parsed `.framework/project.json`
 * @returns {string[]} errors (empty when valid)
 */
export function validateProjectSettings(settings) {
  if (settings === null || typeof settings !== "object" || Array.isArray(settings)) return ["The project file must contain a JSON object."];
  if (settings.schemaVersion !== PROJECT_SCHEMA_VERSION) return [`schemaVersion must be ${PROJECT_SCHEMA_VERSION}.`];
  return [...validateProduct(settings.product), ...validateDesign(settings.design), ...validateOwner(settings.owner), ...validateBootstrap(settings.bootstrap)];
}

/**
 * Builds project settings from bootstrap answers.
 * @param {{ name: string, summary: string, design?: string, accent?: string, logo?: string | null, assistant?: boolean, locale?: string, source?: string | null, owner?: string }} answers user answers
 * @param {{ version: string, now: Date }} context framework version and current time
 * @returns {object} settings ready to validate and write
 */
export function buildProjectSettings(answers, { version, now }) {
  return {
    schemaVersion: PROJECT_SCHEMA_VERSION,
    product: { name: answers.name, summary: answers.summary },
    design: {
      system: answers.design ?? DEFAULT_DESIGN_SYSTEM,
      accent: answers.accent ?? DEFAULT_ACCENT,
      logo: answers.logo ?? null,
      assistant: answers.assistant ?? false,
      locale: answers.locale ?? "it-tu",
      source: answers.source ?? null,
      ...(answers.design === "custom" ? { tokensPending: true } : {}),
    },
    ...(answers.owner === undefined ? {} : { owner: toHandle(answers.owner) }),
    bootstrap: { completedAt: now.toISOString(), framework: version },
  };
}

/**
 * Says what custom design work is still pending, for `keel status`.
 * @param {unknown} settings parsed `.framework/project.json`, or null
 * @returns {string | null} notice, or null when nothing is pending
 */
export function pendingDesignNotice(settings) {
  if (settings?.design?.system !== "custom" || settings.design.tokensPending !== true) return null;
  return `Custom design tokens from ${settings.design.source} are not applied yet: finish the mapping step of the bootstrap-mvp skill (/keel-new).`;
}

/**
 * Reads the project settings, or null when the project has not been bootstrapped.
 * @param {string} projectRoot project root
 * @returns {unknown} parsed settings or null
 */
export function readProjectSettings(projectRoot) {
  const text = readText(path.join(projectRoot, PROJECT_FILE));
  return text === null ? null : JSON.parse(text);
}

/**
 * Writes the project settings with stable formatting.
 * @param {string} projectRoot project root
 * @param {object} settings validated settings
 */
export function writeProjectSettings(projectRoot, settings) {
  const target = path.join(projectRoot, PROJECT_FILE);
  fs.mkdirSync(path.dirname(target), { recursive: true });
  fs.writeFileSync(target, `${JSON.stringify(settings, null, 2)}\n`);
}
