import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { describe, it } from "node:test";
import { countAcceptanceCriteria } from "../checks/specs.mjs";

const ROOT = path.resolve(import.meta.dirname, "..");
const SKILLS_DIR = path.join(ROOT, "skills");
const SKILL_NAMES = fs.readdirSync(SKILLS_DIR).filter((name) => fs.existsSync(path.join(SKILLS_DIR, name, "SKILL.md")));
/** A backticked kebab-case name directly before or after the word "skill". */
const SKILL_REFERENCE = /`([a-z][a-z0-9]*(?:-[a-z0-9]+)*)` skill|skill `([a-z][a-z0-9]*(?:-[a-z0-9]+)*)`/g;

/** Reads one skill's frontmatter fields. */
function readFrontmatter(name) {
  const text = fs.readFileSync(path.join(SKILLS_DIR, name, "SKILL.md"), "utf8");
  const block = /^---\n([\s\S]*?)\n---\n/.exec(text)?.[1] ?? "";
  return Object.fromEntries(block.split("\n").map((line) => {
    const index = line.indexOf(":");
    return [line.slice(0, index).trim(), line.slice(index + 1).trim()];
  }));
}

/** Lists the skill names a document refers to with the word "skill". */
function referencedSkills(file) {
  const text = fs.readFileSync(file, "utf8");
  return [...text.matchAll(SKILL_REFERENCE)].map((match) => match[1] ?? match[2]);
}

describe("skills", () => {
  it("declare a name equal to their folder and a description agents can match", () => {
    for (const name of SKILL_NAMES) {
      const fields = readFrontmatter(name);
      assert.equal(fields.name, name);
      assert.match(fields.description, /\bNot for\b/, `${name}: description says when not to use it`);
      for (const [, other] of fields.description.matchAll(/\(use ([a-z-]+)\)/gu)) assert.ok(SKILL_NAMES.includes(other), `${name} points to ${other}`);
      assert.ok(fields.description?.length >= 40 && fields.description.length <= 1024, `${name}: description length`);
      assert.match(fields.description, /\bUse (?:when|whenever|for|before|after|on|in)\b/, `${name}: description says when to use it`);
    }
  });

  it("only refer to skills that Keel ships", () => {
    const documents = [
      ...SKILL_NAMES.map((name) => path.join(SKILLS_DIR, name, "SKILL.md")),
      path.join(ROOT, "AGENTS.md"),
      path.join(ROOT, "templates/AGENTS.md"),
      path.join(ROOT, "docs/methodology/workflow.en.md"),
      path.join(ROOT, "docs/methodology/workflow.it.md"),
      path.join(ROOT, "standards/core/05-testing.md"),
      path.join(ROOT, "standards/core/08-dependencies.md"),
      path.join(ROOT, "templates/docs/features/_template.md"),
      path.join(ROOT, "docs/getting-started.en.md"),
      path.join(ROOT, "docs/getting-started.it.md"),
    ];
    for (const file of documents) {
      for (const name of referencedSkills(file)) assert.ok(SKILL_NAMES.includes(name), `${path.relative(ROOT, file)} names unknown skill ${name}`);
    }
  });

  it("start test-first work from the feature spec and close bug fixes with a regression test", () => {
    const tdd = fs.readFileSync(path.join(SKILLS_DIR, "tdd/SKILL.md"), "utf8");
    const debug = fs.readFileSync(path.join(SKILLS_DIR, "debug-systematically/SKILL.md"), "utf8");
    assert.match(tdd, /docs\/features\/<feature>\.md/);
    assert.match(tdd, /only specification/);
    assert.match(debug, /`tdd` skill/);
    assert.match(debug, /regression test/i);
  });

  it("are wired into the procedures that write code or fix failures", () => {
    const callers = {
      "new-feature": ["write-spec", "plan-work", "tdd", "debug-systematically", "verify-done", "review-change", "update-docs"],
      "new-endpoint": ["tdd", "debug-systematically", "verify-done", "review-change"],
      "new-migration": ["tdd"],
      "refactor-complexity": ["debug-systematically", "verify-done"],
      "bootstrap-mvp": ["adopt-keel", "write-spec", "verify-done", "tdd", "debug-systematically"],
      "tdd": ["plan-work", "verify-done", "debug-systematically"],
      "debug-systematically": ["tdd", "verify-done"],
      "write-spec": ["plan-work", "new-feature"],
      "plan-work": ["write-spec", "execute-plan"],
      "execute-plan": ["guided-change", "tdd", "verify-done", "new-feature", "debug-systematically"],
      "guided-change": ["small-change", "write-spec", "plan-work", "execute-plan", "deliver-change"],
      "deliver-change": ["verify-change", "verify-done", "review-change", "update-docs"],
      "verify-done": ["debug-systematically", "review-change", "update-docs"],
      "review-change": ["security-review", "refactor-complexity", "tdd", "debug-systematically", "verify-done", "update-docs"],
      "adopt-keel": ["bootstrap-mvp", "refactor-complexity", "write-spec", "write-adr"],
      "update-dependency": ["verify-done", "debug-systematically", "tdd", "update-docs"],
    };
    for (const [caller, expected] of Object.entries(callers)) {
      const text = fs.readFileSync(path.join(SKILLS_DIR, caller, "SKILL.md"), "utf8");
      for (const name of expected) assert.ok(text.includes(`\`${name}\``), `${caller} calls ${name}`);
    }
    for (const file of ["AGENTS.md", "templates/AGENTS.md"]) {
      const text = fs.readFileSync(path.join(ROOT, file), "utf8");
      for (const name of ["guided-change", "write-spec", "plan-work", "tdd", "debug-systematically", "verify-done", "review-change", "update-dependency", "adopt-keel"]) {
        assert.ok(text.includes(`\`${name}\``), `${file} calls ${name}`);
      }
    }
  });

  it("credit the upstream licence of adapted skills", () => {
    for (const name of ["tdd", "debug-systematically", "write-spec", "plan-work", "verify-done"]) {
      const notice = fs.readFileSync(path.join(SKILLS_DIR, name, "NOTICE.md"), "utf8");
      assert.match(notice, /MIT License/);
      assert.match(notice, /Copyright \(c\) 2025 Jesse Vincent/);
    }
  });

  it("keep the plan inside the one feature spec", () => {
    const template = fs.readFileSync(path.join(ROOT, "templates/docs/features/_template.md"), "utf8");
    assert.equal(countAcceptanceCriteria(template), 2);
    assert.match(template, /^## Plan$/m);
    const plan = fs.readFileSync(path.join(SKILLS_DIR, "plan-work/SKILL.md"), "utf8");
    assert.match(plan, /`## Plan` section of `docs\/features\/<feature>\.md`/);
    assert.match(plan, /never write it in a separate file/);
    const spec = fs.readFileSync(path.join(SKILLS_DIR, "write-spec/SKILL.md"), "utf8");
    assert.match(spec, /No design document, brainstorming notes or second spec/);
  });

  it("route new products and existing codebases to different first-open skills", () => {
    const agents = fs.readFileSync(path.join(ROOT, "templates/AGENTS.md"), "utf8");
    assert.match(agents, /holds only the Keel starter files/);
    assert.match(agents, /predates Keel is not a new product/);
    const adopt = fs.readFileSync(path.join(SKILLS_DIR, "adopt-keel/SKILL.md"), "utf8");
    assert.match(adopt, /node_modules\/@keel\/ai-framework\/docs\/getting-started\.en\.md/);
    assert.match(adopt, /run it once, when the file holds no approvals yet/);
  });

  it("run the committed gate after review and docs, and skip undeclared scripts", () => {
    const verify = fs.readFileSync(path.join(SKILLS_DIR, "verify-done/SKILL.md"), "utf8");
    assert.match(verify, /pnpm run typecheck {3}# when declared/);
    assert.ok(verify.indexOf("`review-change` and `update-docs`") < verify.lastIndexOf("sections 1, 2 and 3"));
    assert.match(verify, /A UI criterion also needs a passing test/);
  });
});

describe("complete planning checkpoint", () => {
  it("show the full agreement before approval", () => {
    const read = (file) => fs.readFileSync(path.join(ROOT, file), "utf8");
    for (const file of ["AGENTS.md", "templates/AGENTS.md", "skills/plan-work/SKILL.md"]) {
      const instructions = read(file);
      assert.match(instructions, /complete plan before (?:asking for )?approval/i);
      assert.match(instructions, /summary alone/i);
    }
    const plan = read("skills/plan-work/SKILL.md");
    for (const label of ["Scope:", "Risks:", "Rollback:", "## Plan", "## Proof", "## Revisions", "## Evidence"]) {
      assert.ok(plan.includes(label), label);
      assert.ok(read("templates/docs/features/_template.md").includes(label), label);
    }
    assert.match(plan, /dependencies/i);
    assert.match(read("skills/guided-change/references/large-work.md"), /entry and exit/i);
    assert.match(plan, /before asking for approval/i);
    const revise = read("skills/execute-plan/references/resume-and-revise.md");
    assert.match(revise, /first unverified/i);
    assert.match(revise, /new revision/i);
    assert.match(read("skills/verify-done/SKILL.md"), /never execute/i);
  });
});
