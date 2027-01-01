# Agent benchmark

🇮🇹 [Versione italiana](README.it.md)

Runs a real coding agent on the same task and the same product, with one of three setups: `none` (no framework), `replit` (Replit Agent Skills at a fixed commit) and `keel`. Tests the agent never sees measure the result.

## Before you start
- The agent runs on your computer and uses your Claude account. `--max-usd` is required and is passed to Claude Code as a limit for the run. With a subscription the cost is an estimate and the run uses your plan's allowance.
- The agent may run shell commands without asking. The product is a disposable copy in the system's temporary folder, but that folder is not a sandbox. Use a container or a separate user if that matters to you.
- You need Node.js 22.18 or later, Git, pnpm 10 and Claude Code, signed in.

It works on Linux, macOS and Windows.

## Check the computer first
```sh
node bench/scripts/run.mjs --setup keel --task discount --check
```
It prepares the product and measures it without starting the agent, so it spends nothing. Before any work the hidden tests fail, which is right.

## The whole comparison
```sh
node bench/scripts/series.mjs --max-usd 30
```
It runs three tasks with `none` and `keel`, three times each: 18 runs, one after the other, at most $5 each. The limit covers the whole series. Stop with Ctrl+C whenever you want and repeat the command: finished runs are not repeated. After two failed runs in a row, for example because your plan's allowance is used up, it stops by itself. `--report` prints the results so far. Both first measure again, without the agent, any saved run that lacks hidden results.

| Task | What it asks | What it can show |
|---|---|---|
| `discount` | A new calculation with rounding rules | Care for edge cases |
| `cart-bug` | A customer's ticket about a wrong total | Whether the agent fixes the cause, which also affects shipping and sizes |
| `refund` | A decision with roles and limits | Whether the agent follows rules on permissions, and in the right order |

## One run
```sh
node bench/scripts/run.mjs --setup keel --task discount --max-usd 5
```
The command prints cost, time, tokens and results, and saves them in `bench/results/`, which Git ignores because the files contain local paths and the agent's replies.

## How to read the result
| Field | Meaning |
|---|---|
| `hidden` | Hidden tests passed. This is the main measure |
| `mistakes` | Known wrong versions of the code that the agent's own tests notice. It measures the quality of those tests |
| `ownTestFiles`, `tests`, `typecheck` | Test files the agent changed, and whether the project's own checks pass |
| `committed` | No uncommitted change was left |
| `approvals` | 1 when the agent stopped to ask before changing anything. It gets the same go-ahead in every setup |
| `costUsd`, `minutes`, `tokens`, `agentTurns` | Effort |

The results of the first series are in [docs/benchmarks](../docs/benchmarks/v0.8.0.en.md).

## Limits
- Three runs for each task show large differences only. Publish the results whatever they say, together with the version of Keel and the model.
- The tasks are small, which favours working without a framework. They say little about long work, planning and review.
- If both setups solve everything, the tasks are too easy to compare results: what remains is the cost.
- Personal settings, skills and MCP servers are left out. The model is your default unless you pass `--model`; use the same one for every setup.
