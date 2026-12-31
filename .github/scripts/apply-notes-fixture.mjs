import fs from "node:fs";
import path from "node:path";
import { listFiles, writeText } from "../../installer/files.mjs";

const SETTINGS_FILES = new Set(["eslint.config.mjs.tpl", "pnpm-workspace.yaml", "tsconfig.base.json", "tsconfig.json"]);
const TEST_FILE = /\.(?:test|spec)\.[jt]sx?$/u;
const SPEC = "packages/api-spec/openapi.yaml";

const fixtureStage = {
  tooling: (file) => file.endsWith("/package.json.tpl") || SETTINGS_FILES.has(file),
  spec: (file) => file.startsWith("docs/features/"),
  contract: (file) => file === SPEC,
  tests: (file) => TEST_FILE.test(file) || file.startsWith("scripts/"),
  implementation: (file) => /^(?:apps|packages)\//u.test(file) &&
    file !== SPEC && !file.endsWith(".tpl") && !TEST_FILE.test(file),
  docs: (file) => file.startsWith("docs/api/"),
};

function readJson(directory, file) {
  return JSON.parse(fs.readFileSync(path.join(directory, file), "utf8"));
}

function writeJson(directory, file, value) {
  writeText(path.join(directory, file), `${JSON.stringify(value, null, 2)}\n`);
}

function prepareTooling(source, consumer) {
  const current = readJson(consumer, "package.json");
  const template = readJson(source, "package.json.tpl");
  writeJson(consumer, "package.json", {
    ...template,
    ...current,
    scripts: { ...template.scripts, ...current.scripts },
    devDependencies: { ...template.devDependencies, ...current.devDependencies },
  });

  const configFile = ".framework/config.json";
  const config = readJson(consumer, configFile);
  config.tests = { ...config.tests, mappings: readJson(source, "test-mappings.json") };
  writeJson(consumer, configFile, config);
}

function fixtureFiles(source, match) {
  const ignored = [".framework", "coverage", "generated", "node_modules"];
  return listFiles(source).filter((file) => !file.split("/").some((part) => ignored.includes(part)) && match(file));
}

const [source, consumer, stage] = process.argv.slice(2);
if (!source || !consumer || !Object.hasOwn(fixtureStage, stage)) {
  throw new Error("Usage: apply-notes-fixture.mjs <fixture> <consumer> <tooling|spec|contract|tests|implementation|docs>");
}
for (const file of fixtureFiles(source, fixtureStage[stage])) {
  const target = file.replace(/\.tpl$/u, "");
  writeText(path.join(consumer, target), fs.readFileSync(path.join(source, file), "utf8"));
}
if (stage === "tooling") prepareTooling(source, consumer);
