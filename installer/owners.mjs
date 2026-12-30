/**
 * Code owners of a product. The starter's CODEOWNERS names the starter's own maintainer and the
 * framework template holds a placeholder: neither may review someone else's product (GIT-1).
 */
import fs from "node:fs";
import path from "node:path";
import { readText } from "./files.mjs";

export const OWNERS_FILE = ".github/CODEOWNERS";
export const PLACEHOLDER_OWNER = "@OWNER/tech-leads";
export const STARTER_OWNER = "@simocontini";

/**
 * Adds the leading @ to a GitHub user or team.
 * @param {string | undefined} owner answer such as `octocat` or `@acme/tech-leads`
 * @returns {string | undefined}
 */
export function toHandle(owner) {
  if (owner === undefined) return undefined;
  const handle = owner.trim();
  return handle.startsWith("@") ? handle : `@${handle}`;
}

/**
 * Tells whether a CODEOWNERS text names exactly this owner, not a longer handle.
 * @param {string} text CODEOWNERS content
 * @param {string} owner handle with its @
 * @returns {boolean}
 */
function names(text, owner) {
  return text.split(/\s+/u).includes(owner);
}

/**
 * Replaces the starter's maintainer, the placeholder and the previous owner with the product's owner.
 * @param {string} projectRoot project root
 * @param {{ owner?: string, previousOwner?: string, dryRun: boolean }} options handles; without an owner the placeholder is written
 * @returns {{ path: string, action: string }[]} log entries, empty when nothing changes
 */
export function applyOwner(projectRoot, { owner = PLACEHOLDER_OWNER, previousOwner, dryRun }) {
  const file = path.join(projectRoot, OWNERS_FILE);
  const text = readText(file);
  if (text === null) return [];
  const replaced = new Set([STARTER_OWNER, PLACEHOLDER_OWNER, previousOwner]);
  const next = text.replace(/@\S+/gu, (handle) => (replaced.has(handle) ? owner : handle));
  if (next === text) return [];
  if (!dryRun) fs.writeFileSync(file, next);
  return [{ path: OWNERS_FILE, action: "updated" }];
}

/**
 * Says what is wrong with the code owners of a bootstrapped product, for `keel status`.
 * @param {string} projectRoot project root
 * @param {{ owner?: string } | null} settings parsed `.framework/project.json`
 * @returns {string | null} notice, or null when the owners look right
 */
export function ownerNotice(projectRoot, settings) {
  const text = readText(path.join(projectRoot, OWNERS_FILE));
  if (text === null) return null;
  const fix = "Replace it with your GitHub user or team, for example @your-name.";
  if (names(text, PLACEHOLDER_OWNER)) return `${OWNERS_FILE} still has the placeholder ${PLACEHOLDER_OWNER}. ${fix}`;
  if (names(text, STARTER_OWNER) && settings?.owner !== STARTER_OWNER) return `${OWNERS_FILE} still names ${STARTER_OWNER}, the maintainer of the Keel starter. ${fix}`;
  return null;
}
