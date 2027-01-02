#!/usr/bin/env bash
set -euo pipefail

framework_root="$(cd -- "$(dirname -- "${BASH_SOURCE[0]}")/../.." && pwd -P)"
temp_root="$(cd -- "${RUNNER_TEMP:-${TMPDIR:-/tmp}}" && pwd -P)"
scratch="$(mktemp -d "$temp_root/keel-consumer.XXXXXXXX")"
[[ "$(cd -- "$scratch" && pwd -P)" == "$scratch" ]]
trap 'cd -- "$temp_root" && rm -rf -- "$scratch"' EXIT

pnpm --dir "$framework_root" pack --out "$scratch/framework.tgz"
tar -tf "$scratch/framework.tgz" > "$scratch/packed-files.txt"
if grep -E '^package/examples/|^package/blueprints/ts-fullstack-skeleton/files/' "$scratch/packed-files.txt"; then
  printf '%s\n' "The package contains the Notes fixture." >&2
  exit 1
fi

mkdir -- "$scratch/consumer"
cd -- "$scratch/consumer"
git init --initial-branch=main
git config user.name "Keel CI"
git config user.email "ci@keel.invalid"
git commit --allow-empty -m "Create consumer baseline"
printf 'node_modules/\ncoverage/\n.framework/routes.json\n' > .gitignore

node --input-type=module - "$framework_root/package.json" <<'NODE'
import fs from "node:fs";

const { name, packageManager, devDependencies } = JSON.parse(fs.readFileSync(process.argv[2], "utf8"));
const manifest = {
  name: "keel-smoke-consumer",
  private: true,
  type: "module",
  packageManager,
  scripts: { lint: "eslint ." },
  devDependencies: {
    [name]: "file:../framework.tgz",
    eslint: devDependencies.eslint,
    typescript: devDependencies.typescript,
  },
};
fs.writeFileSync("package.json", `${JSON.stringify(manifest, null, 2)}\n`);
NODE

# Install only the framework and inspect skill warnings before building the feature.
pnpm install --no-lockfile --no-frozen-lockfile
pnpm exec keel init --blueprints ci-contract-db
pnpm exec keel status
if [[ -n "$(find apps packages -type f ! -name README.md -print -quit)" ]]; then
  printf '%s\n' "The installer created product files in the new workspace." >&2
  exit 1
fi

apply_fixture() {
  node "$framework_root/.github/scripts/apply-notes-fixture.mjs" "$framework_root/examples/notes" "$scratch/consumer" "$1"
}

commit_step() {
  git add -- .
  git commit --quiet -m "$1"
}

# Prepare toolchain dependencies before the feature change and record the clean base.
apply_fixture tooling
[[ "$(cd -- node_modules && pwd -P)" == "$scratch/consumer/node_modules" ]]
mv -- "$scratch/consumer/node_modules" "$scratch/bootstrap-node-modules"
pnpm install --lockfile-only --no-frozen-lockfile
pnpm install --frozen-lockfile
git add -- .
pnpm exec keel-check dependencies --init
commit_step "Install the framework and test tooling"
base="$(git rev-parse HEAD)"
git switch --create feat/notes

printf '\n%s\n' "Step 1 · Write the feature spec and acceptance criteria"
apply_fixture spec
test -s docs/features/notes.md
commit_step "docs(notes): specify acceptance criteria"

printf '\n%s\n' "Step 2 · Design the OpenAPI contract"
apply_fixture contract
test -s packages/api-spec/openapi.yaml
test ! -e apps/api/src/routes/notes.ts
commit_step "docs(api): define Notes operations"

printf '\n%s\n' "Step 3 · Generate types, validators and the client"
pnpm exec keel codegen
pnpm exec keel codegen --check
commit_step "build(contracts): generate Notes API artifacts"

printf '\n%s\n' "Step 4 · Write tests and observe the expected failure"
apply_fixture tests
commit_step "test(notes): specify domain, service, HTTP and UI behaviour"
note_title="packages/domain-shared/src/domain/note-title.ts"
test ! -e "$note_title"
printf '%s\n' 'export function normalizeNoteTitle(title: string): string { return title; }' > "$note_title"
if node --test --test-reporter=spec "${note_title%.ts}.test.ts" > "$scratch/red.log" 2>&1; then
  printf '%s\n' "A test unexpectedly passed with the unimplemented title rule." >&2
  exit 1
fi
grep -F 'rejects blank note titles after trimming whitespace' "$scratch/red.log"
grep -F 'AssertionError' "$scratch/red.log"

printf '\n%s\n' "Step 5 · Implement the feature by layer"
apply_fixture implementation
commit_step "feat(notes): implement the tested layers"

printf '\n%s\n' "Step 6 · Run typed lint, typecheck, tests and framework gates"
pnpm run typecheck
pnpm run lint
pnpm run test
pnpm audit --prod --audit-level high
pnpm exec keel codegen --check
if [[ "${1:-}" == "--verify-database" ]]; then
  : "${DATABASE_URL:?The database smoke test requires DATABASE_URL}"
  pnpm run db:migrate
  pnpm run db:migrate --expect-no-pending
  migration="$scratch/consumer/packages/db/migrations/0001_create_notes.sql"
  mv -- "$migration" "$scratch/applied-notes-migration.sql"
  if pnpm run db:migrate --expect-no-pending > "$scratch/removed-migration.log" 2>&1; then
    printf '%s\n' "The migration check accepted a missing applied file." >&2
    exit 1
  fi
  grep -F 'Applied migration is missing: 0001_create_notes.sql.' "$scratch/removed-migration.log"
  mv -- "$scratch/applied-notes-migration.sql" "$migration"
fi
pnpm exec keel check all --base "$base"

printf '\n%s\n' "Step 7 · Publish feature documentation and changelog"
apply_fixture docs
node --input-type=module - <<'NODE'
import fs from "node:fs";

const file = "CHANGELOG.md";
const content = fs.readFileSync(file, "utf8").replaceAll("\r\n", "\n");
fs.writeFileSync(file, content.replace("### Added\n", "### Added\n- Notes CRUD with tenant isolation and validated responses.\n"));
NODE
test -s docs/api/notes.en.md
test -s docs/api/notes.it.md
commit_step "docs(notes): describe usage and record the feature"
pnpm exec keel check docs --base "$base"

printf '\n%s\n' "Step 8 · Prepare the pull request evidence"
cat > "$scratch/pull-request.md" <<'CHECKLIST'
# Notes pull request rehearsal

- [x] Feature specification and acceptance criteria
- [x] OpenAPI contract and generated artifacts before code
- [x] Failing test observed and implementation passed all checks
- [x] Typed lint, typecheck, coverage, contract and route evidence
- [x] English and Italian API documentation and changelog
- [ ] Human review in the adopting repository
CHECKLIST
pnpm exec keel check tests --base "$base" --pr-body "$scratch/pull-request.md"
git diff --check "$base"...HEAD
git log --reverse --format='%s' "$base"..HEAD
cat -- "$scratch/pull-request.md"

printf '\n%s\n' "Starter rehearsal · Bootstrap a product from the starter template"
mkdir -- "$scratch/starter"
cd -- "$scratch/starter"
git init --initial-branch=main
git config user.name "Keel CI"
git config user.email "ci@keel.invalid"
printf 'node_modules/\ncoverage/\ndist/\n.framework/routes.json\n' > .gitignore
node --input-type=module - "$framework_root/package.json" <<'NODE'
import fs from "node:fs";

const { name, packageManager, devDependencies } = JSON.parse(fs.readFileSync(process.argv[2], "utf8"));
const manifest = {
  name: "keel-starter",
  private: true,
  packageManager,
  devDependencies: { [name]: "file:../framework.tgz", eslint: devDependencies.eslint, typescript: devDependencies.typescript },
};
fs.writeFileSync("package.json", `${JSON.stringify(manifest, null, 2)}\n`);
NODE
pnpm install --no-lockfile --no-frozen-lockfile
pnpm exec keel init
pnpm exec keel-check dependencies --init
git add -- .
git commit --quiet -m "Create the starter"
starter_base="$(git rev-parse HEAD)"
pnpm exec keel bootstrap --name "Smoke console" --summary "Back office used by the framework smoke test." --accent "#0A7F5A" --locale en
pnpm exec keel status
pnpm install --lockfile-only --no-frozen-lockfile
pnpm install --frozen-lockfile
git add -- .
git commit --quiet -m "chore: bootstrap Smoke console"
pnpm exec keel status 2>&1 | tee "$scratch/status.txt"
if grep -F 'is no longer maintained' "$scratch/status.txt"; then
  printf '%s\n' "Keel installs a dependency that its authors no longer maintain." >&2
  exit 1
fi
pnpm run typecheck
pnpm run lint
pnpm run test
pnpm run build
pnpm exec keel check all --base "$starter_base"
