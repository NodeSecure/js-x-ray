// Import Node.js Dependencies
import assert from "node:assert";
import { test } from "node:test";

// Import Internal Dependencies
import { rootLocation } from "../src/utils/index.ts";
import type { SourceArrayLocation } from "../src/utils/toArrayLocation.ts";
import { generateWarning } from "../src/warnings.ts";

test("Given an encoded-literal kind it should generate a warning with deep location array", () => {
  const result = generateWarning("encoded-literal", {
    value: null,
    location: rootLocation()
  });

  assert.deepEqual(result, {
    experimental: false,
    kind: "encoded-literal",
    value: null,
    source: "JS-X-Ray",
    location: [
      [[0, 0], [0, 0]]
    ],
    i18n: "sast_warnings.encoded_literal",
    severity: "Information"
  });
});

test("Given weak-crypto kind it should generate a warning with value, location and experimental flag", () => {
  const result = generateWarning("crypto.weak-algorithm", {
    value: "md5",
    location: rootLocation(),
    file: "hello.js"
  });

  assert.deepEqual(result, {
    kind: "crypto.weak-algorithm",
    value: "md5",
    file: "hello.js",
    source: "JS-X-Ray",
    location: [
      [0, 0], [0, 0]
    ],
    i18n: "sast_warnings.weak_crypto",
    severity: "Information",
    experimental: false
  });
});

test("Given an array of converted locations it should keep them as they are", () => {
  const location: SourceArrayLocation[] = [
    [[1, 0], [1, 4]],
    [[3, 2], [3, 8]]
  ];

  const result = generateWarning("log-usage", {
    value: "console.log",
    location
  });

  assert.deepEqual(result.location, location);
});

test("Given a known warning kind with a custom severity, it should override the default severity", () => {
  const warningA = generateWarning("parsing-error", {
    value: "test"
  });

  const warningB = generateWarning("parsing-error", {
    value: "test",
    severity: "Critical"
  });

  assert.strictEqual(warningA.severity, "Information");
  assert.notStrictEqual(warningA.severity, warningB.severity);
});
