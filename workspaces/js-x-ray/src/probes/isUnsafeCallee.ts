// Import Third-party Dependencies
import type { ESTree } from "meriyah";

// Import Internal Dependencies
import type { ProbeContext, ProbeMainContext } from "../ProbeRunner.ts";
import { defineProbe } from "../defineProbe.ts";
import {
  getCallExpressionIdentifier,
  isCallExpression,
  isLiteral
} from "../estree/index.ts";
import { CALL_EXPRESSION_IDENTIFIER } from "../contants.ts";

/**
 * @description Detect unsafe statement
 * @example
 * eval("this");
 * Function("return this")();
 * new Function("return this")();
 */
function validateNode(
  node: ESTree.CallExpression,
  ctx: ProbeContext
): [boolean, any?] {
  return isUnsafeCallee(node, ctx);
}

function main(
  node: ESTree.CallExpression,
  ctx: ProbeMainContext
) {
  const { sourceFile, data: calleeName } = ctx;

  if (!calleeName) {
    return;
  }
  if (
    calleeName === "Function" &&
    isFunctionConstruction(node.callee) &&
    isLiteral(node.callee.arguments[0]) &&
    node.callee.arguments[0].value === "return this"
  ) {
    ctx.skipNode(node.callee);

    return;
  }

  sourceFile.addWarning("unsafe-stmt", {
    value: calleeName,
    location: node.loc
  });

  // eval("x")(...) or Function("...")(): the callee is the construction we just reported
  if (isFunctionConstruction(node.callee)) {
    ctx.skipNode(node.callee);
  }
}

function isFunctionCallee(
  node: ESTree.CallExpression,
  identifier: null | string | undefined
): boolean {
  return identifier === "Function" && isFunctionConstruction(node.callee);
}

function isFunctionConstruction(
  callee: ESTree.CallExpression["callee"]
): callee is ESTree.CallExpression | ESTree.NewExpression {
  return isCallExpression(callee) || callee.type === "NewExpression";
}

function isEvalCallee(
  node: ESTree.CallExpression
): boolean {
  const identifier = getCallExpressionIdentifier(node, {
    resolveCallExpression: true
  });

  return identifier === "eval";
}

export function isUnsafeCallee(
  node: ESTree.CallExpression,
  ctx: ProbeContext
): [boolean, "eval" | "Function" | null] {
  if (isEvalCallee(node)) {
    return [true, "eval"];
  }

  if (isFunctionCallee(node, ctx.context?.[CALL_EXPRESSION_IDENTIFIER])) {
    return [true, "Function"];
  }

  return [false, null];
}

export default defineProbe({
  name: "isUnsafeCallee",
  nodeTypes: ["CallExpression"],
  validateNode,
  main,
  breakOnMatch: false,
  context: {}
});
