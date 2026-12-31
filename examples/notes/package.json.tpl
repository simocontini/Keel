{
  "name": "@keel-example/notes",
  "private": true,
  "type": "module",
  "packageManager": "pnpm@10.26.1",
  "engines": { "node": ">=22.18" },
  "scripts": {
    "typecheck": "tsc -p tsconfig.json --noEmit",
    "lint": "eslint .",
    "test": "node scripts/run-tests.mjs",
    "test:e2e": "pnpm --filter ./apps/web run test:e2e",
    "codegen": "keel codegen",
    "test:routes": "node scripts/report-routes.mjs",
    "db:migrate": "pnpm --filter ./packages/db run migrate",
    "check": "keel-check all"
  },
  "devDependencies": {
    "@keel/ai-framework": "file:./framework.tgz",
    "@types/node": "^22.20.7",
    "@types/react": "^19.3.3",
    "eslint": "^10.17.0",
    "@vitest/coverage-v8": "5.1.2",
    "vitest": "5.1.2",
    "typescript": "~5.9.3"
  }
}
