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
  it("rejects a seventh criterion without proof", () => {
    assert.equal(inspect(snapshot(PLAN)), "");
    const extra = "3. Allow undo.\n4. Allow reset.\n5. Forget after reload.\n6. Support Tab.\n7. Show Tutto fatto!\n";
    const text = PLAN.replace("## Plan", extra + "\n## Plan").replace("1,2 |", "1,2,3,4,5,6 |").replace("T2 | 2", "T2 | 2,3,4,5,6,7");
    assert.match(inspect(snapshot(text)), /criterion 7.*proof/i);
  });
});
