/**
 * Syntax tree helpers shared by the Keel rules.
 */

export const FUNCTIONS = new Set(["ArrowFunctionExpression", "FunctionDeclaration", "FunctionExpression"]);

/**
 * Lists the child nodes of a node in source order.
 * @param {import("eslint").SourceCode} source source code
 * @param {import("estree").Node} node parent
 * @returns {import("estree").Node[]}
 */
export function childrenOf(source, node) {
  return (source.visitorKeys[node.type] ?? []).flatMap((key) => node[key] ?? []).filter(Boolean);
}

/**
 * Finds where to report a function: its name, or its first token when it has none.
 * @param {import("eslint").SourceCode} source source code
 * @param {import("estree").Function} node function
 * @returns {import("estree").SourceLocation}
 */
export function functionLocation(source, node) {
  const { parent } = node;
  if (node.id) return node.id.loc;
  if (parent.type === "VariableDeclarator") return parent.id.loc;
  if (["MethodDefinition", "Property", "PropertyDefinition"].includes(parent.type)) return parent.key.loc;
  return source.getFirstToken(node).loc;
}
