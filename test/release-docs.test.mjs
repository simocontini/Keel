import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { describe, it } from "node:test";

const ROOT = path.resolve(import.meta.dirname, "..");
const read = (file) => fs.readFileSync(path.join(ROOT, file), "utf8");
const { version } = JSON.parse(read("package.json"));
const LANGUAGES = ["en", "it"];
const READMES = { en: "README.md", it: "README.it.md" };

/** Lists the released versions in the changelog, newest first. */
function releasedVersions() {
  return [...read("CHANGELOG.md").matchAll(/^## \[(\d+\.\d+\.\d+)\] - \d{4}-\d{2}-\d{2}$/gmu)].map((match) => match[1]);
}

/**
 * Classifies a rule by the last cell of its table row. A rule is automatic when a lint rule, a check,
 * the CI or a project test verifies it, and mixed when a person verifies part of it.
 */
function levelOf(cells) {
  const how = cells.length > 2 ? cells.at(-1) : "";
  const automatic = /eslint|keel|\bci\b|\blint\b|\btests?\b|coverage|\bvalidation\b/iu.test(how);
  if (!automatic) return "human";
  return /review/iu.test(how) ? "mixed" : "automatic";
}

/** Counts the core rules by level. */
function ruleLevels() {
  const dir = path.join(ROOT, "standards/core");
  const rows = fs.readdirSync(dir).flatMap((file) => fs.readFileSync(path.join(dir, file), "utf8").split("\n"));
  const count = { total: 0, automatic: 0, mixed: 0, human: 0 };
  for (const row of rows.filter((line) => /^\| *[A-Z]+-[A-Z]?\d+ /u.test(line))) {
    count.total += 1;
    count[levelOf(row.replace(/^\||\|\s*$/gu, "").split(" | "))] += 1;
  }
  return count;
}

describe("release documentation", () => {
  it("installs the current version in the READMEs and in the guides", () => {
    for (const file of [...Object.values(READMES), ...LANGUAGES.map((language) => `docs/getting-started.${language}.md`)]) {
      const tags = [...read(file).matchAll(/Keel\.git#v(\d+\.\d+\.\d+)/gu)].map((match) => match[1]);
      assert.ok(tags.length > 0, `${file} has an install command`);
      assert.deepEqual([...new Set(tags)], [version], `${file} installs v${version}`);
    }
  });

  it("has a changelog section for the current version", () => {
    assert.equal(releasedVersions()[0], version);
  });

  it("has linked release notes in both languages since v0.4.0", () => {
    const [major, minor] = [0, 4];
    const documented = releasedVersions().filter((item) => {
      const [itemMajor, itemMinor] = item.split(".").map(Number);
      return itemMajor > major || itemMinor >= minor;
    });
    for (const item of documented) {
      for (const language of LANGUAGES) {
        const file = `docs/releases/v${item}.${language}.md`;
        assert.ok(fs.existsSync(path.join(ROOT, file)), file);
        assert.ok(read(READMES[language]).includes(`(${file})`), `${READMES[language]} links ${file}`);
      }
    }
  });

  it("states how many rules are enforced automatically, partly and by people", () => {
    const { total, automatic, mixed, human } = ruleLevels();
    const expected = {
      "README.md": `Of the ${total} core rules, ${automatic} are automatic, ${mixed} are automatic in part and ${human} rely on people`,
      "README.it.md": `Delle ${total} regole di base, ${automatic} hanno una verifica automatica, ${mixed} una verifica automatica parziale e ${human} dipendono dalle persone`,
    };
    for (const [file, sentence] of Object.entries(expected)) assert.ok(read(file).includes(sentence), `${file} must say: ${sentence}`);
  });
});
