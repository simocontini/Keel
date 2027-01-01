/**
 * Minimal shell reader for the guard policy: it splits a command into simple commands and lists the
 * files each one writes. It does not expand variables, follow `cd` or read scripts, so it helps an
 * agent avoid mistakes but cannot stop a command written to get around it.
 */
import path from "node:path";

const HEREDOC = /(?<!<)<<-?[ \t]*(['"]?)(\w+)\1([^\n]*)\n(?:[\s\S]*?\n)??[ \t]*\2(?=\n|$)/gu;
const TOKEN = /(?:\\[\s\S]|'[^']*'|"(?:\\[\s\S]|[^"\\])*"|[^\s;&|()<>'"\\])+|&?>[>|&]?|<+|[;\n()]|&&?|\|\|?&?/gu;
const SEPARATOR = /^(?:[;\n()]|&&?|\|\|?&?)$/u;
const WRAPPER = /^(?:sudo|env|command|time|nohup|xargs|npx|exec|then|do|else|[{!]|\w+=.*)$/u;
const SHELLS = new Set(["sh", "bash", "zsh"]);

/** @typedef {{ words: string[], redirects: string[] }} SimpleCommand */

/**
 * Removes the quotes and escapes of a shell word.
 * @param {string} word raw word
 * @returns {string}
 */
function unquote(word) {
  return word.replaceAll("\\\n", "").replaceAll(/\\([\s\S])|["']/gu, "$1");
}

/**
 * Drops wrappers such as `sudo` or `xargs` with their options.
 * @param {string[]} words command words
 * @returns {string[]} words starting with the program
 */
function withoutWrappers(words) {
  let start = 0;
  while (start < words.length && (WRAPPER.test(words[start]) || (start > 0 && /^(?:-.*|\d+)$/u.test(words[start])))) start += 1;
  return words.slice(start);
}

/**
 * Splits a command line into simple commands, including those given to `sh -c`.
 * @param {string} line shell command
 * @returns {SimpleCommand[]}
 */
export function simpleCommands(line) {
  const commands = [{ words: [], redirects: [] }];
  let operator = "";
  for (const [token] of line.replaceAll(HEREDOC, "$3\n").matchAll(TOKEN)) {
    if (SEPARATOR.test(token)) commands.push({ words: [], redirects: [] });
    else if (!/^&?[<>]/u.test(token)) {
      const current = commands.at(-1);
      if (operator.includes(">")) current.redirects.push(unquote(token));
      else if (operator === "") current.words.push(unquote(token));
    }
    operator = /^&?[<>]/u.test(token) ? token : "";
  }
  return commands.flatMap(({ words, redirects }) => {
    const program = withoutWrappers(words.filter(Boolean));
    const script = SHELLS.has(program[0]) && /^-\w*c$/u.test(program[1] ?? "") ? simpleCommands(program[2] ?? "") : [];
    return [{ words: program, redirects }, ...script];
  });
}

/**
 * Lists the arguments that are not options.
 * @param {string[]} args program arguments
 * @returns {string[]}
 */
function operands(args) {
  return args.filter((arg) => !arg.startsWith("-"));
}

/**
 * Lists the destination of a copy, as a file name when it is written as a folder.
 * @param {string[]} args program arguments
 * @returns {string[]}
 */
function copyTargets(args) {
  const files = operands(args);
  const target = files.pop() ?? "";
  return /(?:^|\/)\.{0,2}\/?$/u.test(target) ? files.map((file) => path.posix.join(target, path.posix.basename(file))) : [target];
}

const inPlace = (args) => (args.some((arg) => /^(?:-[a-zA-Z]*i|--in-place)/u.test(arg)) ? operands(args) : []);

/** Files written by each program, from its arguments. */
const WRITERS = {
  tee: operands,
  touch: operands,
  truncate: operands,
  sed: inPlace,
  perl: inPlace,
  cp: copyTargets,
  install: copyTargets,
  ln: copyTargets,
  mv: copyTargets,
  dd: (args) => args.filter((arg) => arg.startsWith("of=")).map((arg) => arg.slice(3)),
};

/**
 * Lists the files a command creates or changes.
 * @param {SimpleCommand} command simple command
 * @returns {string[]}
 */
export function writtenFiles({ words, redirects }) {
  const [program, ...args] = words;
  return [...redirects, ...(Object.hasOwn(WRITERS, program ?? "") ? WRITERS[program](args) : [])];
}

/**
 * Lists the files a command removes or moves away.
 * @param {SimpleCommand} command simple command
 * @returns {string[]}
 */
export function removedFiles({ words }) {
  const [program, ...args] = words[0] === "git" ? words.slice(1) : words;
  if (program === "rm" || program === "unlink") return operands(args);
  return program === "mv" ? operands(args).slice(0, -1) : [];
}

/**
 * Lists what a command deletes recursively.
 * @param {SimpleCommand} command simple command
 * @returns {string[] | null} targets, empty when the command does not name them, or null when it is not a recursive delete
 */
export function recursiveDelete({ words }) {
  const [program, ...args] = words;
  if (program === "rimraf") return operands(args);
  if (program === "rm") return args.some((arg) => /^(?:-[a-zA-Z]*[rR]|--recursive$)/u.test(arg)) ? operands(args) : null;
  if (program === "find") return args.some((arg, index) => arg === "-delete" || (/^-(?:exec|ok)(?:dir)?$/u.test(arg) && args[index + 1] === "rm")) ? [] : null;
  const cleans = program === "git" && args[0] === "clean" && args.some((arg) => /^(?:-[a-zA-Z]*f|--force$)/u.test(arg));
  return cleans && !args.some((arg) => /^(?:-[a-zA-Z]*n|--dry-run$)/u.test(arg)) ? [] : null;
}
