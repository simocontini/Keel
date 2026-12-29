import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { describe, it } from "node:test";
import { bootstrapProject } from "../installer/bootstrap.mjs";
import { verify } from "../installer/index.mjs";

const ROOT = path.resolve(import.meta.dirname, "..");
const read = (...parts) => fs.readFileSync(path.join(...parts), "utf8");
const PRIMITIVES = "apps/web/src/shared/ui/primitives";

describe("licence", () => {
  it("publishes the framework and its plugins under MIT", () => {
    assert.match(read(ROOT, "LICENSE"), /^MIT License\n\nCopyright \(c\) 2026 /);
    for (const file of ["package.json", "plugins/keel/.claude-plugin/plugin.json", "plugins/keel-guard/.claude-plugin/plugin.json"]) {
      assert.equal(JSON.parse(read(ROOT, file)).license, "MIT", file);
    }
    for (const plugin of ["keel", "keel-guard"]) assert.equal(read(ROOT, "plugins", plugin, "LICENSE"), read(ROOT, "LICENSE"));
  });

  it("carries the notices into a product without licensing the product itself", () => {
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), "keel-licence-"));
    fs.writeFileSync(path.join(dir, "package.json"), JSON.stringify({ name: "demo", private: true }));
    bootstrapProject(dir, { name: "Demo", summary: "Demo product." });
    assert.equal(read(dir, ".framework/LICENSE"), read(ROOT, "LICENSE"));
    assert.match(read(dir, PRIMITIVES, "NOTICE.md"), /Copyright \(c\) 2023 shadcn/);
    assert.equal(fs.existsSync(path.join(dir, "LICENSE")), false);
    assert.equal(JSON.parse(read(dir, "package.json")).license, undefined);
    assert.deepEqual(verify(dir), []);
  });
});
