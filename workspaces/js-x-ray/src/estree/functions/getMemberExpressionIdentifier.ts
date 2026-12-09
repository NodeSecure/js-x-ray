// Import Third-party Dependencies
import type { ESTree } from "meriyah";

// Import Internal Dependencies
import { Hex } from "../../utils/index.ts";
import { concatBinaryExpression } from "./concatBinaryExpression.ts";
import {
  type DefaultOptions,
  isCallExpression,
  isIdentifier,
  isMemberExpression,
  isStringLiteral
} from "../types.ts";

/**
 * Return the complete identifier of a MemberExpression
 */
export function* getMemberExpressionIdentifier(
  node: ESTree.MemberExpression,
  options: DefaultOptions = {}
): IterableIterator<string> {
  const chain: ESTree.MemberExpression[] = [];
  let innermost: ESTree.Node = node;
  while (isMemberExpression(innermost)) {
    chain.push(innermost);
    innermost = innermost.object;
  }

  if (isIdentifier(innermost)) {
    yield innermost.name;
  }
  else if (isStringLiteral(innermost)) {
    yield innermost.value;
  }

  for (const { property } of chain.reverse()) {
    const propertyName = getPropertyName(property, options);
    if (propertyName !== null) {
      yield propertyName;
    }
  }
}

function getPropertyName(
  property: ESTree.MemberExpression["property"],
  options: DefaultOptions
): string | null {
  if (isIdentifier(property)) {
    return options.externalIdentifierLookup?.(property.name) ?? property.name;
  }
  // Literal is used when the property is computed
  if (isStringLiteral(property)) {
    return property.value;
  }
  // foo.bar[callexpr()]
  if (isCallExpression(property)) {
    const [firstArgument] = property.arguments;

    return isStringLiteral(firstArgument) ? Hex.decode(firstArgument.value) : null;
  }
  // foo.bar["k" + "e" + "y"]
  if (property.type === "BinaryExpression") {
    const literal = [...concatBinaryExpression(property, options)].join("");

    return literal.trim() === "" ? null : literal;
  }

  return null;
}

/**
 * Return the complete identifier of a MemberExpression, joined with dots.
 */
export function getMemberExpressionFullName(
  node: ESTree.MemberExpression,
  options: DefaultOptions = {}
): string {
  let fullName = "";
  for (const part of getMemberExpressionIdentifier(node, options)) {
    fullName = fullName === "" ? part : `${fullName}.${part}`;
  }

  return fullName;
}
