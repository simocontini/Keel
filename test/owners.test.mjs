import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { describe, it } from "node:test";
import { bootstrapProject } from "../installer/bootstrap.mjs";
import { STARTER_NAME } from "../installer/diagnosis.mjs";
import { readProjectSettings } from "../installer/project.mjs";

const BIN = path.resolve(import.meta.dirname, "../bin/keel.mjs");
const FILE = ".github/CODEOWNERS";
const ANSWERS = { name: "Demo", summary: "Demo product." };
const STARTER_OWNERS = "/.framework/ @simocontini\n**/package.json @simocontini\n/docs/ @simocontini-docs @acme/writers\n";

/** Creates a copy of the starter, whose CODEOWNERS names the starter's maintainer. */
function createStarter() {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "keel-owners-"));
  fs.writeFileSync(path.join(dir, "package.json"), JSON.stringify({ name: STARTER_NAME, private: true }));
  fs.mkdirSync(path.join(dir, ".github"));
  fs.writeFileSync(path.join(dir, FILE), STARTER_OWNERS);
  return dir;
}

const owners = (dir) => fs.readFileSync(path.join(dir, FILE), "utf8");
const status = (dir) => spawnSync(process.execPath, [BIN, "status"], { cwd: dir, encoding: "utf8" }).stderr;

describe("code owners of a product", () => {
  it("replaces the starter's maintainer with the product's owner and keeps other handles", () => {
    const dir = createStarter();
    bootstrapProject(dir, { ...ANSWERS, owner: "@octocat" });
    assert.equal(owners(dir), "/.framework/ @octocat\n**/package.json @octocat\n/docs/ @simocontini-docs @acme/writers\n");
    assert.equal(readProjectSettings(dir).owner, "@octocat");
    assert.doesNotMatch(status(dir), /CODEOWNERS/);
  });

  it("fills the placeholder of a project that did not start from the starter", () => {
    const dir = createStarter();
    fs.rmSync(path.join(dir, FILE));
    bootstrapProject(dir, { ...ANSWERS, owner: "acme/tech-leads" });
    assert.match(owners(dir), /^\/\.framework\/ +@acme\/tech-leads$/m);
    assert.doesNotMatch(owners(dir), /@OWNER/);
  });

  it("never leaves the starter's maintainer and reports the missing owner", () => {
    const dir = createStarter();
    bootstrapProject(dir, ANSWERS);
    assert.doesNotMatch(owners(dir), /@simocontini(?:\s|$)/);
    assert.match(status(dir), /CODEOWNERS still has the placeholder @OWNER\/tech-leads/);
  });

  it("reports a product bootstrapped earlier that still names the starter's maintainer", () => {
    const dir = createStarter();
    bootstrapProject(dir, { ...ANSWERS, owner: "@octocat" });
    fs.writeFileSync(path.join(dir, FILE), STARTER_OWNERS);
    assert.match(status(dir), /CODEOWNERS still names @simocontini/);
  });

  it("accepts the starter's maintainer as the owner of their own product", () => {
    const dir = createStarter();
    bootstrapProject(dir, { ...ANSWERS, owner: "simocontini" });
    assert.match(owners(dir), /@simocontini\n/);
    assert.doesNotMatch(status(dir), /CODEOWNERS/);
  });

  it("changes the owner again with a forced bootstrap", () => {
    const dir = createStarter();
    bootstrapProject(dir, { ...ANSWERS, owner: "@octocat" });
    bootstrapProject(dir, { ...ANSWERS, owner: "@acme/core", force: true });
    assert.match(owners(dir), /^\/\.framework\/ @acme\/core$/m);
  });

  it("keeps the recorded owner when a forced bootstrap does not name one", () => {
    const dir = createStarter();
    bootstrapProject(dir, { ...ANSWERS, owner: "@octocat" });
    bootstrapProject(dir, { ...ANSWERS, force: true });
    assert.equal(readProjectSettings(dir).owner, "@octocat");
    assert.match(owners(dir), /@octocat/);
  });

  it("rejects an invalid handle and writes nothing on a dry run", () => {
    const dir = createStarter();
    for (const owner of ["two words", "@a/b/c", "@-x", "*"]) assert.throws(() => bootstrapProject(dir, { ...ANSWERS, owner }), /owner must be/);
    bootstrapProject(dir, { ...ANSWERS, owner: "@octocat" }, { dryRun: true });
    assert.equal(owners(dir), STARTER_OWNERS);
  });

  it("takes the owner from the command line", () => {
    const dir = createStarter();
    const result = spawnSync(process.execPath, [BIN, "bootstrap", "--name", "Demo", "--summary", "Demo.", "--owner", "octocat"], { cwd: dir, encoding: "utf8" });
    assert.equal(result.status, 0, result.stderr);
    assert.match(result.stdout, /updated +\.github\/CODEOWNERS/);
    assert.match(owners(dir), /@octocat/);
  });
});
