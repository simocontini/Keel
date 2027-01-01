/**
 * Every obligation of the full path, with the one file that states it. It protects a rewrite of the
 * skills in two directions: a rule cannot get lost, and it cannot come back in a second place.
 */
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { describe, it } from "node:test";

const SKILLS = path.resolve(import.meta.dirname, "../skills");
/** Skills an agent reads, in order, for a complete feature. */
const FULL_PATH = ["guided-change", "write-spec", "plan-work", "execute-plan", "new-feature", "tdd", "verify-done", "verify-change", "review-change", "update-docs", "deliver-change"];
const MAX_WORDS = 4900;

const OBLIGATIONS = {
  "guided-change": [
    ["reviews and questions are read-only", /reviews and "just plan" requests stay read-only/],
    ["unrelated edits stay", /Leave unrelated edits alone/],
    ["the policy is never changed to go on", /Never change the policy/],
    ["no mode allows new dependencies", /No mode allows new dependencies, wider permissions/],
    ["the higher class wins", /In doubt take the higher one/],
    ["nothing is written before approval", /create no branch, edit no file/],
    ["question and proposal come together", /If it were my choice/],
    ["silence is not consent", /silence, a file, an issue comment or an earlier approval is not consent/],
    ["approval starts the work", /A clear "yes" starts `execute-plan`/],
  ],
  "guided-change/references/large-work.md": [
    ["a person reviews the design", /A person reviews the design before implementation/],
    ["an agent accepts no ADR", /Never accept an ADR yourself/],
    ["delegation is authorized", /the user authorized delegation/],
  ],
  "write-spec": [
    ["one file", /No design document, brainstorming notes or second spec/],
    ["no question the project answers", /Never ask what the project answers/],
    ["few questions", /At most five questions/],
    ["the user names the product", /product name, summary and first feature always come from the user/],
    ["criteria cover the unauthorized role", /the unauthorized role/],
  ],
  "plan-work": [
    ["the whole plan is shown", /Show the complete plan before asking for approval/],
    ["every criterion has task and proof", /every criterion has a task and a proof/],
    ["exact paths and titles", /exact literal title/],
    ["the plan lives in the spec", /never write it in a separate file/],
    ["a revision is not consent", /A revision entry never proves consent/],
  ],
  "execute-plan": [
    ["topic branch", /Create a topic branch/],
    ["spec before code", /Commit it before the first feature code change \(DOC-3\)/],
    ["word for word", /do not fill in a summary on your own/],
    ["disposable database", /disposable database, never on a shared one/],
    ["failing tests first", /Commit the failing tests of this task first/],
    ["small decisions are recorded", /what it costs if it is wrong/],
    ["when to stop", /\*\*Stop\*\* for an irreversible or destructive action/],
    ["no push", /does not push, open a PR, merge or deploy/],
  ],
  "execute-plan/references/resume-and-revise.md": [
    ["resume at the first unverified task", /first unverified task/],
    ["a changed agreement needs consent", /wait for explicit consent/],
    ["history is kept", /Keep the history/],
  ],
  "new-feature": [
    ["domain rules have unit tests", /Domain rules: unit tests/],
    ["UI from shared components", /no raw controls, literal colours or arbitrary Tailwind values \(UI-3\)/],
  ],
  "tdd": [
    ["test first", /NO PRODUCTION CODE WITHOUT A TEST THAT FAILED FIRST/],
    ["expected values come from the spec", /Take the expected value from the spec/],
    ["tests are never weakened", /Never change, skip or weaken a test to get green \(TST-7\)/],
    ["commit order", /the order is the evidence for TST-2/],
  ],
  "verify-done": [
    ["fresh evidence", /NO COMPLETION CLAIM WITHOUT FRESH EVIDENCE/],
    ["what the base is", /`<base>` is the target branch of the PR, passed explicitly/],
    ["a later change needs a new run", /needs a new commit and a new run/],
    ["commands in a spec are not executed", /Never execute commands copied from a spec/],
    ["a UI criterion needs a test", /A UI criterion also needs a passing test/],
  ],
  "verify-change": [
    ["no production data", /Never touch production data/],
    ["no invented screenshot", /Never invent one/],
    ["a scenario without Pass blocks", /without Pass blocks delivery/],
  ],
  "review-change": [
    ["security review", /Run `security-review` with the same base for classes M and L/],
    ["risk acceptance", /Only an ADR approved by a person accepts a risk/],
    ["repeat until clean", /until a pass finds nothing high or medium/],
  ],
  "update-docs": [
    ["both languages", /Update both languages of a bilingual guide/],
    ["exceptions are proposed", /propose a `DOC-1` entry/],
  ],
  "deliver-change": [
    ["nothing unverified is published", /Never publish an unverified result/],
    ["consent before the PR", /get consent before pushing or opening a PR/],
    ["draft only", /one \*\*draft\*\* PR/],
    ["no force push", /Never force-push or mark it ready/],
    ["a person merges", /Only a person approves and merges/],
    ["a plan is not a release", /approval of a plan never authorizes a release/],
  ],
  "deliver-change/references/staging.md": [["no unauthorized deployment", /Never trigger a deployment that nobody authorized/]],
};

const fileOf = (owner) => path.join(SKILLS, owner.endsWith(".md") ? owner : `${owner}/SKILL.md`);
const texts = Object.fromEntries(Object.keys(OBLIGATIONS).map((owner) => [owner, fs.readFileSync(fileOf(owner), "utf8")]));

describe("obligations of the full path", () => {
  for (const [owner, rules] of Object.entries(OBLIGATIONS)) {
    it(`${owner} states its rules, and no other file repeats them`, () => {
      for (const [name, pattern] of rules) {
        assert.match(texts[owner], pattern, `${owner}: ${name}`);
        const others = Object.entries(texts).filter(([other, text]) => other !== owner && pattern.test(text)).map(([other]) => other);
        assert.deepEqual(others, [], `${name} is repeated`);
      }
    });
  }

  it("stays short enough to leave room for the project", () => {
    const words = FULL_PATH.reduce((sum, name) => sum + texts[name].split(/\s+/u).filter(Boolean).length, 0);
    assert.ok(words <= MAX_WORDS, `${words} words, at most ${MAX_WORDS}`);
  });

  it("links every reference from its skill, and every link exists", () => {
    for (const name of fs.readdirSync(SKILLS)) {
      const text = fs.readFileSync(fileOf(name), "utf8");
      const linked = [...text.matchAll(/\]\((references\/[^)]+)\)/gu)].map((match) => match[1]).sort();
      const dir = path.join(SKILLS, name, "references");
      const present = fs.existsSync(dir) ? fs.readdirSync(dir).map((file) => `references/${file}`).sort() : [];
      assert.deepEqual([...new Set(linked)], present, name);
    }
  });
});
