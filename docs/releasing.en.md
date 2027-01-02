# Releasing Keel

🇮🇹 [Versione italiana](releasing.it.md)

For the maintainer. A release is one script, run in four steps with your own `git` and `gh` login. `prepare`, `publish` and `starter` only show what they would do until you add `--yes`. Why a script and not a workflow: [ADR-0018](adr/0018-release-from-a-maintainer-script.md).

1. **Prepare.** On a branch from an up-to-date `main`:

   ```sh
   node .github/scripts/release.mjs prepare 0.7.0 --yes
   ```

   It writes the version in the manifests, the plugins, the install commands and the changelog, and creates the outline of the release notes. It also records which templates changed since the last release. Every changelog entry that asks the user for something ends with `Migration: …`, or `Migration (optional): …`: `keel sync` prints that text. Replace every `TODO`, add the release to the roadmap of both READMEs, then open the pull request.

2. **Publish.** Merge the pull request, wait for the CI of `main`, then:

   ```sh
   git switch main && git pull
   node .github/scripts/release.mjs publish          # shows what is missing
   node .github/scripts/release.mjs publish --yes
   ```

   It creates the tag and the GitHub release only when your checkout is `origin/main`, its CI passed and every version agrees.

3. **Update the starter.** This installs the new tag in a temporary copy of Keel-starter, runs its checks and opens a draft pull request:

   ```sh
   node .github/scripts/release.mjs starter --yes
   ```

4. **Verify.** After merging that pull request, install the release as a user does:

   ```sh
   node .github/scripts/release.mjs verify
   ```

If `publish` or `starter` stops halfway, run it again: it continues from what already exists.

## The time between the merge and the tag
After step 2's merge, the install commands on `main` name a tag that does not exist yet. To keep this to the length of one CI run:

- merge the release pull request last, when nothing else is waiting for the release, and only when you can publish straight away;
- do not merge anything else before `publish`, which accepts only the latest commit of `main`;
- if the CI of `main` fails, fix it at once or revert the release pull request.

New products are not affected in the meantime: `keel new` copies the starter, which stays on the previous release until step 3.
