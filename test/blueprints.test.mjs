import assert from "node:assert/strict";
import { execFileSync, spawnSync } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { describe, it } from "node:test";
import { ESLint } from "eslint";
import { DEFAULT_CONFIG } from "../checks/index.mjs";
import { checkWorkflow, parseWorkflow } from "../checks/ci-policy.mjs";
import { BLUEPRINTS, FRAMEWORK_ROOT, install, listBlueprints, readLock, verify } from "../installer/index.mjs";
import { createConfig } from "../eslint/index.mjs";
import { decideBash } from "../plugins/keel-guard/scripts/policy.mjs";

const BIN = path.join(FRAMEWORK_ROOT, "bin/keel.mjs");

/**
 * Creates an empty project directory with a package.json.
 * @returns {string}
 */
function createProject() {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "keel-bp-"));
  fs.writeFileSync(path.join(dir, "package.json"), JSON.stringify({ name: "demo-app" }));
  return dir;
}

const exists = (dir, file) => fs.existsSync(path.join(dir, file));

describe("blueprints", () => {
  it("lists every blueprint with a description", () => {
    assert.deepEqual(BLUEPRINTS, ["ci-contract-db", "devcontainer", "iac-adr", "keel-admin-ui", "mutation-testing", "ts-fullstack-skeleton", "web-vite-shadcn"]);
    for (const { description } of listBlueprints()) assert.ok(description.length > 20);
  });

  it("installs optional tooling and leaves the product directories empty of source files", () => {
    const dir = createProject();
    install(dir, { blueprints: ["devcontainer", "ts-fullstack-skeleton"] });
    assert.ok(exists(dir, ".devcontainer/devcontainer.json"));
    assert.deepEqual(fs.readdirSync(path.join(dir, "apps/api/src/domain")), ["README.md"]);
    assert.deepEqual(fs.readdirSync(path.join(dir, "packages/domain-shared")), ["README.md"]);
    assert.ok(!exists(dir, "apps/api/package.json"));
    // the existing root package.json is project-owned: never overwritten without --force
    assert.equal(JSON.parse(fs.readFileSync(path.join(dir, "package.json"), "utf8")).name, "demo-app");
    assert.deepEqual(readLock(dir).blueprints, ["devcontainer", "ts-fullstack-skeleton"]);
    assert.deepEqual(verify(dir), []);
  });

  it("rejects unknown blueprints", () => {
    assert.throws(() => install(createProject(), { blueprints: ["kubernetes"] }), /Unknown blueprint/);
  });

  it("adds blueprints to an installed project through the CLI", () => {
    const dir = createProject();
    execFileSync("node", [BIN, "init", "--tools", "claude"], { cwd: dir });
    execFileSync("node", [BIN, "add", "iac-adr"], { cwd: dir });
    assert.ok(exists(dir, "docs/adr/0001-production-platform.md"));
    assert.deepEqual(readLock(dir).blueprints, ["iac-adr"]);
    assert.deepEqual(readLock(dir).tools, ["claude"]);
    assert.match(execFileSync("node", [BIN, "blueprints"], { encoding: "utf8" }), /ts-fullstack-skeleton/);
  });

  it("creates every profile directory with a one-line README and installs no Notes source", () => {
    const dir = createProject();
    execFileSync(process.execPath, [BIN, "init"], { cwd: dir });
    const leaves = [
      "apps/api/src/routes", "apps/api/src/middleware", "apps/api/src/services", "apps/api/src/domain",
      "apps/api/src/repositories", "apps/api/src/config", "apps/web/src/app", "apps/web/src/features",
      "apps/web/src/shared/ui", "apps/web/src/shared/api", "apps/web/src/shared/lib",
      "packages/api-spec", "packages/contracts", "packages/domain-shared", "packages/db",
      "docs/features", "docs/adr", "docs/api",
    ];
    for (const directory of leaves) {
      const expected = directory === "docs/features" ? ["README.md", "_template.md"] : ["README.md"];
      assert.deepEqual(fs.readdirSync(path.join(dir, directory)).sort(), expected, directory);
      assert.match(fs.readFileSync(path.join(dir, directory, "README.md"), "utf8"), /^[^\n]+\n$/);
    }
    assert.ok(exists(dir, "tsconfig.json"));
    assert.deepEqual(verify(dir), []);
  });

  it("reports missing and unexpected layers without replacing product files on sync", () => {
    const dir = createProject();
    const status = () => spawnSync(process.execPath, [BIN, "status"], { cwd: dir, encoding: "utf8" });
    install(dir, { blueprints: ["ts-fullstack-skeleton"] });
    const product = path.join(dir, "apps/api/src/routes/product.ts");
    const retiredExample = path.join(dir, "apps/api/src/routes/notes.ts");
    fs.writeFileSync(product, "export const component = 42;\n");
    fs.writeFileSync(retiredExample, "old sample\n");
    fs.unlinkSync(retiredExample);
    fs.mkdirSync(path.join(dir, "apps/api/src/logic"));
    assert.equal(status().status, 0);
    assert.match(status().stdout, /Unexpected layer apps\/api\/src\/logic/);
    fs.unlinkSync(path.join(dir, "packages/contracts/README.md"));
    fs.rmdirSync(path.join(dir, "packages/contracts"));
    assert.equal(status().status, 1);
    assert.match(status().stdout, /Missing directory packages\/contracts/);
    execFileSync(process.execPath, [BIN, "sync"], { cwd: dir });
    assert.ok(!exists(dir, "packages/contracts"));
    assert.ok(!fs.existsSync(retiredExample));
    assert.equal(fs.readFileSync(product, "utf8"), "export const component = 42;\n");
  });

  it("merges an existing manifest without overwriting conflicting values, even with force", () => {
    const dir = createProject();
    const root = path.join(dir, "package.json");
    const existing = {
      name: "@team/demo-app",
      packageManager: "pnpm@10.27.0",
      scripts: { lint: "eslint apps", preview: "node preview.mjs" },
      engines: { pnpm: ">=10" },
      devDependencies: { "@keel/ai-framework": "file:./framework.tgz", typescript: "~5.9.3" },
    };
    fs.writeFileSync(root, JSON.stringify(existing));
    const args = [BIN, "init", "--blueprints", "ts-fullstack-skeleton", "--force"];
    const preview = spawnSync(process.execPath, [...args, "--dry-run"], { cwd: dir, encoding: "utf8" });
    assert.equal(preview.status, 0, preview.stderr);
    assert.match(preview.stderr, /package\.json.*scripts\.lint/);
    assert.deepEqual(JSON.parse(fs.readFileSync(root, "utf8")), existing);

    const result = spawnSync(process.execPath, args, { cwd: dir, encoding: "utf8" });
    assert.equal(result.status, 0, result.stderr);
    assert.match(result.stderr, /package\.json.*packageManager/);
    assert.match(result.stderr, /package\.json.*devDependencies\.@keel\/ai-framework/);
    const merged = JSON.parse(fs.readFileSync(root, "utf8"));
    assert.equal(merged.name, existing.name);
    assert.equal(merged.packageManager, existing.packageManager);
    assert.equal(Object.hasOwn(merged, "type"), false);
    assert.equal(merged.scripts.lint, existing.scripts.lint);
    assert.equal(merged.scripts.preview, existing.scripts.preview);
    assert.match(merged.scripts.typecheck, /tsc/);
    assert.deepEqual(merged.engines, { pnpm: ">=10", node: ">=22.18" });
    assert.equal(merged.devDependencies["@keel/ai-framework"], "file:./framework.tgz");
    assert.match(merged.devDependencies.eslint, /10\./);
    assert.ok(!exists(dir, "apps/api/package.json"));
  });

  it("derives a usable package name when the empty project directory has spaces", () => {
    const dir = path.join(createProject(), "Example App");
    fs.mkdirSync(dir);
    install(dir, { blueprints: ["ts-fullstack-skeleton"] });
    const root = JSON.parse(fs.readFileSync(path.join(dir, "package.json"), "utf8"));
    assert.equal(root.name, "example-app");
  });

  it("has no pending migrations in a checkout with no sample migration", () => {
    const dir = createProject();
    const runner = "packages/db/src/migrate.ts";
    fs.mkdirSync(path.join(dir, path.dirname(runner)), { recursive: true });
    fs.copyFileSync(path.join(FRAMEWORK_ROOT, "examples/notes", runner), path.join(dir, runner));
    const result = spawnSync(process.execPath, [runner], {
      cwd: dir,
      env: { ...process.env, DATABASE_URL: "postgresql://127.0.0.1:1/unused" },
      encoding: "utf8",
    });
    assert.equal(result.status, 0, result.stderr);
    assert.match(result.stderr, /No pending migrations/);
  });

  it("ships CI workflows that pass the ci-policy gate with the template pins", () => {
    const pins = JSON.parse(fs.readFileSync(path.join(FRAMEWORK_ROOT, "templates/framework/action-pins.json"), "utf8"));
    const file = path.join(FRAMEWORK_ROOT, "blueprints/ci-contract-db/files/.github/workflows/contract-and-db.yml");
    const workflow = parseWorkflow(fs.readFileSync(file, "utf8"));
    assert.deepEqual(checkWorkflow(workflow, { pins, allowedEvents: DEFAULT_CONFIG.ci.allowedEvents }, "contract-and-db.yml"), []);
  });

  it("keeps the repository example clean under the typed preset", async () => {
    const cwd = path.join(FRAMEWORK_ROOT, "examples/notes");
    const eslint = new ESLint({ cwd, overrideConfigFile: true, overrideConfig: createConfig({ typed: true, tsconfigRootDir: cwd }) });
    const results = await eslint.lintFiles(["**/*.{ts,tsx}"]);
    assert.ok(results.length >= 15, `linted ${results.length} files`);
    const messages = results.flatMap((result) => result.messages.map((message) => (
      `${path.relative(cwd, result.filePath)}:${message.line ?? 0} ${message.ruleId ?? message.message}`
    )));
    assert.deepEqual(messages, []);
  });

  it("asks before infrastructure changes from a session (INF-5)", () => {
    for (const command of ["terraform apply", "tofu destroy -auto-approve", "pulumi up --yes", "kubectl delete ns prod"]) {
      assert.equal(decideBash(command)?.decision, "ask", command);
    }
    assert.equal(decideBash("terraform plan"), null);
  });
});
