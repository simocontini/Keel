/**
 * Runs external programs on every system. On Windows pnpm and often claude are batch files, which
 * Node starts only through the shell.
 */
import { spawnSync } from "node:child_process";
import process from "node:process";

/**
 * Prepares a command for `spawnSync`.
 * @param {string} command executable
 * @param {string[]} args arguments
 * @param {string} [platform] operating system
 * @returns {{ command: string, args: string[], shell: boolean }}
 */
export function commandLine(command, args, platform = process.platform) {
  if (platform !== "win32") return { command, args, shell: false };
  const unsafe = [command, ...args].find((part) => /["%\r\n]/u.test(part));
  if (unsafe !== undefined) throw new Error(`This argument cannot be passed safely on Windows: ${unsafe}`);
  // A batch file found through PATH with a quoted name looks for its own files in the working folder.
  const quote = (part) => (/^[\w@+=:,./\\-]+$/u.test(part) ? part : `"${part}"`);
  return { command: [command, ...args].map(quote).join(" "), args: [], shell: true };
}

/**
 * Runs a program and waits for it.
 * @param {string} command executable
 * @param {string[]} args arguments
 * @param {import("node:child_process").SpawnSyncOptions} options spawn options
 * @returns {import("node:child_process").SpawnSyncReturns<string>}
 */
export function launch(command, args, options) {
  const line = commandLine(command, args);
  return spawnSync(line.command, line.args, { encoding: "utf8", maxBuffer: 64 * 1024 * 1024, ...options, shell: line.shell });
}
