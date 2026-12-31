/**
 * Rule `keel/no-identical-functions` (standard CPX-8).
 * Reports a function whose body repeats, token by token, an earlier body of the same file.
 */
import { functionLocation } from "./ast.mjs";

const MINIMUM_LINES = 3;

export default {
  meta: {
    type: "suggestion",
    docs: { description: "Disallow functions with identical bodies (CPX-8)" },
    messages: { identical: "This function has the same body as the one on line {{line}}. Extract one shared function (CPX-8)." },
    schema: [],
  },
  create(context) {
    const source = context.sourceCode;
    const firstLines = new Map();
    let repeated = null;
    return {
      ":function"(node) {
        if (repeated || node.body?.type !== "BlockStatement") return;
        const tokens = source.getTokens(node.body).slice(1, -1);
        if (tokens.length === 0 || tokens.at(-1).loc.end.line - tokens[0].loc.start.line + 1 < MINIMUM_LINES) return;
        const key = tokens.map((token) => token.value).join("\n");
        const line = firstLines.get(key);
        if (line === undefined) {
          firstLines.set(key, node.loc.start.line);
          return;
        }
        repeated = node;
        context.report({ loc: functionLocation(source, node), messageId: "identical", data: { line } });
      },
      ":function:exit"(node) {
        if (repeated === node) repeated = null;
      },
    };
  },
};
