/** Keeps environment reads in application configuration (ARC-10). */
import { workspaceFile } from "../workspace-layers.mjs";

const PROCESS_MODULES = new Set(["process", "node:process"]);

/**
 * Gets a property name known without executing code.
 * @param {any} node member expression or object property
 * @returns {string | undefined}
 */
function staticProperty(node) {
  const key = node.property ?? node.key;
  if (!node.computed && key?.type === "Identifier") return key.name;
  return key?.type === "Literal" ? key.value : undefined;
}

/**
 * Checks a process identifier, including a locally aliased Node import.
 * @param {import("eslint").SourceCode} sourceCode ESLint source and scope manager
 * @param {any} node process identifier candidate
 * @returns {boolean}
 */
function processIdentifier(sourceCode, node) {
  if (node?.type !== "Identifier") return false;
  for (let scope = sourceCode.getScope(node); scope; scope = scope.upper) {
    const binding = scope.set.get(node.name);
    if (!binding?.defs.length) continue;
    return binding.defs.some((def) => def.type === "ImportBinding"
      && def.node.type !== "ImportSpecifier" && PROCESS_MODULES.has(def.parent.source.value));
  }
  return node.name === "process";
}

/**
 * Recognizes Node's process object and the frontend import metadata object.
 * @param {import("eslint").SourceCode} sourceCode ESLint source and scope manager
 * @param {any} node candidate expression
 * @returns {boolean}
 */
function environmentObject(sourceCode, node) {
  if (node?.type === "MetaProperty") return node.meta.name === "import" && node.property.name === "meta";
  if (node?.type === "MemberExpression") {
    return staticProperty(node) === "process" && node.object.type === "Identifier" && ["globalThis", "global"].includes(node.object.name);
  }
  return processIdentifier(sourceCode, node);
}

/**
 * Finds a runtime import of `env` from Node's process module.
 * @param {any} node import declaration
 * @returns {any} import specifier, or undefined
 */
function environmentImport(node) {
  if (node.importKind === "type" || !PROCESS_MODULES.has(node.source.value)) return undefined;
  return node.specifiers.find((specifier) => specifier.imported?.name === "env" && specifier.importKind !== "type");
}

export default {
  meta: {
    type: "problem",
    docs: { description: "Require application environment reads to go through configuration." },
    schema: [],
    messages: { config: "Read and validate the environment in config/, then pass configuration to its consumers (ARC-10)." },
  },
  create(context) {
    const source = workspaceFile(context.physicalFilename);
    if (!source?.app || source.layer === "api-config") return {};
    const report = (node) => context.report({ node, messageId: "config" });
    const fromEnvironment = (node) => environmentObject(context.sourceCode, node);
    return {
      MemberExpression(node) {
        if (staticProperty(node) === "env" && fromEnvironment(node.object)) report(node);
      },
      VariableDeclarator(node) {
        if (node.id.type !== "ObjectPattern" || !fromEnvironment(node.init)) return;
        const env = node.id.properties.find((member) => staticProperty(member) === "env");
        if (env) report(env);
      },
      ImportDeclaration(node) {
        const env = environmentImport(node);
        if (env) report(env);
      },
    };
  },
};
