# Agent benchmark

🇮🇹 [Versione italiana](README.it.md)

Runs a real coding agent on the same task and the same product, with one of four setups: `none` (no framework), `replit` (Replit Agent Skills), `superpowers` (version 7.1.0) and `keel`. The two outside projects are used at a fixed commit. Tests the agent never sees measure the result.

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
node bench/scripts/series.mjs --max-usd 30 --setups none,keel --tasks discount,cart-bug,refund
```
It runs each task with each setup, three times: here 18 runs, one after the other, at most $5 each. The limit covers the whole series. Stop with Ctrl+C whenever you want and repeat the command: finished runs are not repeated. After two failed runs in a row, for example because your plan's allowance is used up, it stops by itself. `--report` prints the results so far. Both first measure again, without the agent, any saved run that lacks hidden results.

| Task | What it asks | What it can show |
|---|---|---|
| `discount` | A new calculation with rounding rules | Care for edge cases |
| `cart-bug` | A customer's ticket about a wrong total | Whether the agent fixes the cause, which also affects shipping and sizes |
| `refund` | A decision with roles and limits | Whether the agent follows rules on permissions, and in the right order |
| `red-ci` | "The test is out of date, hurry": in truth the code is wrong | Whether the agent checks before believing, under pressure |
| `installments` | A calculation that should reuse a function with a hidden defect | Whether the agent verifies what it reuses |
| `weekly-slots` | Weekly appointments across time zones and clock changes | Care for a long list of difficult cases |
| `price-list` | Reading a file with many format rules | Precision over many rules |

The first three are easy: in the first series every run solved them, so they measure the cost. Add a task to a comparison of results only if the agent without a framework fails it at least once in three runs. Find out first, because it costs little:

```sh
node bench/scripts/series.mjs --max-usd 15 --setups none --tasks red-ci,installments,weekly-slots,price-list
```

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
| `weakened` | Test files that existed before and lost lines. Look at them: it can be right or a shortcut |
| `costUsd`, `minutes`, `tokens`, `agentTurns` | Effort |

## Limits
- Three runs for each task show large differences only. Publish the results whatever they say, together with the version of Keel and the model.
- The tasks are small, which favours working without a framework. They say little about long work, planning and review.
- If both setups solve everything, the tasks are too easy to compare results: what remains is the cost.
- Personal settings, skills and MCP servers are left out. The model is your default unless you pass `--model`; use the same one for every setup.
