/**
 * Loads `.framework/config.json` and merges it over the defaults.
 */
import fs from "node:fs";
import path from "node:path";

export const CONFIG_FILE = ".framework/config.json";

export const DEFAULT_CONFIG = {
  baseRef: "origin/main",
  docs: {
    sourceGlobs: ["apps/**", "packages/**", "src/**", "lib/**", "services/**"],
    ignoreGlobs: ["**/*.test.*", "**/*.spec.*", "**/test/**", "**/tests/**", "**/e2e/**", "**/generated/**", "**/__snapshots__/**"],
    docGlobs: ["docs/**", "CHANGELOG.md", "**/README.md", "**/README.*.md", "**/CHANGELOG.md"],
  },
  dependencies: {
    approvalsFile: ".framework/approved-dependencies.json",
  },
  ci: {
    workflowsDir: ".github/workflows",
    pinsFile: ".framework/action-pins.json",
    allowedEvents: ["push", "pull_request"],
    requiredCommands: [],
  },
  lint: {
    nestedConfigs: [],
  },
  project: {
    required: false,
  },
  specs: {
    dir: "docs/features",
    featureGlobs: ["{apps,packages}/*/src/features/**", "src/features/**"],
    ignoreGlobs: ["**/*.test.*", "**/*.spec.*", "**/__snapshots__/**", "**/generated/**"],
  },
  shortPath: {
    // Small changes need a test and a line of documentation, not a spec with a plan (ADR-0022).
    enabled: true,
    maxFiles: 3,
    maxLines: 80,
    sensitiveGlobs: [
      "**/package.json", "pnpm-lock.yaml", "pnpm-workspace.yaml", ".framework/**", ".github/**", "infra/**",
      "**/*.config.*", "**/tsconfig*.json", "**/*.{sql,prisma,yml,yaml}", "**/schema*.ts",
      "**/{migrations,repositories,routes,middleware}/**", "packages/{api-spec,contracts,api-client,db}/**",
    ],
    // Beginnings of words, in names and text.
    sensitiveWords: [
      "auth", "permission", "role", "tenant", "password", "credential", "secret", "token", "session", "cookie",
      "payment", "refund", "billing", "invoice", "encrypt", "decrypt", "fetch", "eval", "dangerously",
    ],
  },
  adapters: {
    required: true,
  },
  tests: {
    sourceGlobs: [
      "{apps,packages,src}/**/{services,domain,routes,repositories,features}/**",
      "{services,domain,routes,repositories,features}/**",
    ],
    ignoreGlobs: ["**/{node_modules,dist,build,coverage,generated,test,tests,__tests__,e2e}/**"],
    coverageReport: "coverage/lcov.info",
    minLineCoverage: 80,
    mappings: [],
    resultsDir: "coverage/test-results",
    requireResults: false,
  },
  mutation: {
    // Where calculations live. Components (.tsx), routes and repositories are left out.
    sourceGlobs: ["**/{domain,services}/**/*.ts", "{domain,services}/**/*.ts", "{apps,packages,src}/**/features/**/*.ts"],
    ignoreGlobs: ["**/*.test.*", "**/*.spec.*", "**/*.d.ts", "**/{generated,test,tests,__tests__,e2e}/**"],
    timeoutMinutes: 10,
  },
  secrets: {
    ignoreGlobs: ["**/pnpm-lock.yaml", "**/package-lock.json", "**/yarn.lock", "**/*.snap"],
  },
};

/**
 * Reads and parses a JSON file; returns `fallback` when it is missing.
 * @param {string} file absolute path
 * @param {unknown} fallback value used when the file does not exist
 * @returns {any}
 */
export function readJson(file, fallback) {
  if (!fs.existsSync(file)) return fallback;
  return JSON.parse(fs.readFileSync(file, "utf8"));
}

/**
 * Merges project settings over the defaults, one level deep.
 * @param {Record<string, any>} user parsed project settings
 * @returns {typeof DEFAULT_CONFIG}
 */
export function mergeConfig(user) {
  const merged = { ...DEFAULT_CONFIG, ...user };
  for (const key of ["docs", "dependencies", "ci", "lint", "secrets", "adapters", "project", "specs", "tests", "mutation", "shortPath"]) {
    merged[key] = { ...DEFAULT_CONFIG[key], ...(user[key] ?? {}) };
  }
  return merged;
}

/**
 * Loads the configuration in the working copy. Gates use `loadAgreedConfig` instead.
 * @param {string} cwd repository root
 * @returns {typeof DEFAULT_CONFIG}
 */
export function loadConfig(cwd) {
  return mergeConfig(readJson(path.join(cwd, CONFIG_FILE), {}));
}
