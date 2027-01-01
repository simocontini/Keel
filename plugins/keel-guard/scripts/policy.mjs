/**
 * Pure decision logic of the keel-guard hooks (no I/O, unit tested).
 * A decision is null (allow silently) or { decision: "deny" | "ask", reason }.
 */
import { recursiveDelete, removedFiles, simpleCommands, writtenFiles } from "./shell.mjs";

const BASH_RULES = [
  { pattern: /\bgh\s+pr\s+(?:merge\b|ready\b(?![^;&|]*\s--undo\b)|review\b[^;&|]*?\s(?:--approve|-a)(?=\s|$|[;&|]))/, decision: "deny", reason: "A human decides when a PR is ready, approves it and merges it (SEC-A7)." },
  { pattern: /(^|\s)--no-verify(\s|$)/, decision: "deny", reason: "Bypassing git hooks is not allowed (SEC-A3)." },
  { pattern: /\b(?:drizzle-kit|prisma\s+db)\s+push\b/, decision: "deny", reason: "Schema push is forbidden: create a versioned migration (DB-1, skill new-migration)." },
  { pattern: /\b(?:curl|wget)\b[^|]*\|\s*(?:sudo\s+)?(?:ba|z)?sh\b/, decision: "deny", reason: "Piping downloaded scripts into a shell is not allowed: download, read, then run in a sandbox (SEC-A6)." },
  { pattern: /\b(?:vercel\b[^;&|]*\s--prod\b|(?:pnpm|npm|yarn)\s+(?:run\s+)?deploy(?::prod(?:uction)?)?\b)/, decision: "ask", reason: "Deployments require explicit human confirmation (SEC-A5). Production belongs to the release pipeline." },
  { pattern: /\bgit\s+push\b.*\s(?:--force(?!-with-lease)|-f)(\s|$)/, decision: "ask", reason: "Force push rewrites shared history (GIT-7): confirm it is your own branch." },
  { pattern: /\b(?:terraform|tofu)\s+(?:apply|destroy)\b|\bpulumi\s+(?:up|destroy)\b|\bkubectl\s+(?:apply|delete|replace|patch)\b/, decision: "ask", reason: "Changing shared infrastructure from a session bypasses review (INF-5): confirm the target is a disposable environment." },
  { pattern: /\bgit\s+push\b.*\b(?:main|master)\b/, decision: "ask", reason: "Pushing to the default branch bypasses review (GIT-1): confirm." },
];

const INSTALL_COMMAND = /\b(pnpm|npm|yarn|bun)\s+(add|install|i)\b([^;&|]*)/g;

/**
 * Returns the package names a shell command would add (empty for plain installs).
 * @param {string} command shell command
 * @returns {string[]}
 */
export function packagesAdded(command) {
  const names = [];
  for (const match of command.matchAll(INSTALL_COMMAND)) {
    const args = match[3].trim().split(/\s+/).filter(Boolean);
    names.push(...args.filter((arg) => !arg.startsWith("-")));
  }
  return names;
}

/**
 * Decides on the files a Bash command writes or deletes.
 * @param {string} line shell command
 * @returns {{ decision: "deny" | "ask", reason: string } | null}
 */
function decideFiles(line) {
  const commands = simpleCommands(line);
  const written = commands.flatMap(writtenFiles);
  if (written.some((file) => SECRET_FILE.test(file))) return { decision: "deny", reason: SECRET_REASON };
  const gate = [...written, ...commands.flatMap(removedFiles)].find((file) => GATE_CONFIG.test(file) && !TEMPORARY.test(file));
  if (gate) return { decision: "ask", reason: `${gate} configures the framework gates: a human must approve the change.` };
  for (const targets of commands.map(recursiveDelete)) {
    const unexpected = targets?.filter((target) => target.split("/").includes("..") || !(GENERATED.test(target) || TEMPORARY.test(target)));
    if (targets && (targets.length === 0 || unexpected.length > 0)) {
      return { decision: "ask", reason: `Recursive delete (${unexpected.join(", ") || "targets not listed"}): confirm that nothing here is still needed.` };
    }
  }
  return null;
}

/**
 * Decides on a Bash command.
 * @param {string} command shell command
 * @returns {{ decision: "deny" | "ask", reason: string } | null}
 */
export function decideBash(command) {
  const rule = BASH_RULES.find((candidate) => candidate.pattern.test(command));
  if (rule?.decision === "deny") return { decision: rule.decision, reason: rule.reason };
  const files = decideFiles(command);
  if (files?.decision === "deny") return files;
  const packages = packagesAdded(command);
  if (packages.length > 0) {
    return {
      decision: "ask",
      reason: `Adding dependencies (${packages.join(", ")}) needs human approval and an entry in .framework/approved-dependencies.json (DEP-1). Verify the package exists and is maintained (DEP-2).`,
    };
  }
  return rule ? { decision: rule.decision, reason: rule.reason } : files;
}

const MANAGED_PATHS = /(^|\/)(?:\.framework\/(?:standards|methodology|templates|tooling)|\.agents\/skills|\.claude\/skills)\//;
/** Same families as `keel-check gate-changes`, which the plugin cannot import. */
const GATE_CONFIG = /(^|\/)(?:\.framework\/(?!(?:project|lock)\.json$|standards\/|methodology\/).+|\.github\/(?:workflows|actions)\/.+|CODEOWNERS|eslint\.config\.\w+|tsconfig[^/]*\.json|(?:vite|vitest|playwright)\.config\.\w+|\.npmrc|\.pnpmfile\.cjs|pnpm-workspace\.yaml)$/;
const GENERATED = /(^|\/)(?:node_modules|dist|build|out|coverage|\.next|\.turbo|\.vite|\.cache|playwright-report|test-results)\/?$/;
const TEMPORARY = /^\/tmp\/[^/]/;
const SECRET_FILE = /(^|\/)(?:\.env(?:\.(?!example$|sample$|template$)[^/]+)?|[^/]+\.(?:pem|key|p12|pfx)|id_(?:rsa|ed25519)[^/]*)$/;
const SECRET_REASON = "Env and key files must not be written by agents (SEC-3, SEC-A4).";
const TEST_FILE = /(?:\.(?:test|spec)\.[cm]?[jt]sx?$|(^|\/)e2e\/)/;
const DISABLE_DIRECTIVE = /eslint-disable|@ts-ignore|@ts-nocheck/;
const SKIPPED_TEST = /\b(?:it|test|describe)\.(?:skip|only|todo)\s*\(|\bx(?:it|describe|test)\s*\(/;

/**
 * Decides on a file edit.
 * @param {{ filePath: string, texts: string[] }} edit target path and the new text being written
 * @returns {{ decision: "deny" | "ask", reason: string } | null}
 */
export function decideEdit({ filePath, texts }) {
  const file = filePath.split("\\").join("/");
  const added = texts.join("\n");
  if (SECRET_FILE.test(file)) return { decision: "deny", reason: SECRET_REASON };
  if (MANAGED_PATHS.test(file)) return { decision: "deny", reason: "This file is managed by the framework: change it upstream in the framework repository (simocontini/Keel), then run 'keel sync'." };
  if (DISABLE_DIRECTIVE.test(added)) return { decision: "deny", reason: "Do not disable lint or type checks (SEC-A3, CPX). Fix the cause; exceptions are configured by a human in eslint.config.mjs with an ADR." };
  if (TEST_FILE.test(file) && SKIPPED_TEST.test(added)) return { decision: "deny", reason: "Do not skip, focus or stub tests (TST-7)." };
  if (GATE_CONFIG.test(file)) return { decision: "ask", reason: "This file configures the framework gates: a human must approve the change." };
  return null;
}

/**
 * Extracts path and new text from a PreToolUse payload of Edit, Write or MultiEdit.
 * @param {{ tool_input?: Record<string, any> }} payload hook stdin JSON
 * @returns {{ filePath: string, texts: string[] }}
 */
export function editFromPayload(payload) {
  const input = payload.tool_input ?? {};
  const texts = [input.content, input.new_string, ...(input.edits ?? []).map((edit) => edit.new_string)].filter((text) => typeof text === "string");
  return { filePath: String(input.file_path ?? ""), texts };
}

/**
 * Builds the PreToolUse JSON output for a decision.
 * @param {{ decision: string, reason: string }} result decision
 * @returns {string}
 */
export function preToolUseOutput(result) {
  return JSON.stringify({
    hookSpecificOutput: { hookEventName: "PreToolUse", permissionDecision: result.decision, permissionDecisionReason: `[keel-guard] ${result.reason}` },
  });
}
