/**
 * Brand overrides for the Keel design tokens. `keel bootstrap` writes them to the web app so the
 * whole interface takes the product colour from one value (design.accent in .framework/project.json).
 */
import fs from "node:fs";
import path from "node:path";
import { DEFAULT_ACCENT } from "./project.mjs";

export const BRAND_FILE = "apps/web/src/shared/ui/brand.css";
const HEADER = "/* Brand overrides written by `keel bootstrap` from .framework/project.json (design.accent).";

/**
 * Builds the brand stylesheet: light values darken the accent, dark values lighten it.
 * @param {string} accent hex colour such as #2557D6
 * @returns {string} CSS text
 */
export function buildBrandCss(accent) {
  if (accent.toLowerCase() === DEFAULT_ACCENT.toLowerCase()) return `${HEADER} Default accent: no overrides. */\n`;
  const mix = (percent, base) => `color-mix(in oklab, ${accent} ${percent}%, ${base})`;
  return [
    `${HEADER} Accent ${accent}. */`,
    ":root, [data-theme=\"light\"] {",
    `  --accent: ${accent};`,
    `  --accent-hover: ${mix(82, "black")};`,
    `  --accent-text: ${mix(90, "black")};`,
    `  --accent-soft: ${mix(8, "white")};`,
    `  --accent-border: ${mix(25, "white")};`,
    `  --focus-ring: ${accent};`,
    `  --row-selected: ${mix(7, "white")};`,
    "}",
    "[data-theme=\"dark\"] {",
    `  --accent: ${mix(60, "white")};`,
    `  --accent-hover: ${mix(45, "white")};`,
    `  --accent-text: ${mix(50, "white")};`,
    `  --accent-soft: ${mix(18, "#16181c")};`,
    `  --accent-border: ${mix(35, "#16181c")};`,
    `  --focus-ring: ${mix(60, "white")};`,
    `  --row-selected: ${mix(12, "#16181c")};`,
    "}",
    "",
  ].join("\n");
}

/**
 * Writes the brand stylesheet when the project has the web app installed. On a re-run it rewrites an
 * existing file only while it still matches what the previous accent generated: hand edits, mapped
 * custom tokens, or a previous accent that cannot be read keep the file.
 * @param {string} projectRoot project root
 * @param {string} accent hex colour
 * @param {{ dryRun: boolean, rerun?: boolean, previousAccent?: unknown }} options report without writing;
 *   whether an earlier bootstrap is being replaced, and its recorded accent
 * @returns {{ path: string, action: string }[]}
 */
export function applyBrand(projectRoot, accent, { dryRun, rerun = false, previousAccent = null }) {
  const target = path.join(projectRoot, BRAND_FILE);
  if (!fs.existsSync(target) && !dryRun) return [];
  const content = buildBrandCss(accent);
  const current = fs.existsSync(target) ? fs.readFileSync(target, "utf8") : null;
  if (current === content) return [];
  if (current !== null && rerun && !isGenerated(current, previousAccent)) return [{ path: BRAND_FILE, action: "kept (edited)" }];
  if (!dryRun) fs.writeFileSync(target, content);
  return [{ path: BRAND_FILE, action: "updated" }];
}

/**
 * Reports whether a stylesheet is exactly what an accent generated.
 * @param {string} css current stylesheet
 * @param {unknown} accent recorded accent, possibly invalid
 * @returns {boolean}
 */
function isGenerated(css, accent) {
  return typeof accent === "string" && /^#[0-9a-f]{6}$/i.test(accent) && css === buildBrandCss(accent);
}

export const INDEX_FILE = "apps/web/index.html";

/**
 * Sets the document language of the web app from the interface locale, so components pick their copy.
 * @param {string} projectRoot project root
 * @param {string} locale design.locale (it-tu, it-lei or en)
 * @param {boolean} dryRun report without writing
 * @returns {{ path: string, action: string }[]}
 */
export function applyLanguage(projectRoot, locale, dryRun) {
  const target = path.join(projectRoot, INDEX_FILE);
  if (!fs.existsSync(target)) return [];
  const current = fs.readFileSync(target, "utf8");
  const content = current.replace(/<html lang="[^"]*"/, `<html lang="${locale.slice(0, 2)}"`);
  if (current === content) return [];
  if (!dryRun) fs.writeFileSync(target, content);
  return [{ path: INDEX_FILE, action: "updated" }];
}

export const HOME_FILE = "apps/web/src/features/home/HomePage.tsx";

/**
 * Escapes text for an HTML element body.
 * @param {string} text plain text
 * @returns {string}
 */
function escapeHtml(text) {
  return text.replace(/[&<>"']/g, (char) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[char]);
}

/**
 * Replaces the first match in a file when the pattern still holds the generated value.
 * @param {string} projectRoot project root
 * @param {string} file project-relative path
 * @param {{ pattern: RegExp, replacer: (match: string, ...groups: string[]) => string }} change text to replace and how
 * @param {boolean} dryRun report without writing
 * @returns {{ path: string, action: string }[]}
 */
function replaceGenerated(projectRoot, file, { pattern, replacer }, dryRun) {
  const target = path.join(projectRoot, file);
  if (!fs.existsSync(target)) return [];
  const current = fs.readFileSync(target, "utf8");
  const content = current.replace(pattern, replacer);
  if (current === content) return [];
  if (!dryRun) fs.writeFileSync(target, content);
  return [{ path: file, action: "updated" }];
}

/**
 * Shows the product name, not the package name, in the web app's page title and home heading.
 * Only the page title and a heading that is still a string literal change; other edits stay.
 * @param {string} projectRoot project root
 * @param {string} productName product.name from .framework/project.json
 * @param {boolean} dryRun report without writing
 * @returns {{ path: string, action: string }[]}
 */
export function applyProductName(projectRoot, productName, dryRun) {
  return [
    ...replaceGenerated(projectRoot, INDEX_FILE, {
      pattern: /<title>[^<]*<\/title>/,
      replacer: () => `<title>${escapeHtml(productName)}</title>`,
    }, dryRun),
    ...replaceGenerated(projectRoot, HOME_FILE, {
      pattern: /(<h1 [^>]*>)\{"(?:[^"\\]|\\.)*"\}(<\/h1>)/,
      replacer: (_, open, close) => `${open}{${JSON.stringify(productName)}}${close}`,
    }, dryRun),
  ];
}
