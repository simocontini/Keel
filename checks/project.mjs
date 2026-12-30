/**
 * Check `project` (standard DOC-12): `.framework/project.json` follows the schema and points
 * to files that exist. A missing file fails only when `project.required` is true (the starter sets it),
 * except in the starter's own GitHub template repository, where CI sets FRAMEWORK_TEMPLATE_REPOSITORY
 * to `github.event.repository.is_template` (ci-policy accepts no other value).
 */
import fs from "node:fs";
import path from "node:path";
import { PROJECT_FILE, validateProjectSettings } from "../installer/project.mjs";
import { workflowPolicy } from "./lib/workflow.mjs";
import { createResult } from "./result.mjs";

/** Environment variable CI sets from `github.event.repository.is_template`. */
export const TEMPLATE_ENV = "FRAMEWORK_TEMPLATE_REPOSITORY";

/**
 * Lists referenced design files that are missing from the project.
 * @param {string} cwd project root
 * @param {{ design?: { logo?: string | null, source?: string | null } }} settings valid settings
 * @returns {string[]} errors
 */
function missingDesignFiles(cwd, settings) {
  return ["logo", "source"]
    .map((key) => [key, settings.design?.[key]])
    .filter(([, file]) => typeof file === "string" && !fs.statSync(path.join(cwd, file), { throwIfNoEntry: false })?.isFile())
    .map(([key, file]) => `design.${key} points to '${file}', which is not a file in the project.`);
}

/**
 * Parses the project file and reports JSON syntax errors as check errors.
 * @param {string} file absolute path
 * @returns {{ settings?: unknown, error?: string }}
 */
function parseProjectFile(file) {
  try {
    return { settings: JSON.parse(fs.readFileSync(file, "utf8")) };
  } catch (error) {
    return { error: `${PROJECT_FILE} is not valid JSON: ${error.message}` };
  }
}

/**
 * Runs the project check.
 * @param {{ cwd: string, config?: { project?: { required?: boolean }, workflow?: object }, proposedWorkflow?: object, env?: Record<string, string | undefined> }} context
 * @returns {import("./result.mjs").CheckResult}
 */
export function checkProject({ cwd, config, proposedWorkflow = config?.workflow, env = process.env }) {
  const result = createResult("project");
  try {
    workflowPolicy(proposedWorkflow);
  } catch (error) {
    result.errors.push(error.message);
  }
  const file = path.join(cwd, PROJECT_FILE);
  if (!fs.existsSync(file)) {
    const message = `${PROJECT_FILE} not found: run the bootstrap-mvp skill to create it.`;
    if (env[TEMPLATE_ENV] === "true") result.notes.push(`${message} Allowed in the template repository itself.`);
    else if (config?.project?.required) result.errors.push(message);
    else result.notes.push(message);
    return result;
  }
  const { settings, error } = parseProjectFile(file);
  if (error) {
    result.errors.push(error);
    return result;
  }
  const errors = validateProjectSettings(settings);
  result.errors.push(...errors.map((message) => `${PROJECT_FILE}: ${message}`));
  if (errors.length === 0) result.errors.push(...missingDesignFiles(cwd, settings));
  if (result.errors.length === 0) result.notes.push(`${PROJECT_FILE} is valid (design system ${settings.design.system}).`);
  return result;
}
