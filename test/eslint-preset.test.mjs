import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { describe, it } from "node:test";
import { ESLint } from "eslint";
import { createConfig } from "../eslint/index.mjs";
import { findInvalidSegment } from "../eslint/rules/filename-case.mjs";

const ROOT = path.resolve(import.meta.dirname, "fixtures-virtual");
const eslint = new ESLint({ cwd: ROOT, overrideConfigFile: true, overrideConfig: createConfig() });
const layerRule = "keel/layer-imports";

/**
 * Lints a snippet as if it lived at `relativePath` and returns the rule ids reported.
 * @param {string} relativePath virtual path inside the project
 * @param {string} code source text
 * @returns {Promise<string[]>}
 */
async function ruleIds(relativePath, code) {
  const [result] = await eslint.lintText(code, { filePath: path.join(ROOT, relativePath) });
  return result.messages.map((message) => message.ruleId ?? message.message);
}

const layers = {
  routes: "apps/api/src/routes/example.ts",
  middlewares: "apps/api/src/middlewares/example.ts",
  services: "apps/api/src/services/example.ts",
  apiDomain: "apps/api/src/domain/example.ts",
  repositories: "apps/api/src/repositories/example.ts",
  config: "apps/api/src/config/example.ts",
  app: "apps/web/src/app/example.ts",
  featureDomain: "apps/web/src/features/notes/domain/example.ts",
  hooks: "apps/web/src/features/notes/hooks/example.ts",
  components: "apps/web/src/features/notes/components/Example.tsx",
  page: "apps/web/src/features/notes/ExamplePage.tsx",
  sharedApi: "apps/web/src/shared/api/example.ts",
  sharedUi: "apps/web/src/shared/ui/example.ts",
  sharedLib: "apps/web/src/shared/lib/example.ts",
  domainShared: "packages/domain-shared/src/example.ts",
  db: "packages/db/src/example.ts",
  contracts: "packages/contracts/src/example.ts",
  apiSpec: "packages/api-spec/src/example.ts",
};

const allowedRuntime = {
  routes: ["middlewares", "services", "apiDomain", "contracts"],
  middlewares: ["config", "apiDomain", "contracts"],
  services: ["repositories", "apiDomain", "domainShared"],
  apiDomain: ["domainShared"],
  repositories: ["apiDomain", "config", "db"],
  config: [],
  app: ["featureDomain", "hooks", "components", "page", "sharedUi", "sharedLib"],
  featureDomain: ["domainShared", "sharedLib"],
  hooks: ["featureDomain", "sharedApi", "sharedLib", "contracts"],
  components: ["sharedUi", "sharedLib"],
  page: ["hooks", "components", "sharedUi", "sharedLib"],
  sharedApi: ["contracts", "sharedLib"],
  sharedUi: ["sharedLib"],
  sharedLib: ["domainShared"],
  domainShared: [],
  db: [],
  contracts: [],
  apiSpec: [],
};

/**
 * Creates a relative specifier between two virtual files.
 * @param {string} source importing project path
 * @param {string} target imported project path
 * @returns {string} import specifier
 */
function relativeImport(source, target) {
  const relative = path.posix.relative(path.posix.dirname(source), target);
  return relative.startsWith(".") ? relative : `./${relative}`;
}

describe("canonical layer imports", () => {
  for (const [source, sourceFile] of Object.entries(layers)) {
    it(`enforces all runtime edges from ${source}`, async () => {
      const targets = Object.entries(layers).map(([layer, file]) => {
        const peer = path.posix.join(path.posix.dirname(file), `peer-${path.posix.basename(file)}`);
        return [layer, file === sourceFile ? peer : file];
      });
      const code = targets.map(([, target]) => `import ${JSON.stringify(relativeImport(sourceFile, target))};`).join("\n");
      const [result] = await eslint.lintText(code, { filePath: path.join(ROOT, sourceFile) });
      const denied = result.messages.filter(({ ruleId }) => ruleId === layerRule).map(({ line }) => targets[line - 1][0]);
      const expected = Object.keys(layers).filter((target) => target !== source && !allowedRuntime[source].includes(target));
      assert.deepEqual(denied, expected, result.messages.map(({ message }) => message).join("\n"));
    });
  }

  it("allows component domain types and frontend contract types", async () => {
    const contracts = 'import type { Note } from "@keel-example/contracts";\nexport type Response = Note;';
    const domain = 'import type { Note } from "../domain/example";\nexport type Props = Note;';
    for (const source of [layers.featureDomain, layers.page, layers.components]) {
      assert.ok(!(await ruleIds(source, contracts)).includes(layerRule), source);
    }
    assert.ok(!(await ruleIds(layers.components, domain)).includes(layerRule));
  });

  it("keeps package type imports independent of apps", async () => {
    const contracts = 'import type { Note } from "@keel-example/contracts";\nexport type Response = Note;';
    const app = 'import type { App } from "@keel-example/web/app/example";\nexport type Response = App;';
    assert.ok(!(await ruleIds(layers.db, contracts)).includes(layerRule));
    assert.ok((await ruleIds(layers.contracts, app)).includes(layerRule));
  });

  it("resolves scoped workspace and local path imports", async () => {
    const webImports = 'import "@/shared/api/client";\nimport "~/shared/api/client";\nimport "@keel-example/contracts";';
    assert.equal((await ruleIds(layers.components, webImports)).filter((id) => id === layerRule).length, 3);
    const apiImports = 'import "@keel-example/api/repositories/notes";\nimport "@/repositories/notes";';
    assert.equal((await ruleIds(layers.routes, apiImports)).filter((id) => id === layerRule).length, 2);
  });

  it("resolves TypeScript paths aliases to their actual layers", async (test) => {
    const cwd = fs.mkdtempSync(path.join(os.tmpdir(), "keel-layer-alias-"));
    test.after(() => fs.rmSync(cwd, { force: true, recursive: true }));
    const files = {
      "tsconfig.json": JSON.stringify({
        compilerOptions: { module: "ESNext", moduleResolution: "Bundler", paths: { "#storage": [`./${layers.repositories}`] } },
        include: ["apps/**/*.ts"],
      }),
      [layers.routes]: 'import "#storage";',
      [layers.repositories]: "export const value = 1;",
    };
    for (const [file, contents] of Object.entries(files)) {
      fs.mkdirSync(path.dirname(path.join(cwd, file)), { recursive: true });
      fs.writeFileSync(path.join(cwd, file), contents);
    }
    const configured = new ESLint({ cwd, overrideConfigFile: true, overrideConfig: createConfig({ typed: true, tsconfigRootDir: cwd }) });
    const [result] = await configured.lintFiles([layers.routes]);
    assert.ok(result.messages.some(({ ruleId }) => ruleId === layerRule), JSON.stringify(result.messages));
  });

  it("only lets a page compose hooks and components of its own feature", async () => {
    const code = 'import "./hooks/example";\nimport "../other-feature/hooks/example";\nimport "../other-feature/components/Example";';
    assert.equal((await ruleIds(layers.page, code)).filter((id) => id === layerRule).length, 2);
  });

  it("allows route tests to assemble repositories without changing production route imports", async () => {
    const code = 'import "../repositories/example";';
    assert.ok(!(await ruleIds("apps/api/src/routes/example.test.ts", code)).includes(layerRule));
    assert.ok(!(await ruleIds("apps/api/src/routes/example.spec.ts", code)).includes(layerRule));
    assert.ok((await ruleIds(layers.routes, code)).includes(layerRule));
  });

  it("checks re-exports and literal dynamic imports", async () => {
    const code = 'export * from "../repositories/example";\nvoid import("../repositories/example");\nrequire("../repositories/example");';
    assert.equal((await ruleIds(layers.routes, code)).filter((id) => id === layerRule).length, 3);
  });

  it("protects generic layers outside the canonical layout", async () => {
    const code = 'import "../repositories/example";';
    for (const file of ["src/routes/example.ts", "apps/api/src/extension/routes/example.ts"]) {
      const ids = await ruleIds(file, code);
      assert.ok(ids.includes("@typescript-eslint/no-restricted-imports"), file);
      assert.ok(!ids.includes(layerRule), file);
    }
  });

  it("only reads application environment variables in configuration", async () => {
    const nodeEnv = 'String(process.env.MODE);\nString(globalThis.process["env"].MODE);\nconst { env } = process;\nString(env.MODE);';
    const webEnv = 'String(import.meta.env.MODE);';
    const envRule = "keel/config-env";
    assert.equal((await ruleIds(layers.services, nodeEnv)).filter((id) => id === envRule).length, 3);
    assert.ok(!(await ruleIds(layers.config, nodeEnv)).includes(envRule));
    assert.ok((await ruleIds(layers.app, webEnv)).includes(envRule));
  });
});

const deeplyNested = `
/** Classifies a value. */
export function classify(a: number, b: number) {
  if (a > 0) { if (b > 0) { if (a > b) { if (a > 10) { return 1; } } } }
  for (const x of [a, b]) { if (x) { while (x > 0) { if (x % 2) { return 2; } else if (x % 3) { return 3; } else { return 4; } } } }
  return a && b || a ? (b ? 5 : 6) : 7;
}`;

describe("eslint preset", () => {
  it("accepts a clean domain module", async () => {
    const code = `/** Sums durations in milliseconds. */\nexport function sumDurations(items: { durationMs: number }[]): number {\n  return items.reduce((total, item) => total + item.durationMs, 0);\n}\n`;
    assert.deepEqual(await ruleIds("apps/web/src/features/notes/domain/note-stats.ts", code), []);
  });

  it("blocks cognitive complexity and nesting", async () => {
    const ids = await ruleIds("src/lib/classify.ts", deeplyNested);
    assert.ok(ids.includes("keel/cognitive-complexity"), ids.join());
    assert.ok(ids.includes("max-depth"), ids.join());
  });

  it("requires JSDoc on exported functions outside tests", async () => {
    const code = "export const formatSeconds = (durationMs: number): string => (durationMs / 1000).toFixed(2);\n";
    assert.deepEqual(await ruleIds("src/lib/format-seconds.ts", code), ["keel/require-doc-comment"]);
    assert.deepEqual(await ruleIds("src/lib/format-seconds.test.ts", code), []);
  });

  it("enforces file and identifier naming", async () => {
    const code = "/** Doc. */\nexport function Do_thing(): void {}\n";
    const ids = await ruleIds("src/lib/myHelper.ts", code);
    assert.ok(ids.includes("keel/filename-case"), ids.join());
    assert.ok(ids.includes("@typescript-eslint/naming-convention"), ids.join());
  });

  it("forbids React, ORM and browser globals in domain code", async () => {
    const code = `import { useState } from "react";\nimport { eq } from "drizzle-orm";\n/** Doc. */\nexport function readToken(): string | null {\n  return localStorage.getItem("t") ?? String(useState ?? eq);\n}\n`;
    const ids = await ruleIds("apps/web/src/features/auth/domain/token.ts", code);
    assert.equal(ids.filter((id) => id === "@typescript-eslint/no-restricted-imports").length, 2, ids.join());
    assert.ok(ids.includes("no-restricted-globals"), ids.join());
  });

  it("forbids data fetching in components and repositories in routes", async () => {
    const component = `import { useQuery } from "@tanstack/react-query";\nexport function NoteList() { return useQuery; }\n`;
    assert.ok((await ruleIds("apps/web/src/features/notes/components/NoteList.tsx", component)).includes("@typescript-eslint/no-restricted-imports"));
    const route = `import { findNote } from "../repositories/note-repository";\n/** Doc. */\nexport function handler() { return findNote; }\n`;
    assert.ok((await ruleIds("apps/api/src/routes/notes.ts", route)).includes(layerRule));
  });

  it("keeps the transport in shared/api out of feature components and domain modules", async () => {
    const component = 'import { getJson } from "../../../shared/api/client.ts";\nexport function NoteList() { return getJson; }\n';
    const domain = 'import { getJson } from "../../../shared/api/client.ts";\n/** Doc. */\nexport function listNotes() { return getJson; }\n';
    assert.ok((await ruleIds("apps/web/src/features/notes/components/NoteList.tsx", component)).includes(layerRule));
    assert.ok((await ruleIds("apps/web/src/features/notes/domain/list-notes.ts", domain)).includes(layerRule));
  });

  it("forbids HTTP frameworks in services", async () => {
    const code = `import type { Request } from "express";\n/** Doc. */\nexport function createNote(req: Request) { return req; }\n`;
    assert.ok((await ruleIds("apps/api/src/services/note-service.ts", code)).includes("@typescript-eslint/no-restricted-imports"));
  });

  it("allows type-only imports across layers and the == null idiom", async () => {
    const component = `import type { Note } from "@workspace/contracts";
import type { QueryKey } from "@tanstack/react-query";
export function NoteRow(props: { note: Note; queryKey: QueryKey }) { return props.note.id == null ? null : props.queryKey; }
`;
    assert.deepEqual(await ruleIds("apps/web/src/features/notes/components/NoteRow.tsx", component), []);
  });

  it("forbids any and eval", async () => {
    const code = `/** Doc. */\nexport function run(input: any) { return eval(input); }\n`;
    const ids = await ruleIds("src/lib/run.ts", code);
    assert.ok(ids.includes("@typescript-eslint/no-explicit-any"));
    assert.ok(ids.includes("no-eval"));
  });
});

describe("UI primitives (UI-1)", () => {
  const restricted = "@typescript-eslint/no-restricted-imports";
  const code = 'import { Slot } from "radix-ui";\nimport { Button } from "../../../shared/ui/primitives/button.tsx";\nexport function Example() { return [Slot, Button]; }\n';

  it("keeps primitives out of features, pages and app wiring", async () => {
    for (const file of [layers.components, layers.page, "apps/web/src/app/App.tsx", "apps/web/src/features/notes/hooks/useExample.tsx"]) {
      const ids = await ruleIds(file, code);
      assert.equal(ids.filter((id) => id === restricted).length, 2, `${file}: ${ids.join()}`);
    }
  });

  it("lets shared/ui wrap primitives", async () => {
    const wrapper = 'import { Slot } from "radix-ui";\nimport { Button } from "./primitives/button.tsx";\nexport function Example() { return [Slot, Button]; }\n';
    assert.ok(!(await ruleIds("apps/web/src/shared/ui/Example.tsx", wrapper)).includes(restricted));
  });
});

describe("typed boolean naming (NAM-3)", () => {
  it("accepts destructured props named by their contract and rejects other unprefixed booleans", async () => {
    const cwd = fs.mkdtempSync(path.join(os.tmpdir(), "keel-naming-"));
    const file = "src/lib/toggle.ts";
    fs.mkdirSync(path.join(cwd, "src/lib"), { recursive: true });
    fs.writeFileSync(path.join(cwd, "tsconfig.json"), JSON.stringify({ compilerOptions: { strict: true }, include: ["src/**/*.ts"] }));
    fs.writeFileSync(path.join(cwd, file), [
      "/**",
      " * Toggles a value.",
      " * @param props options",
      " * @returns the result",
      " */",
      "export function toggle({ disabled = false, open }: { disabled?: boolean; open: boolean }): boolean {",
      "  const visible = open && !disabled;",
      "  return visible;",
      "}",
      "",
    ].join("\n"));
    const typed = new ESLint({ cwd, overrideConfigFile: true, overrideConfig: createConfig({ typed: true, tsconfigRootDir: cwd }) });
    const [result] = await typed.lintFiles([file]);
    const naming = result.messages.filter(({ ruleId }) => ruleId === "@typescript-eslint/naming-convention");
    assert.equal(naming.length, 1, JSON.stringify(result.messages));
    assert.match(naming[0].message, /visible/);
  });
});

describe("filename-case", () => {
  it("accepts kebab-case, dotted suffixes and PascalCase components", () => {
    for (const name of ["user-service.ts", "user.service.test.ts", "NoteList.tsx", "vite.config.ts", "index.tsx", "useNotesPage.ts", "AppShell.test.ts"]) {
      assert.equal(findInvalidSegment(name), null, name);
    }
  });

  it("rejects camelCase, snake_case and PascalCase outside components", () => {
    assert.equal(findInvalidSegment("userService.ts"), "userService");
    assert.equal(findInvalidSegment("user_service.ts"), "user_service");
    assert.equal(findInvalidSegment("UserService.ts"), "UserService");
    assert.equal(findInvalidSegment("userHelpers.ts"), "userHelpers");
  });
});

describe("feature screens use shared components and tokens (UI-3)", () => {
  const rule = "keel/ui-tokens";
  const screen = (body) => `/** Example screen. */\nexport function Example() {\n  return ${body};\n}\n`;

  it("reports raw controls, literal and palette colours and arbitrary values in features and app", async () => {
    const cases = [
      '<button type="button">Save</button>',
      '<div className="bg-blue-500">x</div>',
      '<div className="hover:text-red-600/50">x</div>',
      "<div className={`w-[13px] ${'p-2'}`}>x</div>",
      '<div style={{ color: "#ff0000" }}>x</div>',
      '<div className={cn("p-2", "border-[rgb(0,0,0)]")}>x</div>',
    ];
    for (const body of cases) {
      const ids = await ruleIds(layers.page, screen(body));
      assert.ok(ids.includes(rule), `${body}: ${ids.join()}`);
    }
    assert.ok((await ruleIds("apps/web/src/app/App.tsx", screen('<input aria-label="x" />'))).includes(rule));
  });

  it("accepts token utilities, shared components, shared/ui itself and tests", async () => {
    const tokens = screen('<Button className="bg-surface text-ink border-border-input bg-brand p-4">Save</Button>');
    assert.deepEqual((await ruleIds(layers.page, tokens)).filter((id) => id === rule), []);
    const raw = screen('<button type="button" className="bg-blue-500">Save</button>');
    assert.deepEqual((await ruleIds("apps/web/src/shared/ui/Button.tsx", raw)).filter((id) => id === rule), []);
    assert.deepEqual((await ruleIds("apps/web/src/features/notes/ExamplePage.test.tsx", raw)).filter((id) => id === rule), []);
  });
});

describe("reuse (CPX-8)", () => {
  it("reports identical function bodies", async () => {
    const body = "  const total = items.reduce((sum, item) => sum + item, 0);\n  const average = total / items.length;\n  return Math.round(average * 100) / 100;\n";
    const code = `/** A. */\nexport function first(items: number[]) {\n${body}}\n/** B. */\nexport function second(items: number[]) {\n${body}}\n`;
    assert.ok((await ruleIds(layers.sharedLib, code)).includes("keel/no-identical-functions"));
  });
});
