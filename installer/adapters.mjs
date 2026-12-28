/**
 * Adapter definitions: which files each AI tool needs so it reads the framework.
 * Sources (checked 2026-12-07): Codex, Cursor, Copilot and Replit discover skills in
 * `.agents/skills/`; Claude Code reads `CLAUDE.md` and gets the skills from the `keel` plugin
 * (ADR-0010), so `.claude/skills/` is not written; Cursor reads
 * `.cursor/rules/*.mdc`; Copilot reads `.github/copilot-instructions.md`; Replit reads `replit.md`.
 * See docs/adr/0004-adapters-and-vendored-rules.md.
 */

export const TOOLS = ["claude", "codex", "replit", "cursor", "copilot"];

/** Skill directory per tool (several tools share `.agents/skills`; Claude Code uses the `keel` plugin). */
export const SKILL_DIRS = {
  codex: ".agents/skills",
  replit: ".agents/skills",
  cursor: ".agents/skills",
  copilot: ".agents/skills",
};

export const MARKETPLACE_NAME = "keel";
export const GUARD_PLUGIN = "keel-guard";
export const KEEL_PLUGIN = "keel";
export const FRAMEWORK_REPO = "simocontini/Keel";
/** Replit pointer: Replit Agent scaffolds its own project unless told that this repository is the project. */
export const REPLIT_POINTER = [
  "This repository is already the project: do not create a separate or nested project, or your own scaffold. Set it up only by following AGENTS.md, including its bootstrap steps when it has them.",
  "Read and follow [AGENTS.md](AGENTS.md) before any other work.",
  "",
].join("\n");

export const LEGACY_REPLIT_POINTER = "> Read `AGENTS.md` first: it is the project constitution (Keel AI framework). Skills live in `.agents/skills/`.";

/**
 * Returns the distinct skill directories needed by the selected tools.
 * @param {string[]} tools selected tool names
 * @returns {string[]}
 */
export function skillDirsFor(tools) {
  return [...new Set(tools.map((tool) => SKILL_DIRS[tool]).filter(Boolean))].sort();
}

/**
 * Content of the Cursor always-applied rule that points to the constitution.
 * @returns {string}
 */
export function cursorRule() {
  return [
    "---",
    "description: Keel AI framework entry point",
    "alwaysApply: true",
    "---",
    "",
    "Read and follow [AGENTS.md](../../AGENTS.md).",
    "",
  ].join("\n");
}

/**
 * Instruction adapters for selected tools. Codex loads the root AGENTS.md directly.
 * @param {string[]} tools selected tool names
 * @returns {object[]} reference-only files
 */
export function instructionEntries(tools) {
  const entries = {
    claude: { path: "CLAUDE.md", content: "@AGENTS.md\n" },
    cursor: { path: ".cursor/rules/keel-framework.mdc", content: cursorRule() },
    copilot: { path: ".github/copilot-instructions.md", content: "Read and follow [AGENTS.md](../AGENTS.md).\n" },
    replit: { path: "replit.md", content: REPLIT_POINTER, legacy: LEGACY_REPLIT_POINTER },
  };
  return tools.filter((tool) => Object.hasOwn(entries, tool)).map((tool) => ({ kind: "adapter", ...entries[tool] }));
}

/**
 * Claude Code project settings fragment enabling the `keel` plugin (commands and skills) and the
 * `keel-guard` hooks plugin from the framework marketplace, pinned to the release tag of the
 * installed framework so that the plugin skills match the vendored rules (ADR-0010).
 * @param {string} version installed framework version
 * @param {string} [revision] official full Git revision when testing an unreleased build
 * @returns {{ extraKnownMarketplaces: object, enabledPlugins: object }}
 */
export function claudeSettingsFragment(version, revision) {
  return {
    extraKnownMarketplaces: { [MARKETPLACE_NAME]: { source: { source: "github", repo: FRAMEWORK_REPO, ref: revision ?? `v${version}` } } },
    enabledPlugins: { [`${KEEL_PLUGIN}@${MARKETPLACE_NAME}`]: true, [`${GUARD_PLUGIN}@${MARKETPLACE_NAME}`]: true },
  };
}
