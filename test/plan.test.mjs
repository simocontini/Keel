import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { checkSpecs, DEFAULT_CONFIG } from "../checks/index.mjs";
import { createRepo } from "./helpers.mjs";

const SPEC = "docs/features/home.md";
const CODE = "apps/web/src/features/home/HomePage.tsx";
const TEST = "apps/web/src/features/home/HomePage.test.tsx";
const SOURCE = { [TEST]: 'it("counts the selected tasks", () => {});\n', [CODE]: "export const tasks = 3;\n" };
const PLAN = `# Home
## Acceptance criteria
1. The selected tasks are counted.
2. The count starts at zero.

## Plan
Scope: Count selections on the home page.
Risks: A reload resets the counter.
Rollback: Restore the static page.
- [x] T1 | 1 | - | ${CODE} | Count tasks.
- [x] T2 | 2 | T1 | ${TEST} | Cover the initial state.

## Proof
- P1 | 1,2 | ${TEST} | counts the selected tasks | pnpm test | Starts at zero and tracks selections.

## Revisions
- R1 | Initial checklist.

## Evidence
- P1 | R1 | pass | Three selections counted.
`;

function inspect(repo) {
  return checkSpecs({ cwd: repo.dir, base: repo.base, config: DEFAULT_CONFIG }).errors.join("\n");
}

function snapshot(text, files = SOURCE) {
  const repo = createRepo();
  repo.write({ [SPEC]: text, ...files });
  repo.commit("feat: checklist");
  return repo;
}

describe("verified feature plans", () => {
  it("shows the reviewer which agreement the branch has and what changed after the work started", () => {
    const run = (repo) => checkSpecs({ cwd: repo.dir, base: repo.base, config: DEFAULT_CONFIG });
    const repo = snapshot(PLAN);
    assert.match(run(repo).notes.join("\n"), /home\.md: plan at R1/);
    assert.deepEqual(run(repo).warnings, []);
    repo.write({ [SPEC]: PLAN.replace("- R1 | Initial checklist.\n", "- R1 | Initial checklist.\n- R2 | Count hidden tasks too.\n").replace("P1 | R1", "P1 | R2") });
    repo.commit("docs: new revision");
    assert.deepEqual(run(repo).errors, []);
    assert.match(run(repo).warnings.join("\n"), /home\.md: the plan changed after the work started: R2 \| Count hidden tasks too\./);
  });

  it("rejects a seventh criterion without proof", () => {
    assert.equal(inspect(snapshot(PLAN)), "");
    const extra = "3. Allow undo.\n4. Allow reset.\n5. Forget after reload.\n6. Support Tab.\n7. Show Tutto fatto!\n";
    const text = PLAN.replace("## Plan", extra + "\n## Plan").replace("1,2 |", "1,2,3,4,5,6 |").replace("T2 | 2", "T2 | 2,3,4,5,6,7");
    assert.match(inspect(snapshot(text)), /criterion 7.*proof/i);
  });

  it("refuses incomplete or stale evidence", () => {
    const cases = [
      ["[x] T1", "[ ] T1", /T1.*open/i],
      ["T2 | 2 | T1", "T2 | 2 | T9", /T9/],
      ["T1 | 1 | -", "T1 | 1 | T2", /T2/],
      ["T1 | 1", "T1 | 2", /criterion 1.*task/i],
      ["T2 | 2", "T1 | 2", /duplicate task/i],
      ["P1 | 1,2", "P1 | 1,2,7", /unknown criterion 7/i],
      ["P1 | R1", "P1 | R2", /P1.*R1/],
      ["P1 | R1", "P8 | R1", /P1.*evidence/i],
      ["pass |", "fail |", /P1.*pass/i],
      ["pass |", "blocked |", /P1.*pass/i],
      ["Three selections counted.", "TBD", /P1.*evidence/i],
      ["counts the selected tasks", "nonexistent test", /test.*nonexistent test/i],
      ["Risks:", "Details:", /Risks/i],
    ];
    for (const [before, after, expected] of cases) {
      assert.match(inspect(snapshot(PLAN.replace(before, after))), expected, before);
    }
    assert.match(inspect(snapshot(PLAN, { [CODE]: "source" })), /P1.*test/i);
    assert.match(inspect(snapshot(PLAN, { ...SOURCE, [TEST]: SOURCE[TEST].replace("it(", "it.skip(") })), /P1.*test/i);
  });

  it("requires a new revision for a silent rewrite", () => {
    const repo = snapshot(PLAN.replaceAll("[x]", "[ ]").split("## Evidence")[0]);
    repo.write({ [SPEC]: PLAN });
    repo.commit("docs: record progress only");
    assert.equal(inspect(repo), "");
    const edit = PLAN.replace("zero.", "one.");
    const invalid = snapshot(PLAN);
    invalid.write({ [SPEC]: edit });
    invalid.commit("docs: quietly change the agreement");
    assert.match(inspect(invalid), /revision/i);
    const revised = edit.replace("## Evidence", "- R2 | Change initial count.\n\n## Evidence").replace("| R1 |", "| R2 |");
    repo.write({ [SPEC]: revised });
    repo.commit("docs: agreed revision");
    assert.equal(inspect(repo), "");
    repo.write({ [SPEC]: revised.replace("Initial checklist.", "Changed history.") });
    repo.commit("docs: rewrite the old revision");
    assert.match(inspect(repo), /history/i);
  });

  it("guards the file scope and preserves bootstrap", () => {
    const project = ".framework/project.json";
    const minimal = "# Home\n## Acceptance criteria\n1. Count tasks.\n";
    assert.equal(inspect(snapshot(minimal, { ...SOURCE, [project]: "{}" })), "");
    const app = createRepo({ [SPEC]: minimal, [project]: "{}" });
    app.write({ [CODE]: SOURCE[CODE] });
    app.commit("feat: bypass the plan");
    assert.match(inspect(app), /plan/i);
    const changed = snapshot(PLAN, { ...SOURCE, "src/unrelated.ts": "export const flag = 1;" });
    assert.match(inspect(changed), /unplanned.*src\/unrelated.ts/i);
    const existing = createRepo({ [SPEC]: PLAN, ...SOURCE });
    existing.write({ [SPEC]: minimal });
    existing.commit("docs: strip the plan");
    assert.match(inspect(existing), /plan/i);
    const legacy = createRepo({ [SPEC]: minimal + "## Plan\n- [x] Count tasks." });
    legacy.write({ [SPEC]: minimal + "7. Show a message.\n## Plan\n- [x] Count tasks." });
    legacy.commit("docs: undocumented seventh criterion");
    assert.match(inspect(legacy), /criterion 7.*proof/i);
  });

  it("detects when a plan is attached after implementation or an old result is reused", () => {
    const repo = createRepo({ [SPEC]: PLAN, ...SOURCE });
    repo.write({ [CODE]: "export const tasks = 4;" });
    repo.commit("feat: more tasks");
    assert.match(inspect(repo), /refresh/i);
    repo.write({ [SPEC]: PLAN.replace("Three selections counted.", "Still three.") });
    repo.commit("docs: evidence only");
    assert.match(inspect(repo), /before.*code|revision/i);
    const late = createRepo({ [SPEC]: "# Home\n## Acceptance criteria\n1. Count tasks." });
    late.write(SOURCE);
    late.commit("feat: tasks");
    late.write({ [SPEC]: PLAN });
    late.commit("docs: add the plan late");
    assert.match(inspect(late), /before.*code/i);
  });

  it("checks paths in both directions and rejects skipped test options and malformed tasks", () => {
    const missing = PLAN.replace(CODE, CODE + ", missing.ts");
    assert.match(inspect(snapshot(missing)), /missing.ts/);
    const skipped = SOURCE[TEST].replace("() =>", "{ skip: true }, () =>");
    assert.match(inspect(snapshot(PLAN, { ...SOURCE, [TEST]: skipped })), /P1.*test/i);
    assert.match(inspect(snapshot(PLAN.replace("## Proof", "* [ ] T3 finish later\n## Proof"))), /task/i);
    const italian = PLAN.replace("Acceptance criteria", "Criteri di accettazione").replace("## Plan", "## Piano")
      .replace("## Proof", "## Prove").replace("## Revisions", "## Revisioni").replace("## Evidence", "## Esiti");
    assert.equal(inspect(snapshot(italian)), "");
  });
});
