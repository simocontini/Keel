/**
 * Rule `keel/cognitive-complexity` (standard CPX-1).
 * Estimates how hard a function is to follow. The definition is in standards/core/03-complexity.md:
 * each break in the linear flow costs one, plus one for every level it is nested in.
 */
import { childrenOf, functionLocation, FUNCTIONS } from "./ast.mjs";

/** Structures that cost one plus their nesting, with the children they nest. */
const NESTING = {
  CatchClause: ["body"],
  ConditionalExpression: ["consequent", "alternate"],
  DoWhileStatement: ["body"],
  ForInStatement: ["body"],
  ForOfStatement: ["body"],
  ForStatement: ["body"],
  SwitchStatement: ["cases"],
  WhileStatement: ["body"],
};
const JUMPS = new Set(["BreakStatement", "ContinueStatement"]);
const MARKUP = new Set(["JSXElement", "JSXFragment"]);
const DEFAULT_LIMIT = 15;

/**
 * Lists the `&&` and `||` of one expression in source order. Parentheses alone do not separate a
 * group; another node, such as `!`, does.
 * @param {import("estree").Node} node expression
 * @returns {string[]}
 */
function operatorsOf(node) {
  if (node.type !== "LogicalExpression" || node.operator === "??") return [];
  return [...operatorsOf(node.left), node.operator, ...operatorsOf(node.right)];
}

/**
 * Tells whether a logical expression continues the one that contains it.
 * @param {import("estree").Node} node logical expression
 * @returns {boolean}
 */
function continuesParent(node) {
  return node.parent.type === "LogicalExpression" && node.parent.operator !== "??";
}

/**
 * Costs a logical expression: one for each run of the same operator. Conditional markup is free.
 * @param {import("estree").LogicalExpression} node expression
 * @returns {number}
 */
function logicalCost(node) {
  if (node.operator === "??" || continuesParent(node)) return 0;
  if (MARKUP.has(node.right.type)) return 0;
  return operatorsOf(node).filter((operator, index, all) => operator !== all[index - 1]).length;
}

/**
 * Costs one node, without its children.
 * @param {import("estree").Node} node node
 * @param {number} depth nesting level
 * @returns {number}
 */
function costOf(node, depth) {
  if (node.type === "IfStatement") {
    const isElseIf = node.parent.type === "IfStatement" && node.parent.alternate === node;
    const hasElse = node.alternate && node.alternate.type !== "IfStatement";
    return 1 + (isElseIf ? 0 : depth) + (hasElse ? 1 : 0);
  }
  if (node.type in NESTING) return 1 + depth;
  if (JUMPS.has(node.type)) return node.label ? 1 : 0;
  return node.type === "LogicalExpression" ? logicalCost(node) : 0;
}

/**
 * Tells whether a child is one level deeper than its parent.
 * @param {import("estree").Node} parent parent
 * @param {import("estree").Node} child child
 * @returns {boolean}
 */
function isNested(parent, child) {
  if (parent.type === "IfStatement") return child === parent.consequent || (child === parent.alternate && child.type !== "IfStatement");
  return (NESTING[parent.type] ?? []).some((key) => [parent[key]].flat().includes(child));
}

/**
 * Measures the flow of a function and lists the functions written directly inside it.
 * @param {import("eslint").SourceCode} source source code
 * @param {import("estree").Function} fn function
 * @param {number} start nesting level of its body
 * @returns {{ own: number, inner: { fn: import("estree").Function, depth: number }[] }}
 */
function measure(source, fn, start) {
  const result = { own: 0, inner: [] };
  const visit = (node, depth) => {
    if (FUNCTIONS.has(node.type)) {
      result.inner.push({ fn: node, depth });
      return;
    }
    result.own += costOf(node, depth);
    for (const child of childrenOf(source, node)) visit(child, isNested(node, child) ? depth + 1 : depth);
  };
  for (const child of childrenOf(source, fn)) visit(child, start);
  return result;
}

/**
 * Adds the flow of a function and of every function inside it, one level deeper each time.
 * @param {import("eslint").SourceCode} source source code
 * @param {import("estree").Function} fn function
 * @param {number} depth nesting level of its body
 * @returns {number}
 */
function totalOf(source, fn, depth) {
  const { own, inner } = measure(source, fn, depth);
  return inner.reduce((sum, item) => sum + totalOf(source, item.fn, item.depth + 1), own);
}

/**
 * Scores a function. One that only declares others, such as a component or a test group, has no flow of
 * its own, so each inner function is scored alone.
 * @param {import("eslint").SourceCode} source source code
 * @param {import("estree").Function} fn outer function
 * @returns {{ fn: import("estree").Function, score: number }[]}
 */
function scoresOf(source, fn) {
  const { own, inner } = measure(source, fn, 0);
  if (own === 0) return inner.flatMap((item) => scoresOf(source, item.fn));
  return [{ fn, score: totalOf(source, fn, 0) }];
}

export default {
  meta: {
    type: "suggestion",
    docs: { description: "Limit the cognitive complexity of a function (CPX-1)" },
    messages: { tooComplex: "This function has cognitive complexity {{score}} and the limit is {{limit}}. Use early returns, named conditions or smaller functions (CPX-1)." },
    schema: [{ type: "integer", minimum: 0 }],
  },
  create(context) {
    const source = context.sourceCode;
    const limit = context.options[0] ?? DEFAULT_LIMIT;
    let depth = 0;
    const enter = (node) => {
      depth += 1;
      if (depth > 1) return;
      for (const { fn, score } of scoresOf(source, node)) {
        if (score > limit) context.report({ loc: functionLocation(source, fn), messageId: "tooComplex", data: { score, limit } });
      }
    };
    const leave = () => { depth -= 1; };
    return { ":function": enter, ":function:exit": leave };
  },
};
