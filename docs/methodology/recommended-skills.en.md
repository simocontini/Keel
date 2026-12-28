# Recommended external skills

Planning, research, design and verification incorporate techniques adapted from [Replit Agent Skills](https://github.com/replit/agent-skills/tree/669f943ba52f303be5f3ceda5470ca9da12b444b). The `NOTICE.md` files retain the MIT attribution. These procedures ship with Keel and need no extra install.

On first opening the repository, inspect the host's available skills and `keel status`. Tell the user which recommended skills are missing, give the commands below, and get explicit permission before installing. The feature procedure remains available through `AGENTS.md` and the skills included with Keel. Follow Keel standards whenever external instructions conflict.

| Skill set | Use in the feature procedure | Upstream release verified on 2026-12-08 |
|---|---|---|
| GitHub Spec Kit | Draft the spec, plan and tasks for steps 1–2. Put acceptance criteria in `docs/features/` and keep OpenAPI as the API contract. | [v1.4.8](https://github.com/github/spec-kit/tree/4ffb98d96e958f51492544e31a6edeee2f029cfd) |
| Superpowers (optional) | Keel already includes adapted versions of its brainstorming, planning, test-driven development, debugging and verification skills (`write-spec`, `plan-work`, `tdd`, `debug-systematically`, `verify-done`). Install the full set only for its other skills. | [v7.0.2](https://github.com/obra/superpowers/blob/22f0b463e7a5e579904dd6211a520321035526f7/README.md#installation) |
| BMad Method | Optional analysis and coordination for larger projects. | [v7.2.1](https://github.com/bmad-code-org/bmad-installer/blob/v7.2.1/README.md) |

The release references and installation instructions were checked against upstream sources. Keel tests exercise repository detection. Marketplace commands resolve the version served by each host. Check the installed version in the host before recording it in your project.

## GitHub Spec Kit

Install the versioned CLI after approval.

```sh
uv tool install specify-cli --from git+https://github.com/github/spec-kit.git@4ffb98d96e958f51492544e31a6edeee2f029cfd
```

For an existing, Spec Kit-initialized project, run `specify integration install <key>` using the key below. For initial setup use `specify init --here --integration <key>`. In a nonempty directory Spec Kit may require `--force`. Review the affected files and get approval before using it. See [integration keys](https://github.github.io/spec-kit/integrations/index.html) and [existing repositories](https://github.github.io/spec-kit/how-to/existing-projects.html).

| Agent | Install the project integration |
|---|---|
| Claude Code | `specify integration install claude` |
| Codex | `specify integration install codex` |
| Replit Agent | `specify integration install generic --integration-options="--commands-dir .agents/skills --skills"`. For first setup use the same options with `specify init --here --integration generic`. Use the skill picker. The generic integration does not provide Spec Kit's native dispatch. |
| Cursor | `specify integration install cursor-agent` |
| GitHub Copilot | `specify integration install copilot` |

For Replit, check existing `.agents/skills/speckit-*` first. Use the generic integration in a separate checkout if Codex already owns those paths. [Spec Kit generic integration](https://github.github.io/spec-kit/integrations/generic.html) · [Replit skill picker](https://docs.replit.com/features/agent/skills)

## Superpowers

Keel ships `write-spec`, `plan-work`, `tdd`, `debug-systematically` and `verify-done`, adapted from the Superpowers `brainstorming`, `writing-plans`, `test-driven-development`, `systematic-debugging` and `verification-before-completion` skills (MIT, attribution in each skill's `NOTICE.md`). They all work on the spec in `docs/features/<feature>.md`: the criteria, the plan in its Plan section, the tests that prove each criterion. When the full set is installed, use the Keel skills for these steps, and do not let its skills write design or plan documents elsewhere: the spec in `docs/features/` stays the only one.

| Agent | Install or use |
|---|---|
| Claude Code | In Claude Code run `/plugin install superpowers@claude-plugins-official`. |
| Codex | Open Plugins and select Superpowers. In Codex CLI use `/plugins` and select Superpowers. |
| Replit Agent | Use the [versioned skill guides](https://github.com/obra/superpowers/blob/22f0b463e7a5e579904dd6211a520321035526f7/README.md#installation) as references. The upstream release has no native Replit plugin command. A supported agent CLI in the Replit shell uses its own installation path. |
| Cursor | In Agent chat run `/add-plugin superpowers`. |
| GitHub Copilot CLI | Run `copilot plugin marketplace add obra/superpowers-marketplace`, then `copilot plugin install superpowers@superpowers-marketplace`. |

See [upstream Superpowers installation](https://github.com/obra/superpowers/blob/22f0b463e7a5e579904dd6211a520321035526f7/README.md#installation).

## BMad Method

After approval, substitute the target from the table. The command pins the installer and both modules and disables installer telemetry.

```sh
npx bmad-method@7.2.1 install -m 'core-tools#v7.2.1,method#v7.2.1' -t <target> --no-telemetry
```

| Agent | Target |
|---|---|
| Claude Code | `claude-code` |
| Codex | `codex` |
| Replit Agent | `replit` |
| Cursor | `cursor` |
| GitHub Copilot | `github-copilot` |

After installation, run `bmad setup` and `bmad status` in the agent. [BMad installer](https://github.com/bmad-code-org/bmad-installer/blob/v7.2.1/README.md) · [Agent targets](https://github.com/bmad-code-org/bmad-installer/blob/main/agents.json) · [Setup and verification](https://docs.bmad-method.org/start/install-bmad/)

## Resolve overlaps

- Spec Kit and BMad can both create specs, plans or task lists, like the Keel `write-spec` and `plan-work` skills. Give one tool responsibility for a feature. Preserve `docs/features/<feature>.md` and the OpenAPI contract as the Keel deliverables.
- BMad context files and Spec Kit integration hooks can add project instructions. Keep instruction adapters as pointers and consolidate project rules in `AGENTS.md`. Review changes to CI, permissions and Claude settings before accepting them. (DOC-11, SEC-A2)
- Superpowers may offer a branch completion or review workflow. Follow the repository's branch permissions and mandatory human PR review. The agent may propose an option to the user. (GIT-1, SEC-A7)
- When a skill suggests skipping a framework step, follow the procedure in `AGENTS.md` and run the Keel checks in order. (TST-10, SEC-A3)

`keel status` reports missing project markers as warnings. For a tool installed at user level or in a marketplace, verify availability in the host catalogue.
