import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { describe, it } from "node:test";
import { checkSpecs, DEFAULT_CONFIG } from "../checks/index.mjs";
import { countAcceptanceCriteria, isSpecLate, touchedFeatures } from "../checks/specs.mjs";
import { createRepo } from "./helpers.mjs";

const config = structuredClone(DEFAULT_CONFIG);
const SPEC = "# Invites\n\n## Acceptance criteria\n- Given an admin, when they invite an email, then the invite is listed.\n\n## Rules\n- none\n";
const CODE = { "apps/web/src/features/invites/InvitesPage.tsx": "export const a = 1;\n" };

describe("specs check helpers", () => {
  it("maps changed files to features, ignoring tests and other layers", () => {
    const features = touchedFeatures([
      "apps/web/src/features/invites/InvitesPage.tsx",
      "apps/web/src/features/invites/domain/invite.test.ts",
      "apps/web/src/shared/ui/Button.tsx",
      "src/features/billing/rules.ts",
    ], config.specs);
    assert.deepEqual([...features.keys()], ["invites", "billing"]);
  });

  it("counts list items under the acceptance criteria heading only, in English or Italian", () => {
    assert.equal(countAcceptanceCriteria(SPEC), 1);
    assert.equal(countAcceptanceCriteria("# X\n\n### Criteri di accettazione\n1. Dato A, quando B, allora C.\n2. Dato D.\n"), 2);
    assert.equal(countAcceptanceCriteria("# X\n\n## Acceptance criteria\nTBD\n\n## Rules\n- a rule\n"), 0);
    assert.equal(countAcceptanceCriteria("# X\n- a\n"), 0);
  });

  it("flags a spec committed after the first code commit", () => {
    const code = ["apps/web/src/features/invites/InvitesPage.tsx"];
    assert.equal(isSpecLate([["docs/features/invites.md"], code], "docs/features/invites.md", code), false);
    assert.equal(isSpecLate([[...code, "docs/features/invites.md"]], "docs/features/invites.md", code), false);
    assert.equal(isSpecLate([code, ["docs/features/invites.md"]], "docs/features/invites.md", code), true);
  });
});

describe("specs check", () => {
  it("fails feature code without a spec, passes with spec first", () => {
    const missing = createRepo();
    missing.write(CODE);
    missing.commit("feat: invites");
    assert.match(checkSpecs({ cwd: missing.dir, base: missing.base, config }).errors[0], /docs\/features\/invites\.md/);
    const ordered = createRepo();
    ordered.write({ "docs/features/invites.md": SPEC });
    ordered.commit("docs: invites spec");
    ordered.write(CODE);
    ordered.commit("feat: invites");
    assert.deepEqual(checkSpecs({ cwd: ordered.dir, base: ordered.base, config }).errors, []);
  });

  it("fails a spec written after the code or without acceptance criteria", () => {
    const late = createRepo();
    late.write(CODE);
    late.commit("feat: invites");
    late.write({ "docs/features/invites.md": SPEC });
    late.commit("docs: invites spec");
    assert.match(checkSpecs({ cwd: late.dir, base: late.base, config }).errors[0], /committed after/);
    const vague = createRepo();
    vague.write({ "docs/features/invites.md": "# Invites\n\nTo do.\n", ...CODE });
    vague.commit("feat: invites");
    assert.deepEqual(checkSpecs({ cwd: vague.dir, base: vague.base, config }).errors, ["docs/features/invites.md has no list item under an \"Acceptance criteria\" heading (TST-2)."]);
  });

  it("accepts an edit after the code to a valid spec that already exists at the base", () => {
    const repo = createRepo({ "docs/features/invites.md": SPEC });
    repo.write(CODE);
    repo.commit("feat: invites");
    repo.write({ "docs/features/invites.md": `${SPEC}- Given a member, when they open invites, then they see none.\n` });
    repo.commit("docs: refine invites spec");
    assert.deepEqual(checkSpecs({ cwd: repo.dir, base: repo.base, config }).errors, []);
  });

  it("reads the spec at the merge base, so a spec added later on the target branch does not count", () => {
    const repo = createRepo();
    const run = (...args) => execFileSync("git", args, { cwd: repo.dir, encoding: "utf8" }).trim();
    run("checkout", "-q", "-b", "feature");
    repo.write(CODE);
    repo.commit("feat: invites");
    repo.write({ "docs/features/invites.md": SPEC });
    repo.commit("docs: invites spec");
    run("checkout", "-q", "main");
    repo.write({ "docs/features/invites.md": SPEC });
    repo.commit("docs: invites spec on main");
    const target = run("rev-parse", "HEAD");
    run("checkout", "-q", "feature");
    assert.match(checkSpecs({ cwd: repo.dir, base: target, config }).errors[0], /committed after/);
  });

  it("skips the template and accepts a waiver with a reason for feature code", () => {
    const repo = createRepo();
    repo.write({ "docs/features/_template.md": "# Template\n", ...CODE });
    repo.commit("refactor: move file\n\nSpec-Impact: none - file move without behaviour change");
    const result = checkSpecs({ cwd: repo.dir, base: repo.base, config });
    assert.deepEqual(result.errors, []);
    assert.match(result.warnings.join("\n"), /Spec-Impact used: file move/);
  });
});
