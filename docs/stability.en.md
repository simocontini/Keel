# What stays stable

🇮🇹 [Versione italiana](stability.it.md)

You can build on the names in this page: scripts, CI workflows, ADRs and comments may use them.

| Interface | Names |
|---|---|
| Commands | `keel new`, `keel init`, `keel bootstrap`, `keel add`, `keel sync`, `keel status`, `keel protect`, `keel workflow`, `keel blueprints`, `keel codegen`, `keel mutation`, `keel check` |
| Checks of `keel-check` | `adapters`, `api`, `ci-policy`, `dependencies`, `docs`, `eslint-disables`, `evidence`, `exceptions`, `gate-changes`, `project`, `rule-ids`, `secrets`, `specs`, `tests`, `all`, `guard` |
| Settings in `.framework/config.json` | `workflow`, `baseRef`, `docs`, `dependencies`, `ci`, `lint`, `project`, `specs`, `shortPath`, `adapters`, `tests`, `mutation`, `secrets` |
| Rule IDs | every ID in `.framework/standards/`, such as `TST-2` or `SEC-5` |
| ESLint rules | every rule whose name starts with `keel/` |
| Files | `.framework/project.json`, `.framework/approved-dependencies.json`, `.framework/exceptions.json`, `.framework/action-pins.json` and their fields |
| Exit codes | `0` passed, `1` a check failed or the project is out of step, `2` wrong use |

## What a release can change

- **From 1.0**, a name in this page is removed or changes meaning only in a major release, after at least one minor release that warns about it.
- **Before 1.0**, a minor release can do it. Its changelog entry says what to do, and `keel sync` shows that text when you upgrade.
- A rule ID is never used again for another rule.
- A new check starts as a warning and blocks from the next release, unless it closes a hole that lets a change skip the gates.

## What can change at any time

The text of messages and skills, the files that `keel sync` manages, the format of `.framework/lock.json`, and the modules inside the package. Use the commands instead.
