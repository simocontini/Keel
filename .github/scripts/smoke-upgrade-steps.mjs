#!/usr/bin/env node
/**
 * Does what `keel sync` asks after an upgrade, reading it from the printed text, as a person would.
 * Usage, from the product: node smoke-upgrade-steps.mjs <file with the output of keel sync>
 */
import fs from "node:fs";

const PACKAGE = "@keel/ai-framework";
const APPROVALS = ".framework/approved-dependencies.json";

const steps = fs.readFileSync(process.argv[2], "utf8");
const readJson = (file) => JSON.parse(fs.readFileSync(file, "utf8"));
const writeJson = (file, value) => fs.writeFileSync(file, `${JSON.stringify(value, null, 2)}\n`);

/**
 * Records a dependency of the root manifest as approved.
 * @param {string} name package name
 * @param {string} spec declared range
 */
function approve(name, spec) {
  const approvals = readJson(APPROVALS);
  const entry = { name, section: "devDependencies", spec, reason: "Upgrade test.", approvedBy: "Keel CI", date: new Date().toISOString().slice(0, 10) };
  writeJson(APPROVALS, { ...approvals, dependencies: [...approvals.dependencies.filter((item) => item.name !== name), entry] });
}

const frameworkSpec = /with the spec "([^"]+)"/u.exec(steps)?.[1];
if (frameworkSpec) approve(PACKAGE, frameworkSpec);

const eslint = /pnpm add -Dw? eslint@(\S+?)`/u.exec(steps)?.[1];
if (eslint) {
  const manifest = readJson("package.json");
  writeJson("package.json", { ...manifest, devDependencies: { ...manifest.devDependencies, eslint } });
  approve("eslint", eslint);
}
console.log(`Followed: approval ${frameworkSpec ?? "not asked"}, ESLint ${eslint ?? "not asked"}.`);
