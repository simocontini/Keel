#!/usr/bin/env bash
# Creates a product with an earlier release, upgrades it to this revision and follows only the steps
# that 'keel sync' prints. Usage: smoke-upgrade.sh <version|latest>, for example 0.6.0.
set -euo pipefail

from="${1:?Usage: smoke-upgrade.sh <version|latest>}"
framework_root="$(cd -- "$(dirname -- "${BASH_SOURCE[0]}")/../.." && pwd -P)"
temp_root="$(cd -- "${RUNNER_TEMP:-${TMPDIR:-/tmp}}" && pwd -P)"
scratch="$(mktemp -d "$temp_root/keel-upgrade.XXXXXXXX")"
if [[ "$from" == latest ]]; then
  from="$(git -C "$framework_root" tag --list 'v*' --sort=-v:refname | sed -n '1s/^v//p')"
fi
trap 'cd -- "$temp_root" && rm -rf -- "$scratch"' EXIT

mkdir -- "$scratch/old" "$scratch/product"
git -C "$framework_root" archive "v$from" | tar -x -C "$scratch/old"
pnpm --dir "$scratch/old" --config.ignore-scripts=true pack --out "$scratch/old.tgz"
pnpm --dir "$framework_root" pack --out "$scratch/new.tgz"

printf '\n%s\n' "Create a product with v$from"
cd -- "$scratch/product"
git init --quiet --initial-branch=main
git config user.name "Keel CI"
git config user.email "ci@keel.invalid"
printf 'node_modules/\ncoverage/\ndist/\n.framework/routes.json\n' > .gitignore
node --input-type=module - "$scratch/old/package.json" <<'NODE'
import fs from "node:fs";

const { name, packageManager, devDependencies } = JSON.parse(fs.readFileSync(process.argv[2], "utf8"));
const manifest = {
  name: "keel-starter",
  private: true,
  packageManager,
  devDependencies: { [name]: "file:../old.tgz", eslint: devDependencies.eslint, typescript: devDependencies.typescript },
};
fs.writeFileSync("package.json", `${JSON.stringify(manifest, null, 2)}\n`);
NODE
pnpm install --no-lockfile --no-frozen-lockfile
pnpm exec keel init
pnpm exec keel-check dependencies --init
git add -- .
git commit --quiet -m "Create the starter"
pnpm exec keel bootstrap --name "Upgrade console" --summary "Product used by the upgrade test." --accent "#0A7F5A" --locale en
pnpm install --no-frozen-lockfile
git add -- .
git commit --quiet -m "chore: bootstrap Upgrade console"
base="$(git rev-parse HEAD)"

printf '\n%s\n' "Upgrade to this revision"
git switch --quiet --create chore/upgrade-keel
sed -i 's#file:../old.tgz#file:../new.tgz#' package.json
pnpm install --no-frozen-lockfile
pnpm exec keel sync | tee "$scratch/steps.txt"
node "$framework_root/.github/scripts/smoke-upgrade-steps.mjs" "$scratch/steps.txt"
pnpm install --no-frozen-lockfile
git add -- .
git commit --quiet -m "chore(deps): upgrade Keel from $from"

pnpm exec keel status
pnpm run typecheck
pnpm run lint
pnpm run test
pnpm run build
pnpm exec keel check all --base "$base"
