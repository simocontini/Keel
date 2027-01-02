---
name: bootstrap-mvp
description: Start a new product (MVP) from the Keel starter. Asks the user what to build and which design system to use, runs `keel bootstrap`, verifies the gates and opens the first PR. Use on the first open of a project whose `.framework/project.json` is missing, or when the user asks to start a new MVP. Not for a repository that already has code (use adopt-keel).
---

# Bootstrap an MVP

Rules: `.framework/standards/core/06-documentation.md` (DOC-12), `.framework/methodology/workflow.en.md`.
Run this skill once per product, before any feature work. Report each step to the user. A repository that already has product code and was not created from the starter is adopted with `adopt-keel` instead.

Ground rules:
- Work in the project root: the repository created from the starter, or the folder where the starter's files were copied (without its `.git`). Do not clone the starter into a subfolder and do not treat it as reference material.
- Do not download the framework repository to copy components, tokens or docs. `pnpm install` fetches the framework and `keel bootstrap` installs the blueprints.
- Ask steps 2 and 3 in this order and wait for each answer. The product name, summary and first feature always come from the user. Always ask the design system question, even when you have already seen the Keel Admin UI files: a default applies only after the user chooses it or says "use the defaults".

## 1. Check the starting point
1. Run `pnpm exec keel status`. If `.framework/project.json` already records a completed bootstrap, stop: the product is set up. Continue with the feature workflow in `AGENTS.md`. The exception is `design.tokensPending: true` (status says the custom design tokens are not applied yet): then the session stopped before the token mapping. Switch to `chore/bootstrap` if it exists, or create it (`git switch -c chore/bootstrap`), so the mapping never lands on `main`. Then do the mapping of step 4 and continue with steps 5, 6 and 7; if the first feature's answers from step 2 are not in this conversation, ask for them again before writing its spec.
2. Confirm that dependencies install (`pnpm install`). If the framework package cannot be fetched, stop and report the install error: the framework is public over HTTPS, so check the network and the pinned tag or commit.
3. If the folder is not a Git repository, run `git init -b main`. If the current branch is not `main` and no `main` exists, rename it (`git branch -m main`). If the repository has no commit yet (for example after `keel new` in an empty folder), commit the starter files on `main` as the baseline (`chore: start from Keel starter`): the Keel checks compare against it.

## 2. Ask the product questions
Ask in one message and wait for the answers:
1. **Product**: its name and one sentence on what it does and for whom.
2. **First feature**: what the user should be able to do first, as 2–5 testable acceptance criteria. Offer to draft them from a rough description with the `write-spec` skill.
3. **Review**: "Do you work alone or in a team?" Alone (`solo`): they read each pull request and merge it. In a team (`team`): another person must approve it.
4. **Reviewer**: the GitHub user or team (`@name` or `@org/team`) responsible for the project's checks, dependencies and migrations. Someone working alone gives their own user. When `gh auth status` succeeds, offer the result of `gh api user --jq .login`. Without a GitHub account yet, leave it out and say that `keel status` will ask for it.

## 3. Ask the design questions
1. Ask this question on its own and wait for the answer. Do not assume A, and do not skip it because the starter ships the Keel Admin UI:
   **Design system**: "Do you have a design system to load? A) No, use the Keel Admin UI default. B) Yes, I will provide it (tokens file, archive or shadcn preset)."
2. With the default (A), ask in one message and wait for the answers:
   - **Brand colour**: a hex value for `accent` (default `#2557D6`);
   - **Logo**: an SVG file, or none (the wordmark is used);
   - **AI assistant**: whether the product has one (yes/no);
   - **Interface language**: Italian with "tu" (default), Italian with "lei", or English.
3. With a custom design system (B), ask the user to add the files to the repository (for example `design/`), then ask the same brand, logo, assistant and language questions where the files do not answer them.

Never invent answers, and never prefill the product name. When the user says "use the defaults", use the design defaults listed above and say so.

## 4. Run the bootstrap
Run one command with the answers. Quote values that contain spaces.

```sh
pnpm exec keel bootstrap --name "<product name>" --summary "<one sentence>" \
  --design keel-admin-ui --accent "#2557D6" --assistant no --locale it-tu --owner @<user or org/team> --review solo
# custom design system:   --design custom --source design/
# logo provided:          --logo design/logo.svg
```

The command installs the framework layout and the web app (`web-vite-shadcn`); with `keel-admin-ui` it also adds the design system components to `apps/web/src/shared/ui` and their reference to `docs/design-system`. It writes the reviewer in `.github/CODEOWNERS` and the review mode in `.framework/config.json`, applies the brand colour and the interface language, approves the blueprint's dependencies, then writes `.framework/project.json`.

With `--design custom` the command only records where the design files are (`design.source`): it does not read or apply them. Tell the user so, then create the bootstrap branch (`git switch -c chore/bootstrap`) and, before the checks in step 6, map the supplied tokens (colours, typography, radius, spacing) onto the web app's token files in `apps/web/src/shared/ui/` (`tokens.css`, `theme.css`, `brand.css`) in their own commit, and list in the PR what was mapped and what the files did not cover. In that commit, set `design.tokensPending` to `false` in `.framework/project.json`. Ask the user before guessing any value the files leave out. Do not edit managed framework files to work around an error: fix the answers and run it again.

## 5. Record
1. Fill the "Project details" section of `AGENTS.md` with the product sentence and the first feature.
2. Write the first feature's spec in `docs/features/<feature>.md` with the acceptance criteria from step 2, numbered (`write-spec` step 4).
3. Add a `CHANGELOG.md` entry.

## 6. Verify
1. Run `pnpm install`, then commit everything on a branch, including the updated `pnpm-lock.yaml` (`git switch -c chore/bootstrap`, or `git switch chore/bootstrap` when step 4 created it, then `chore: bootstrap <product>`). Do this after step 5: the Keel checks compare `<base>...HEAD` and do not see uncommitted files.
2. Run the commands in `AGENTS.md` step 6 as the `verify-done` skill describes: lint, typecheck, tests and `pnpm exec keel-check all --base origin/main` (`--base main` when `git rev-parse --verify origin/main` fails). Commit any fixes on the same branch and run the gates again, until they pass on the committed HEAD. Run `pnpm run build` and, when the user can see it, `pnpm run dev` to show the web app.
3. Run `pnpm exec keel status` and follow the action under each `!`; ask the user for what only they know.
4. Fix causes with the `debug-systematically` skill. Never disable a rule or skip a test. If a gate blocks and you cannot fix it, stop and report.

## 7. Hand over
1. Without an `origin`, explain in one sentence that a GitHub repository keeps the code safe and is where changes are reviewed, and ask whether to set one up now or stay local for now. If the user stays local, bring the bootstrap onto `main` so the next feature branch starts from the product: `git switch main && git merge --ff-only chore/bootstrap`. If the fast-forward fails (`main` has commits the branch lacks), run `git switch chore/bootstrap`, do not merge any other way, and stop: tell the user that `main` does not have the bootstrap, so `/keel-feature` would start without the product, and that the two branches need to be reconciled first (by them, or through a PR once GitHub is set up). When it succeeds, stop here: say the work is committed on `main` and can be pushed later with these same steps, with `git push -u origin main` and no bootstrap PR. Otherwise:
   - if `gh auth status` succeeds, propose `gh repo create <package name> --private --source . --remote origin` with the name from `package.json`, and run it only after the user agrees;
   - otherwise Git needs a way to sign in to GitHub first: a GitHub password does not work for `git push`. Suggest installing the GitHub CLI (https://cli.github.com) and running `gh auth login` in a terminal, then use the step above. When `gh auth login` asks whether to authenticate Git with GitHub credentials, the user should answer yes; if they answered no, `gh auth setup-git` sets it up afterwards. If the user prefers the browser, give the steps in plain words: sign in at https://github.com (or create a free account), open https://github.com/new, enter the name, choose Private, do not add a README, .gitignore or licence, create it, and paste the repository URL here; then run `git remote add origin <url>`. If the first push asks for a password, stop and point to GitHub's guide on signing in from Git (https://docs.github.com/en/get-started/git-basics/caching-your-github-credentials-in-git).
   If `origin/main` does not exist yet, push the baseline first (`git push -u origin main`). Then push the branch and open a PR against `main` for human review (with `gh pr create` when `gh` is signed in; otherwise give the user the compare link that `git push` prints).
2. Say that the checks block a merge only once the GitHub rules require them. After the user has merged the bootstrap PR, run `git switch main && git pull`, then `pnpm exec keel protect`, show what it prints, and run `pnpm exec keel protect --yes` only after the user agrees. If GitHub does not protect branches on the repository's plan, pass the message on and continue.
3. Tell the user what was set up and that the next step is the `new-feature` skill for the first feature, which writes its tests first with `tdd`; bugs go through `debug-systematically`. With `keel-admin-ui`, UI work starts from `docs/design-system/README.md` and the components in `apps/web/src/shared/ui`.
