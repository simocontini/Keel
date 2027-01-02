import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { describe, it } from "node:test";
import { applyChanges, planPrepare, versionProblems } from "../.github/scripts/release/versions.mjs";
import { publish, releaseBody } from "../.github/scripts/release/publish.mjs";
import { starterChanges, updateStarter } from "../.github/scripts/release/starter.mjs";
import { verifyPublicInstall } from "../.github/scripts/release/verify.mjs";

const ROOT = path.resolve(import.meta.dirname, "..");
const { version: CURRENT } = JSON.parse(fs.readFileSync(path.join(ROOT, "package.json"), "utf8"));
const SHA = "a".repeat(40);
const OTHER = "b".repeat(40);
const temporary = () => fs.mkdtempSync(path.join(os.tmpdir(), "keel-release-"));

/** Copies the files a release touches, so the real texts are tested without changing them. */
function checkout() {
  const dir = temporary();
  const files = ["package.json", ".claude-plugin", "plugins/keel/.claude-plugin", "plugins/keel-guard/.claude-plugin", "README.md", "README.it.md", "CHANGELOG.md", "docs/getting-started.en.md", "docs/getting-started.it.md", "docs/releases", "templates/package.json.tpl", "installer/template-history.json"];
  for (const file of files) fs.cpSync(path.join(ROOT, file), path.join(dir, file), { recursive: true });
  const changelog = path.join(dir, "CHANGELOG.md");
  fs.writeFileSync(changelog, fs.readFileSync(changelog, "utf8").replace(/^## \[Unreleased\]\n/mu, "## [Unreleased]\n\n### Fixed\n- Something.\n"));
  return dir;
}

/** Answers commands from a table of [pattern, stdout | { status }] and records them. */
function fakeRunner(answers) {
  const calls = [];
  const run = (command, args) => {
    const line = [command, ...args].join(" ");
    calls.push(line);
    const answer = answers.find(([pattern]) => pattern.test(line))?.[1] ?? "";
    return typeof answer === "string" ? { status: 0, stdout: answer, stderr: "" } : { status: 1, stdout: "", stderr: "failed", ...answer };
  };
  return { run, calls };
}

describe("release prepare", () => {
  it("moves every version to the new release", () => {
    const dir = checkout();
    applyChanges(dir, planPrepare(dir, "9.0.0", "2030-01-02"));
    const read = (file) => fs.readFileSync(path.join(dir, file), "utf8");
    for (const file of ["package.json", ".claude-plugin/marketplace.json", "plugins/keel/.claude-plugin/plugin.json", "plugins/keel-guard/.claude-plugin/plugin.json"]) {
      assert.match(read(file), /"version": "9\.0\.0"/, file);
      assert.ok(!read(file).includes(`"version": "${CURRENT}"`), file);
    }
    assert.match(read("README.md"), /Current release: \*\*v9\.0\.0\*\*\. \[Release notes\]\(docs\/releases\/v9\.0\.0\.en\.md\)/);
    assert.match(read("README.it.md"), /docs\/releases\/v9\.0\.0\.it\.md/);
    const { eslint } = JSON.parse(read("templates/package.json.tpl")).devDependencies;
    for (const file of ["README.md", "README.it.md", "docs/getting-started.en.md", "docs/getting-started.it.md"]) {
      assert.ok(read(file).includes(`Keel.git#v9.0.0" "eslint@${eslint}"`), file);
    }
    assert.match(read("CHANGELOG.md"), /^## \[Unreleased\]\n\n## \[9\.0\.0\] - 2030-01-02\n\n### Fixed$/mu);
  });

  it("keeps the history of the roadmap", () => {
    const dir = checkout();
    const history = (file) => fs.readFileSync(path.join(dir, file), "utf8").split("\n").filter((line) => line.startsWith("- **v"));
    const before = history("README.md");
    applyChanges(dir, planPrepare(dir, "9.0.0", "2030-01-02"));
    assert.deepEqual(history("README.md"), before);
  });

  it("creates notes to fill in, which block the publication, and keeps notes already written", () => {
    const dir = checkout();
    fs.writeFileSync(path.join(dir, "docs/releases/v9.0.0.it.md"), "# Scritte\n");
    applyChanges(dir, planPrepare(dir, "9.0.0", "2030-01-02"));
    assert.equal(fs.readFileSync(path.join(dir, "docs/releases/v9.0.0.it.md"), "utf8"), "# Scritte\n");
    assert.deepEqual(versionProblems(dir), ["docs/releases/v9.0.0.en.md still contains TODO."]);
  });

  it("rejects a version that is not newer, and a release without changes", () => {
    const dir = checkout();
    assert.throws(() => planPrepare(dir, CURRENT, "2030-01-02"), /newer than/);
    assert.throws(() => planPrepare(dir, "0.10", "2030-01-02"), /X\.Y\.Z/);
    const changelog = path.join(dir, "CHANGELOG.md");
    fs.writeFileSync(changelog, fs.readFileSync(changelog, "utf8").replace(/^## \[Unreleased\][\s\S]*?(?=^## \[\d)/mu, "## [Unreleased]\n\n"));
    assert.throws(() => planPrepare(dir, "9.0.0", "2030-01-02"), /Unreleased/);
  });

  it("finds a place left on another version", () => {
    const dir = checkout();
    assert.deepEqual(versionProblems(dir), []);
    const file = path.join(dir, "plugins/keel/.claude-plugin/plugin.json");
    fs.writeFileSync(file, fs.readFileSync(file, "utf8").replace(CURRENT, "0.0.1"));
    assert.deepEqual(versionProblems(dir), [`plugins/keel/.claude-plugin/plugin.json: found 0.0.1, expected ${CURRENT}.`]);
  });
});

/** Answers for a repository ready to publish; later entries of the caller win. */
const ready = (...overrides) => [
  ...overrides,
  [/^git rev-parse/, SHA],
  [/check-runs/, JSON.stringify([{ name: "verify", status: "completed", conclusion: "success" }, { name: "Fresh consumer smoke", status: "completed", conclusion: "success" }, { name: "gates", status: "completed", conclusion: "failure" }])],
  [/^gh api .*releases\/tags/, { stderr: "gh: Not Found (HTTP 404)" }],
];
const TAG = new RegExp(`ls-remote .*v${CURRENT.replaceAll(".", "\\.")}`, "u");
const creations = (calls) => calls.filter((call) => call.startsWith("gh release create"));

describe("release publish", () => {
  it("only says what it would do without --yes", () => {
    const { run, calls } = fakeRunner(ready());
    const { problems, done } = publish({ root: checkout(), run, yes: false });
    assert.deepEqual([problems, done], [[], false]);
    assert.deepEqual(creations(calls), []);
  });

  it("creates the tag and the release on the verified commit", () => {
    const { run, calls } = fakeRunner(ready());
    assert.equal(publish({ root: checkout(), run, yes: true }).done, true);
    assert.equal(creations(calls).length, 1);
    assert.match(creations(calls)[0], new RegExp(`v${CURRENT.replaceAll(".", "\\.")} .*--target ${SHA}`, "u"));
  });

  for (const [name, answer, problem] of [
    ["local changes", [/^git status/, " M README.md"], /uncommitted/],
    ["a commit that is not main", [/^git rev-parse origin\/main/, OTHER], /origin\/main/],
    ["a running CI", [/check-runs/, JSON.stringify([{ name: "verify", status: "in_progress", conclusion: null }])], /verify: in_progress/],
    ["a missing job", [/check-runs/, JSON.stringify([{ name: "verify", status: "completed", conclusion: "success" }])], /Fresh consumer smoke: missing/],
    ["a failed job", [/check-runs/, JSON.stringify([{ name: "other", status: "completed", conclusion: "failure" }])], /other: failure/],
    ["a tag on another commit", [TAG, `${OTHER}\trefs/tags/v${CURRENT}`], /already on/],
    ["an unreadable release", [/releases\/tags/, { stderr: "HTTP 500" }], /Cannot read/],
  ]) {
    it(`stops with ${name}`, () => {
      const { run, calls } = fakeRunner(ready(answer));
      const { problems, done } = publish({ root: checkout(), run, yes: true });
      assert.match(problems.join("\n"), problem);
      assert.equal(done, false);
      assert.deepEqual(creations(calls), []);
    });
  }

  it("finishes a publication that stopped after the tag, and does nothing when all is done", () => {
    const tagged = [TAG, `${SHA}\trefs/tags/v${CURRENT}`];
    const half = fakeRunner(ready(tagged));
    assert.equal(publish({ root: checkout(), run: half.run, yes: true }).done, true);
    assert.match(creations(half.calls)[0], /--verify-tag/);
    const complete = fakeRunner(ready(tagged, [/releases\/tags/, "{}"]));
    assert.deepEqual(publish({ root: checkout(), run: complete.run, yes: true }).problems, []);
    assert.deepEqual(creations(complete.calls), []);
  });

  it("reports a refused creation", () => {
    const { run } = fakeRunner(ready([/^gh release create/, { stderr: "HTTP 403" }]));
    assert.throws(() => publish({ root: checkout(), run, yes: true }), /HTTP 403/);
  });

  it("turns the links of the notes into links that work on the release page", () => {
    const body = releaseBody("# Title\n\nIntro\n\n## Highlights\n[a](../adr/0001.md) [b](../../CHANGELOG.md) [c](https://x.dev)\n", "1.2.3");
    assert.match(body, /^## Highlights/);
    assert.match(body, /\(https:\/\/github\.com\/simocontini\/Keel\/blob\/v1\.2\.3\/docs\/adr\/0001\.md\)/);
    assert.match(body, /blob\/v1\.2\.3\/CHANGELOG\.md\)/);
    assert.match(body, /\(https:\/\/x\.dev\)/);
  });
});

/** Minimal starter on version 1.0.0. */
function starter() {
  const dir = temporary();
  const spec = "git+https://github.com/simocontini/Keel.git#v1.0.0";
  fs.mkdirSync(path.join(dir, ".framework"));
  const files = {
    "package.json": JSON.stringify({ devDependencies: { "@keel/ai-framework": spec, eslint: "^9.0.0", typescript: "~5.9.3" } }, null, 2),
    ".framework/approved-dependencies.json": JSON.stringify({ dependencies: [{ name: "@keel/ai-framework", section: "devDependencies", spec, reason: "Use the official Keel v1.0.0 tag.", approvedBy: "@simocontini", date: "2026-01-01" }] }),
    "README.md": "[Keel v1.0.0](https://github.com/simocontini/Keel/releases/tag/v1.0.0)\nplugin 1.0.0, not 11.0.0\n",
    "AGENTS.md": "Framework v1.0.0. Use the skills.\n",
    "CHANGELOG.md": "# Changelog\n\n## [Unreleased]\n\n### Changed\n- Framework on v1.0.0.\n",
  };
  for (const [file, text] of Object.entries(files)) fs.writeFileSync(path.join(dir, file), text);
  return dir;
}

describe("release starter", () => {
  it("updates the pin, the approvals, the tools and the texts", () => {
    const changes = Object.fromEntries(starterChanges(starter(), { version: "2.0.0", date: "2030-01-02", tools: { eslint: "^10.0.0", typescript: "~5.9.3" } }).map(({ file, content }) => [file, content]));
    const manifest = JSON.parse(changes["package.json"]).devDependencies;
    assert.deepEqual(manifest, { "@keel/ai-framework": "git+https://github.com/simocontini/Keel.git#v2.0.0", eslint: "^10.0.0", typescript: "~5.9.3" });
    const approvals = JSON.parse(changes[".framework/approved-dependencies.json"]).dependencies;
    assert.deepEqual(approvals.map(({ name, spec, date }) => [name, spec, date]), [["@keel/ai-framework", manifest["@keel/ai-framework"], "2030-01-02"], ["eslint", "^10.0.0", "2030-01-02"]]);
    assert.match(approvals[0].reason, /v2\.0\.0/);
    assert.equal(changes["README.md"], "[Keel v2.0.0](https://github.com/simocontini/Keel/releases/tag/v2.0.0)\nplugin 2.0.0, not 11.0.0\n");
    assert.match(changes["AGENTS.md"], /^Framework v2\.0\.0\. Use/);
    assert.match(changes["CHANGELOG.md"], /### Changed\n- Framework on \[Keel v2\.0\.0\].*\n- Framework on v1\.0\.0\./);
  });

  /** Runner whose clone is a real starter folder. */
  const cloning = (...answers) => {
    const fake = fakeRunner([...answers, [/ls-remote --tags/, `${SHA}\trefs/tags/v2.0.0`], [/^gh api .*-X POST/, "https://github.com/x/pull/1"]]);
    const run = (command, args, options) => {
      if (args[0] === "clone") fs.cpSync(starter(), args.at(-1), { recursive: true });
      return fake.run(command, args, options);
    };
    return { run, calls: fake.calls };
  };
  const options = { version: "2.0.0", date: "2030-01-02", tools: {} };
  const outward = (calls) => calls.filter((call) => / push |-X POST/u.test(call));

  it("needs the published tag", () => {
    const { run, calls } = cloning([/ls-remote --tags/, ""]);
    assert.throws(() => updateStarter({ ...options, run, yes: true }), /does not exist/);
    assert.ok(!calls.some((call) => call.includes("clone")));
  });

  it("checks the starter in a temporary clone and publishes only with --yes", () => {
    const dry = cloning();
    updateStarter({ ...options, run: dry.run, yes: false });
    for (const expected of ["keel sync", "run typecheck", "run lint", "run test", "keel-check all"]) assert.ok(dry.calls.some((call) => call.includes(expected)), expected);
    assert.deepEqual(outward(dry.calls), []);
    const real = cloning([/^pnpm exec keel sync$/, "updated a.md\n\nFrom 1.0.0 to 2.0.0. To do by hand, in this order:\n\nA step.\n"]);
    assert.equal(updateStarter({ ...options, run: real.run, yes: true }).url, "https://github.com/x/pull/1");
    assert.equal(outward(real.calls).length, 2);
    assert.match(outward(real.calls)[1], /draft=true/);
    assert.match(outward(real.calls)[1], /From 1\.0\.0 to 2\.0\.0[\s\S]*A step\./);
    assert.doesNotMatch(outward(real.calls)[1], /updated a\.md/);
  });

  it("does not push a starter that fails its checks", () => {
    const { run, calls } = cloning([/run lint/, { stderr: "lint failed" }]);
    assert.throws(() => updateStarter({ ...options, run, yes: true }), /run lint/);
    assert.deepEqual(outward(calls), []);
  });

  it("opens only the pull request when the branch is already there, and nothing when both are", () => {
    const branch = [/ls-remote --heads/, `${SHA}\trefs/heads/chore/keel-v2.0.0`];
    const half = cloning(branch, [/pulls\?/, ""]);
    updateStarter({ ...options, run: half.run, yes: true });
    assert.equal(outward(half.calls).length, 1);
    const complete = cloning(branch, [/pulls\?/, "https://github.com/x/pull/1"]);
    assert.equal(updateStarter({ ...options, run: complete.run, yes: true }).url, "https://github.com/x/pull/1");
    assert.deepEqual(outward(complete.calls), []);
  });
});

describe("release verify", () => {
  /** Simulates the two public installs, which leave the given versions on disk. */
  const installing = (installed, pinned) => (command, args, { cwd }) => {
    if (args[0] === "add") {
      fs.mkdirSync(path.join(cwd, "node_modules/@keel/ai-framework"), { recursive: true });
      fs.writeFileSync(path.join(cwd, "node_modules/@keel/ai-framework/package.json"), JSON.stringify({ version: installed }));
    }
    if (args.at(-1) === "new") {
      fs.mkdirSync(path.join(cwd, ".claude"));
      fs.writeFileSync(path.join(cwd, ".claude/settings.json"), JSON.stringify({ extraKnownMarketplaces: { keel: { source: { ref: `v${pinned}` } } } }));
      fs.writeFileSync(path.join(cwd, "package.json"), JSON.stringify({ devDependencies: { "@keel/ai-framework": `git+https://github.com/simocontini/Keel.git#v${pinned}` } }));
    }
    return { status: 0, stdout: "", stderr: "" };
  };

  it("accepts a release that the public commands install", () => {
    assert.deepEqual(verifyPublicInstall({ root: ROOT, version: CURRENT, run: installing(CURRENT, CURRENT) }), []);
  });

  it("reports the wrong package and a starter left behind", () => {
    const problems = verifyPublicInstall({ root: ROOT, version: CURRENT, run: installing("0.0.1", "0.0.2") }).join("\n");
    assert.match(problems, /installs 0\.0\.1/);
    assert.match(problems, /starter.*v0\.0\.2/i);
  });
});
