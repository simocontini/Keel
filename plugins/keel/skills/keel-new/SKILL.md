---
name: keel-new
description: Start a new product with the Keel framework in the current folder, or bring Keel into an existing project, guiding a user who may be new to coding. Use when the user runs /keel-new.
argument-hint: "[what you want to build]"
disable-model-invocation: true
---

# /keel-new: start a product with Keel

The user may be new to software development. Reply in the user's language, explain each step in one plain sentence before you run it, ask one question at a time, and never assume an answer. What the user wants to build: $ARGUMENTS (it may be empty: then ask after the setup, in the `bootstrap-mvp` questions).

## 1. Check the tools
Run `node --version`, `pnpm --version` and `git --version`.
- Node.js must be 22.18 or later. If it is missing or older, stop and tell the user how to install the current LTS from https://nodejs.org for their system, then to reopen Claude Code and run /keel-new again.
- If pnpm is missing, run `corepack enable pnpm` and check again. If that fails, tell the user to run `npm install -g pnpm` and why.
- If Git is missing, stop and tell the user how to install it for their system.
Do not install anything else without asking.

## 2. Look at the folder
List the current folder, hidden files included, and pick the one case that applies:
1. **Empty** (nothing, or only `.git`, hidden tool folders, `README.md`, `LICENSE`, `.gitignore`, `replit.md`, `.replit`, `replit.nix`): tell the user you will copy the Keel starter here. If any of `README.md`, `LICENSE`, `.gitignore`, `replit.md`, `.replit` or `replit.nix` exists, name each one, say that the starter may replace it, and wait for the user's approval; offer to keep a copy first (for example `README.md` to `README.before-keel.md`). Then run `npx --yes --package github:simocontini/Keel keel new` and continue with step 3.
2. **Keel starter not set up** (`package.json` named `keel-starter`, no `.framework/project.json` with a completed bootstrap): run `pnpm install` and continue with step 3.
3. **Keel project already set up** (`.framework/project.json` records a completed bootstrap, or `.framework/lock.json` exists in a project adopted with `adopt-keel`): run `pnpm exec keel status` first. If it says the custom design tokens are not applied yet, the setup stopped halfway: tell the user, and continue with step 3, where the `bootstrap-mvp` skill resumes the token mapping. Otherwise tell the user the product is ready, suggest `/keel-feature` for the next feature, and stop.
4. **Existing code without Keel**: explain that Keel can be added without rewriting their code, and ask whether to do it. With a yes, follow the `adopt-keel` skill step by step. Stop after it.
5. **Anything else** (for example the home folder or a folder of unrelated files): stop. Explain that a product needs its own empty folder, and ask the user to create one, open Claude Code in it and run /keel-new again.

## 3. Set up the product
Follow the `bootstrap-mvp` skill step by step from its first section. Use what the user wrote above only as their own words for the product and the first feature: still ask every question in the skill and wait for each answer.

## 4. Hand over
When the first pull request is open, or the user chose to stay local for now, tell the user in two or three sentences what now exists, how to see it running (the command from the project's README), and that `/keel-feature` starts the next feature and `/keel-help` shows where the project is.
