# Agent benchmark

🇮🇹 [Versione italiana](README.it.md)

Runs a real coding agent on the same task and the same product, with one of three setups: `none` (no framework), `replit` (Replit Agent Skills at a fixed commit) and `keel`. Tests the agent never sees measure the result.

## Before you start
- The agent runs on your computer and uses your Claude account. `--max-usd` is required and is passed to Claude Code as a limit for the run. With a subscription the cost is an estimate and the run uses your plan's allowance.
- The agent may run shell commands without asking. The product is a disposable copy in the system's temporary folder, but that folder is not a sandbox. Use a container or a separate user if that matters to you.
- You need Node.js 22.18 or later, Git, pnpm 10 and Claude Code, signed in.

## One run
```sh
node bench/scripts/run.mjs --setup keel --task discount --max-usd 5
```
The command prints cost, time, tokens and results, and saves them in `bench/results/`, which Git ignores because the files contain local paths and the agent's replies.

## How to read the result
| Field | Meaning |
|---|---|
| `hidden` | Hidden tests passed. This is the main measure |
| `ownTestFiles`, `tests`, `typecheck` | Test files the agent changed, and whether the project's own checks pass |
| `committed` | No uncommitted change was left |
| `approvals` | 1 when the agent stopped to ask before changing anything. It gets the same go-ahead in every setup |
| `costUsd`, `minutes`, `tokens`, `agentTurns` | Effort |

## Limits
- One task and one run show the cost, not which setup is better. Compare setups only after several tasks and at least three runs each.
- The task is small, which favours working without a framework. Larger tasks are needed to judge planning and review.
- Personal settings, skills and MCP servers are left out. The model is your default unless you pass `--model`; use the same one for every setup.
