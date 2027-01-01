/**
 * Pure logic of the Keel SessionStart hook: classifies the project folder and words the hint
 * that tells Claude which Keel command fits next (no I/O, unit tested).
 */

/** Top-level entries a fresh workspace may hold before `keel new` (kept in line with installer/create.mjs). */
const REPLACEABLE = new Set(["README.md", "LICENSE", "replit.md", ".gitignore", ".replit", "replit.nix"]);

const COMMANDS = "/keel-plan for a proposal only, /keel-feature or /keel-fix for guided work, /keel-build for an agreed plan, /keel-done for handoff, /keel-help for all commands";

/**
 * Classifies the project folder.
 * @param {{ entries: string[], hasLock: boolean, bootstrapped: boolean, packageName: string | null }} facts
 *   top-level entries, whether `.framework/lock.json` exists, whether `.framework/project.json` records
 *   a completed bootstrap, and the `package.json` name
 * @returns {"empty" | "starter" | "keel" | "other"}
 */
export function classifyProject({ entries, hasLock, bootstrapped, packageName }) {
  if (entries.every((entry) => entry.startsWith(".") || REPLACEABLE.has(entry))) return "empty";
  if (packageName === "keel-starter" && !bootstrapped) return "starter";
  if (hasLock) return "keel";
  return "other";
}

/**
 * Words the context line added at session start, or null to stay silent.
 * @param {"empty" | "starter" | "keel" | "other"} state result of classifyProject
 * @returns {string | null}
 */
export function sessionHint(state) {
  const hints = {
    empty: "[keel] This folder holds no project yet. If the user wants to build a product, suggest the /keel-new command: it creates the project from the Keel starter and asks what to build.",
    starter: "[keel] This is the Keel starter and the product is not set up yet (.framework/project.json has no completed bootstrap). Before any other work, suggest /keel-new: it runs the bootstrap-mvp skill.",
    keel: `[keel] Follow AGENTS.md. For a small, low-risk change in one area use small-change alone. For other plain-language change requests use guided-change without waiting for a command. Start read-only, check keel workflow and wait for plan approval by default. Human review and production decisions stay separate. Optional commands: ${COMMANDS}.`,
  };
  return hints[state] ?? null;
}

/**
 * Builds the hook output for a hint.
 * @param {string | null} hint text from sessionHint
 * @returns {string} JSON for stdout, or an empty string to add nothing
 */
export function hookOutput(hint) {
  if (hint === null) return "";
  return JSON.stringify({ hookSpecificOutput: { hookEventName: "SessionStart", additionalContext: hint } });
}
