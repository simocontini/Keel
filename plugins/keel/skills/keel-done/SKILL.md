---
name: keel-done
description: Finish the current work in a Keel project - run every check fresh, tie each acceptance criterion to a passing test, review the diff, update the docs and open the pull request - and explain the result in plain words. Use when the user runs /keel-done.
disable-model-invocation: true
---

# /keel-done: check everything and open the pull request

The user may be new to software development. Reply in the user's language. Never say the work is done before the checks below pass, and never skip, weaken or disable a check to make it pass.

1. Find the target branch: `baseRef` in `.framework/config.json` (default `origin/main`); when that ref does not exist (`git rev-parse --verify` fails, as in a project kept local), use local `main`. Below it is called `<base>`. Run `git status` and `git log --oneline <base>..HEAD`.
   - On the target branch with uncommitted changes: show them, propose a branch name `feat/<name>` or `fix/<name>`, and with the user's approval run `git switch -c <name>` (the changes move with it), then continue. Do not discard anything.
   - Nothing to deliver: say so and stop.
   Commit pending changes that belong to this work.
2. Follow the `verify-done` skill: run lint, typecheck, tests and `pnpm exec keel-check all` fresh (it uses `baseRef`; when that remote ref does not exist yet, pass `--base` with the local branch name), and map each acceptance criterion in the spec to a passing test. When a check fails, follow `debug-systematically` to find its cause, fix it with a commit and run the checks again.
3. Follow the `review-change` skill on the diff; for a class M or L change it calls `security-review`. Fix the findings with commits.
4. Follow the `update-docs` skill.
5. Run the checks of step 2 once more if anything changed since they passed.
6. If the project has no `origin` (the user chose to stay local), do not push: offer to set up GitHub as in step 7.1 of the `bootstrap-mvp` skill. If the user stays local, show the change summary, the criteria and the check results for them to review, and only after they say they reviewed it and want it merged, run `git switch main && git merge --ff-only <branch>`; if the fast-forward fails, switch back to the branch and stop. Otherwise push the branch and open the pull request with the project's template, filled with the class, the criteria and the check results. If the GitHub CLI is not available or not signed in, give the user the link GitHub prints after the push and tell them what to paste.
7. Tell the user, in plain words: what the pull request contains, that every check passed, and that a person must review and merge it. Do not merge it yourself, except the local merge of step 6 that the user asked for.
