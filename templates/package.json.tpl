{
  "name": "{{PROJECT_NAME}}",
  "private": true,
  "type": "module",
  "packageManager": "pnpm@10.26.1",
  "engines": { "node": ">=22.18" },
  "scripts": {
    "lint": "eslint .",
    "typecheck": "tsc -p tsconfig.json --noEmit",
    "codegen": "keel codegen",
    "check": "keel-check all"
  },
  "devDependencies": {
    "@keel/ai-framework": "git+https://github.com/simocontini/Keel.git#v{{FRAMEWORK_VERSION}}",
    "eslint": "^10.17.0",
    "typescript": "~5.9.3"
  }
}
