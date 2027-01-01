/**
 * Runs a coding agent without a terminal and reports what the session used.
 */
import path from "node:path";
import { launch } from "./command.mjs";

/** Sent once when the agent stops to ask, for example to approve a plan. It is the same for every setup. */
export const GO_AHEAD = "Approved as proposed. Go on until the work is finished and committed, without asking again.";
const TOOLS = "Bash,Edit,Write,Read,Glob,Grep,Skill,TodoWrite";
const TIMEOUT_MS = 45 * 60 * 1000;

/**
 * Builds the arguments of one Claude Code turn. Personal settings, skills and MCP servers are left out,
 * so that results depend on the setup under test and not on whose computer runs it. The prompt goes
 * through standard input.
 * @param {{ session?: string, budgetUsd: number, model?: string, plugins: string[] }} turn turn options
 * @returns {string[]}
 */
export function claudeArguments({ session, budgetUsd, model, plugins }) {
  return [
    "-p",
    "--output-format", "json",
    "--permission-mode", "acceptEdits",
    "--allowedTools", TOOLS,
    "--setting-sources", "project",
    "--strict-mcp-config",
    "--max-budget-usd", budgetUsd.toFixed(2),
    ...(model ? ["--model", model] : []),
    ...(session ? ["--resume", session] : []),
    ...plugins.flatMap((plugin) => ["--plugin-dir", plugin]),
  ];
}

/**
 * Reads the JSON result of a turn.
 * @param {string} output standard output
 * @returns {{ session: string, costUsd: number, turns: number, durationMs: number, tokens: Record<string, number>, models: string[], text: string }}
 */
export function parseTurn(output) {
  let result;
  try {
    result = JSON.parse(output);
  } catch {
    throw new Error(`The agent did not return JSON: ${output.slice(0, 300)}`);
  }
  const usage = result.usage ?? {};
  if (result.terminal_reason === "api_error") throw new Error(`The agent could not start: ${result.result}`);
  // Reaching the spending limit is a result; a used-up allowance or a broken connection is not.
  if (result.is_error && !String(result.subtype).startsWith("error_max_")) throw new Error(`The agent stopped: ${result.result ?? result.subtype}`);
  return {
    session: result.session_id,
    costUsd: result.total_cost_usd ?? 0,
    turns: result.num_turns ?? 0,
    durationMs: result.duration_ms ?? 0,
    tokens: {
      input: usage.input_tokens ?? 0,
      cacheWrite: usage.cache_creation_input_tokens ?? 0,
      cacheRead: usage.cache_read_input_tokens ?? 0,
      output: usage.output_tokens ?? 0,
    },
    models: Object.keys(result.modelUsage ?? {}),
    text: result.result ?? "",
  };
}

/**
 * Runs one turn in the workspace.
 * @param {string} cwd workspace
 * @param {string} command agent executable
 * @param {Parameters<typeof claudeArguments>[0] & { prompt: string }} turn turn options
 * @returns {ReturnType<typeof parseTurn>}
 */
function runTurn(cwd, command, turn) {
  const result = launch(command, claudeArguments(turn), { cwd, timeout: TIMEOUT_MS, input: turn.prompt, stdio: ["pipe", "pipe", "inherit"] });
  if (result.error) throw result.error;
  return parseTurn(result.stdout);
}

/**
 * Runs the task and approves once when the agent stopped before changing anything.
 * @param {{ cwd: string, command: string, prompt: string, budgetUsd: number, model?: string, plugins: string[], hasWork: () => boolean }} session session options
 * @returns {ReturnType<typeof parseTurn>[]} one entry per turn
 */
export function runSession({ cwd, command, prompt, budgetUsd, model, plugins, hasWork }) {
  const first = runTurn(cwd, command, { prompt, budgetUsd, model, plugins });
  const left = budgetUsd - first.costUsd;
  if (hasWork() || left < 0.05) return [first];
  return [first, runTurn(cwd, command, { prompt: GO_AHEAD, session: first.session, budgetUsd: left, model, plugins })];
}

/**
 * Lists the Keel plugins shipped with the installed framework.
 * @param {string} cwd workspace
 * @returns {string[]}
 */
export function keelPlugins(cwd) {
  return ["keel", "keel-guard"].map((name) => path.join(cwd, "node_modules/@keel/ai-framework/plugins", name));
}
