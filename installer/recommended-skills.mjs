/** Project-local evidence for the optional external skill sets in the bilingual guide. */
import fs from "node:fs";
import path from "node:path";
import { readJson } from "../checks/lib/config.mjs";
import { SKILL_DIRS } from "./adapters.mjs";

const NATIVE_SKILL_DIRS = { claude: ".claude/skills", cursor: ".cursor/skills", copilot: ".github/skills" };
const SPEC_KIT = [".specify/init-options.json", ".specify/memory/constitution.md"];

function hasFile(root, file) {
  return fs.statSync(path.join(root, file), { throwIfNoEntry: false })?.isFile() ?? false;
}

function claudePluginEnabled(root) {
  const settings = readJson(path.join(root, ".claude/settings.json"), {});
  return Object.entries(settings?.enabledPlugins ?? {}).some(([id, enabled]) => id.startsWith("superpowers@") && enabled === true);
}

function hasSpecKit(cwd, dirs) {
  const candidates = [
    ...SPEC_KIT,
    ".claude/commands/speckit.specify.md",
    ".cursor/commands/speckit-specify.md",
    ".github/prompts/speckit.specify.prompt.md",
    ...dirs.map((dir) => `${dir}/speckit-specify/SKILL.md`),
  ];
  return candidates.some((file) => hasFile(cwd, file));
}

function hasSuperpowers(cwd, dirs, tools) {
  const skills = ["test-driven-development", "systematic-debugging"];
  return (tools.includes("claude") && claudePluginEnabled(cwd)) ||
    dirs.some((dir) => skills.every((skill) => hasFile(cwd, `${dir}/${skill}/SKILL.md`)));
}

function hasBmad(cwd, dirs) {
  return hasFile(cwd, "_bmad/_config/manifest.yaml") ||
    dirs.some((dir) => hasFile(cwd, `${dir}/bmad-help/SKILL.md`));
}

/**
 * Lists skill sets without visible project markers in one advisory notice. Hosts may also have
 * user-level plugins, and Keel works without any of them.
 * @param {string} cwd consumer repository
 * @param {string[]} tools installed Keel adapter names
 * @returns {string[]} zero or one advisory status message
 */
export function recommendedSkillWarnings(cwd, tools) {
  const dirs = [...new Set(tools.flatMap((tool) => [SKILL_DIRS[tool], NATIVE_SKILL_DIRS[tool]]).filter(Boolean))];
  const catalog = [
    [hasSpecKit(cwd, dirs), "GitHub Spec Kit (recommended)"],
    [hasSuperpowers(cwd, dirs, tools), "Superpowers"],
    [hasBmad(cwd, dirs), "BMad Method"],
  ];
  const missing = catalog.filter(([present]) => !present).map(([, label]) => label);
  if (missing.length === 0) return [];
  return [`Optional skill sets not found in project files: ${missing.join(", ")}. Keel works without them; see .framework/methodology/recommended-skills.en.md.`];
}
