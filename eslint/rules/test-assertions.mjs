/**
 * Rule `keel/test-assertions` (standard TST-15).
 * Every test checks something the code produces: it contains an assertion, the assertion is complete
 * and it does not compare constants only. The rule reads one file and needs no type information, so an
 * imported helper counts when its name starts with `expect` or `assert`.
 */

const TEST_NAMES = new Set(["it", "test"]);
/** Members of `it` and `test` that still declare a test; others are hooks, groups, skipped or planned tests. */
const TEST_MODIFIERS = new Set(["concurrent", "each", "fails", "for", "only", "runIf", "sequential", "serial", "skipIf"]);
const ASSERTION_NAME = /^(?:expect|assert)(?![a-z])/u;
/** Testing Library queries that throw when the element is missing. */
const THROWING_QUERY = /^(?:get|find)(?:All)?By[A-Z]/u;
/** Members of `expect` that configure the runner instead of checking a value. */
const EXPECT_SETTINGS = new Set(["addSnapshotSerializer", "assertions", "extend", "hasAssertions", "setState"]);
const MATCHER = /^to[A-Z]/u;
const FUNCTIONS = new Set(["ArrowFunctionExpression", "FunctionDeclaration", "FunctionExpression"]);

/**
 * Lists the identifiers of a callee from its root, for example `expect(x).not.toBe` gives expect, not, toBe.
 * @param {import("estree").Node} node callee expression
 * @returns {string[]}
 */
function calleeNames(node) {
  if (node.type === "Identifier") return [node.name];
  if (node.type === "CallExpression") return calleeNames(node.callee);
  if (node.type === "TaggedTemplateExpression") return calleeNames(node.tag);
  if (node.type === "ChainExpression" || node.type === "AwaitExpression") return calleeNames(node.expression ?? node.argument);
  if (node.type !== "MemberExpression") return [];
  const name = node.computed ? "" : node.property.name;
  return [...calleeNames(node.object), name];
}

/**
 * Tells whether a call declares a test that runs.
 * @param {import("estree").CallExpression} node call
 * @returns {boolean}
 */
function declaresTest(node) {
  const [root, ...modifiers] = calleeNames(node.callee);
  return TEST_NAMES.has(root) && modifiers.every((name) => TEST_MODIFIERS.has(name));
}

/**
 * Finds a variable visible from a node.
 * @param {import("eslint").SourceCode} source source code
 * @param {import("estree").Identifier} identifier reference
 * @returns {import("estree").Node | undefined} function declaration, or the initial value of a `const`
 */
function definitionOf(source, identifier) {
  let scope = source.getScope(identifier);
  while (scope && !scope.set.has(identifier.name)) scope = scope.upper;
  const definition = scope?.set.get(identifier.name)?.defs[0];
  if (definition?.type === "FunctionName") return definition.node;
  if (definition?.type !== "Variable" || definition.parent.kind !== "const") return undefined;
  return definition.node.id.type === "Identifier" ? definition.node.init ?? undefined : undefined;
}

/**
 * Lists the child nodes of a node.
 * @param {import("eslint").SourceCode} source source code
 * @param {import("estree").Node} node parent
 * @returns {import("estree").Node[]}
 */
function childrenOf(source, node) {
  return (source.visitorKeys[node.type] ?? []).flatMap((key) => node[key] ?? []).filter(Boolean);
}

/**
 * Tells whether an expression has the same value whatever the code under test does. A `const` counts
 * only when it holds a primitive, because a test can fill a collection.
 * @param {import("eslint").SourceCode} source source code
 * @param {import("estree").Node} node expression
 * @returns {boolean}
 */
function isConstant(source, node) {
  if (node.type === "Literal") return true;
  if (node.type === "Identifier") {
    if (node.name === "undefined") return true;
    const value = definitionOf(source, node);
    return value?.type === "Literal";
  }
  if (node.type === "Property") return !node.computed && isConstant(source, node.value);
  if (!["ArrayExpression", "ObjectExpression", "TemplateLiteral", "UnaryExpression"].includes(node.type)) return false;
  const parts = node.type === "TemplateLiteral" ? node.expressions : childrenOf(source, node);
  return parts.every((part) => isConstant(source, part));
}

/**
 * Collects the arguments of a whole call chain, for example of `expect(a).not.toBe(b)`.
 * @param {import("estree").Node} node outer call or a part of its callee
 * @returns {import("estree").Node[]}
 */
function chainArguments(node) {
  if (node.type === "CallExpression") return [...chainArguments(node.callee), ...node.arguments];
  return node.type === "MemberExpression" ? chainArguments(node.object) : [];
}

/**
 * Tells whether an assertion compares constants only. Helpers are left out: they check what they read.
 * @param {import("eslint").SourceCode} source source code
 * @param {import("estree").CallExpression} node assertion call
 * @returns {boolean}
 */
function comparesConstants(source, node) {
  const [root] = calleeNames(node.callee);
  if (root !== "expect" && root !== "assert") return false;
  const values = chainArguments(node);
  return values.length > 0 && !calleeNames(node.callee).includes("fail") && values.every((value) => isConstant(source, value));
}

/**
 * Classifies a call found in a test.
 * @param {import("eslint").SourceCode} source source code
 * @param {import("estree").CallExpression} node call
 * @returns {"valid" | "constant" | "incomplete" | undefined} undefined when the call asserts nothing
 */
function classifyCall(source, node) {
  const names = calleeNames(node.callee);
  if (names.includes("should") || names.some((name) => THROWING_QUERY.test(name))) return "valid";
  if (!names.some((name) => ASSERTION_NAME.test(name))) return undefined;
  if (names[0] === "expect" && EXPECT_SETTINGS.has(names[1])) return undefined;
  if (names.length === 1 && names[0] === "expect") return "incomplete";
  return comparesConstants(source, node) ? "constant" : "valid";
}

/**
 * Tells whether an expression reads a Chai property such as `expect(x).to.be.true`. A Jest-style
 * matcher that is never called, such as `expect(x).toBeTruthy`, does not count.
 * @param {import("estree").Node} node node
 * @returns {boolean}
 */
function readsChaiProperty(node) {
  if (node.type !== "ExpressionStatement" || node.expression.type !== "MemberExpression") return false;
  const names = calleeNames(node.expression);
  return names[0] === "expect" && !MATCHER.test(names.at(-1));
}

/**
 * Walks a test body and the local functions it calls.
 * @param {import("eslint").SourceCode} source source code
 * @param {import("estree").Node} body test callback
 * @returns {{ valid: boolean, constant: import("estree").Node[], incomplete: import("estree").Node[] }}
 */
function inspectTest(source, body) {
  const found = { valid: false, constant: [], incomplete: [] };
  const seen = new Set();
  const visit = (node) => {
    if (seen.has(node)) return;
    seen.add(node);
    const chai = readsChaiProperty(node);
    if (chai || node.type === "ThrowStatement") found.valid = true;
    if (chai) return;
    if (node.type === "CallExpression" && visitCall(node)) return;
    childrenOf(source, node).forEach(visit);
  };
  const visitCall = (node) => {
    const kind = classifyCall(source, node);
    if (kind === "valid") found.valid = true;
    else if (kind !== undefined) found[kind].push(node);
    const target = kind === undefined && node.callee.type === "Identifier" ? definitionOf(source, node.callee) : undefined;
    if (target && FUNCTIONS.has(target.type)) visit(target);
    return kind !== undefined;
  };
  visit(body);
  return found;
}

/**
 * Finds the function a test runs: the last function among the arguments, inline or declared in the file.
 * @param {import("eslint").SourceCode} source source code
 * @param {import("estree").CallExpression} node test call
 * @returns {import("estree").Node | undefined}
 */
function testBody(source, node) {
  return node.arguments
    .map((argument) => (argument.type === "Identifier" ? definitionOf(source, argument) : argument))
    .findLast((argument) => FUNCTIONS.has(argument?.type));
}

export default {
  meta: {
    type: "problem",
    docs: { description: "Require every test to assert something the code produces (TST-15)" },
    messages: {
      missing: "This test checks nothing. Assert a result of the code under test, or name an imported assertion helper expect… or assert… (TST-15).",
      constant: "This assertion compares only constants, so it passes whatever the code does. Assert a result of the code under test (TST-15).",
      incomplete: "This expect never checks a result. Add a matcher such as .toBe(…) and call it (TST-15).",
    },
    schema: [],
  },
  create(context) {
    const source = context.sourceCode;
    const reported = new Set();
    const report = (nodes, messageId) => {
      for (const node of nodes.filter((item) => !reported.has(item))) {
        reported.add(node);
        context.report({ node, messageId });
      }
    };
    return {
      CallExpression(node) {
        const body = declaresTest(node) ? testBody(source, node) : undefined;
        if (!body) return;
        const { valid, constant, incomplete } = inspectTest(source, body);
        report(constant, "constant");
        report(incomplete, "incomplete");
        if (!valid && constant.length + incomplete.length === 0) report([node], "missing");
      },
    };
  },
};
