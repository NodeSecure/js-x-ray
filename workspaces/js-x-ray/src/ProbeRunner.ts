// Import Node.js Dependencies
import assert from "node:assert";

// Import Third-party Dependencies
import type { ESTree } from "meriyah";

// Import Internal Dependencies
import unsafeVmContext from "./probes/unsafe-vm-context.ts";
import logUsage from "./probes/log-usage.ts";
import sqlInjection from "./probes/sql-injection.ts";
import dataExfiltration from "./probes/data-exfiltration.ts";
import isArrayExpression from "./probes/isArrayExpression.ts";
import isBinaryExpression from "./probes/isBinaryExpression.ts";
import isESMExport from "./probes/isESMExport.ts";
import isFetch from "./probes/isFetch.ts";
import isImportDeclaration from "./probes/isImportDeclaration.ts";
import isLiteral from "./probes/isLiteral.ts";
import isLiteralRegex from "./probes/isLiteralRegex.ts";
import isRegexObject from "./probes/isRegexObject.ts";
import isRequire from "./probes/isRequire/isRequire.ts";
import isSerializeEnv from "./probes/isSerializeEnv.ts";
import isSyncIO from "./probes/isSyncIO.ts";
import isUnsafeCallee from "./probes/isUnsafeCallee.ts";
import isUnsafeCommand from "./probes/isUnsafeCommand.ts";
import isMonkeyPatch from "./probes/isMonkeyPatch.ts";
import isRandom from "./probes/isRandom.ts";
import isPrototypePollution from "./probes/isPrototypePollution.ts";
import {
  isWeakAlgorithm,
  isWeakScrypt,
  isWeakBcrypt,
  isPasswordShucking,
  isWeakArgon2,
  isWeakPbkdf2
} from "./probes/crypto/index.ts";

import type { TracedIdentifierReport } from "./VariableTracer.ts";
import type { SourceFile } from "./SourceFile.ts";
import type { OptionalWarningName } from "./warnings.ts";
import {
  getCallExpressionIdentifier,
  type GetCallExpressionIdentifierOptions,
  isCallExpression
} from "./estree/index.ts";
import { CALL_EXPRESSION_DATA, CALL_EXPRESSION_IDENTIFIER } from "./contants.ts";
import type { NodeOfType, ProbeNodeType } from "./defineProbe.ts";

const kProbeOriginalContext = Symbol.for("ProbeOriginalContext");

export type ProbeReturn = void | null | symbol;
export type ProbeContextDef = Record<string | symbol, any>;

export type NamedMainHandlers<T extends ProbeContextDef = ProbeContextDef> = {
  default: (node: any, ctx: ProbeMainContext<T>) => ProbeReturn;
  [handlerName: string]: (node: any, ctx: ProbeMainContext<T>) => ProbeReturn;
};

export type ProbeContext<T extends ProbeContextDef = ProbeContextDef> = {
  sourceFile: SourceFile;
  context?: T;
  setEntryPoint: (handlerName: string) => void;
};
export type ProbeMainContext<T extends ProbeContextDef = ProbeContextDef> = ProbeContext<T> & {
  data?: any;
  signals: typeof ProbeRunner.Signals;
  skipNode: (node: ESTree.Node) => void;
};

export type ProbeValidationCallback<
  T extends ProbeContextDef = ProbeContextDef,
  N extends ESTree.Node = ESTree.Node
> = (
  node: N, ctx: ProbeContext<T>
) => [boolean, any?];

export interface Probe<
  T extends ProbeContextDef = ProbeContextDef,
  K extends ProbeNodeType = ProbeNodeType
> {
  name: string;
  /**
   * The ESTree node types this probe handles. When provided, the probe is only
   * dispatched for nodes whose `type` matches one of the listed values, which
   * avoids running `validateNode` on irrelevant nodes.
   *
   * Probes that omit this field remain catch-all: they run on every node
   */
  nodeTypes?: readonly K[];
  initialize?: (ctx: ProbeContext<T>) => void | ProbeContext;
  finalize?: (ctx: ProbeContext<T>) => void;
  validateNode: ProbeValidationCallback<T, NodeOfType<K>> | ProbeValidationCallback<T, NodeOfType<K>>[];
  main: ((node: any, ctx: ProbeMainContext<T>) => ProbeReturn) | NamedMainHandlers<T>;
  teardown?: (ctx: ProbeContext<T>) => void;
  breakOnMatch?: boolean;
  breakGroup?: string;
  context?: T;
}

export class ProbeRunner {
  probes: Probe[];
  sourceFile: SourceFile;
  #selectedEntryPoints: Map<Probe, string> = new Map();
  #breakGroups = new Set<string>();
  #probeValidateFns = new Map<Probe, ProbeValidationCallback[]>();
  #probeCtx = new Map<Probe, ProbeContext>();
  #probeMainCtx = new Map<Probe, ProbeMainContext>();
  #nodeTypeIndex = new Map<ProbeNodeType, Probe[]>();
  #catchAllProbes: Probe[] = [];
  #skippedNodes = new WeakSet<ESTree.Node>();
  #callExprIdentifierOptions: GetCallExpressionIdentifierOptions;

  static Signals = Object.freeze({
    Break: Symbol.for("breakWalk"),
    Skip: Symbol.for("skipWalk"),
    Continue: null
  });

  /**
   * Note:
   * The order of the table has an importance/impact on the correct execution of the probes
   */
  static Defaults: Probe[] = [
    isFetch,
    isRequire,
    isESMExport,
    isUnsafeCallee,
    isLiteral,
    isLiteralRegex,
    isRegexObject,
    isImportDeclaration,
    isWeakAlgorithm,
    unsafeVmContext,
    isBinaryExpression,
    isArrayExpression,
    isUnsafeCommand,
    isSerializeEnv,
    dataExfiltration,
    sqlInjection,
    isMonkeyPatch,
    isPrototypePollution
  ];

  static Optionals: Record<OptionalWarningName, Probe> = {
    "synchronous-io": isSyncIO,
    "log-usage": logUsage,
    "insecure-random": isRandom,
    "crypto.weak-scrypt": isWeakScrypt,
    "crypto.weak-bcrypt": isWeakBcrypt,
    "crypto.password-shucking": isPasswordShucking,
    "crypto.weak-argon2": isWeakArgon2,
    "crypto.weak-pbkdf2": isWeakPbkdf2
  };

  constructor(
    sourceFile: SourceFile,
    probes: Probe[] = ProbeRunner.Defaults
  ) {
    this.sourceFile = sourceFile;
    this.#callExprIdentifierOptions = {
      externalIdentifierLookup: (name) => sourceFile.tracer.literalIdentifiers.get(name)?.value ?? null
    };

    for (const probe of probes) {
      assert(
        typeof probe.validateNode === "function" || Array.isArray(probe.validateNode),
        `Invalid probe ${probe.name}: validateNode must be a function or an array of functions`
      );
      assert(
        typeof probe.main === "function" || typeof probe.main === "object",
        `Invalid probe ${probe.name}: main must be a function or an object with named handlers`
      );
      if (typeof probe.main === "object") {
        assert(
          "default" in probe.main && typeof probe.main.default === "function",
          `Invalid probe ${probe.name}: named main handlers must provide a 'default' handler`
        );
      }
      assert(
        typeof probe.initialize === "function" || probe.initialize === undefined,
        `Invalid probe ${probe.name}: initialize must be a function or undefined`
      );

      // Pre-build per-probe caches before calling initialize so #getProbeContext can use them.
      const setEntryPoint = (handlerName: string) => {
        if (typeof probe.main === "object") {
          this.#selectedEntryPoints.set(probe, handlerName);
        }
      };
      const ctx: ProbeContext = {
        sourceFile: this.sourceFile,
        context: probe.context,
        setEntryPoint
      };
      const mainCtx: ProbeMainContext = {
        sourceFile: this.sourceFile,
        context: probe.context,
        setEntryPoint,
        signals: ProbeRunner.Signals,
        skipNode: (node) => this.#skippedNodes.add(node),
        data: null
      };
      this.#probeCtx.set(probe, ctx);
      this.#probeMainCtx.set(probe, mainCtx);
      this.#probeValidateFns.set(
        probe,
        Array.isArray(probe.validateNode) ? probe.validateNode : [probe.validateNode]
      );

      if (probe.initialize) {
        const isDefined = Reflect.defineProperty(probe, kProbeOriginalContext, {
          enumerable: false,
          value: structuredClone(probe.context),
          configurable: true
        });

        if (!isDefined) {
          throw new Error(`Failed to define original context for probe '${probe.name}'`);
        }

        /*
         * Pass a fresh object for initialize so any captured reference reflects
         * the state at call-time (probe.context is undefined before initialize returns).
         */
        const context = probe.initialize({
          sourceFile: this.sourceFile,
          context: probe.context,
          setEntryPoint
        });
        if (context) {
          probe.context = structuredClone(context);
          ctx.context = probe.context;
          mainCtx.context = probe.context;
        }
      }
    }

    this.probes = probes;

    this.#catchAllProbes = probes.filter(
      (probe) => !probe.nodeTypes || probe.nodeTypes.length === 0
    );

    const allNodeTypes = new Set<ProbeNodeType>(
      probes.flatMap((probe) => probe.nodeTypes ?? [])
    );
    for (const nodeType of allNodeTypes) {
      const list = probes.filter(
        (probe) => !probe.nodeTypes || probe.nodeTypes.length === 0 || probe.nodeTypes.includes(nodeType)
      );
      this.#nodeTypeIndex.set(nodeType, list);
    }
  }

  #getProbeContext(
    probe: Probe
  ): ProbeContext {
    const ctx = this.#probeCtx.get(probe)!;
    ctx.context = probe.context;

    return ctx;
  }

  #getProbeHandler(
    probe: Probe
  ): (node: any, ctx: ProbeMainContext) => ProbeReturn {
    if (typeof probe.main === "function") {
      return probe.main;
    }

    const selectedName = this.#selectedEntryPoints.get(probe);
    const handlerName = (selectedName && selectedName in probe.main)
      ? selectedName
      : "default";

    return probe.main[handlerName];
  }

  #runProbe(
    probe: Probe,
    node: ESTree.Node
  ): ProbeReturn {
    const validationFns = this.#probeValidateFns.get(probe)!;
    const ctx = this.#getProbeContext(probe);

    for (const validateNode of validationFns) {
      const [isMatching, data = null] = validateNode(
        node,
        ctx
      );
      if (!isMatching) {
        continue;
      }

      const mainHandler = this.#getProbeHandler(probe);
      this.#selectedEntryPoints.delete(probe);

      const mainCtx = this.#probeMainCtx.get(probe)!;
      mainCtx.context = probe.context;
      mainCtx.data = data;

      return mainHandler(node, mainCtx);
    }

    return null;
  }

  walk(
    node: ESTree.Node
  ): null | "skip" {
    if (this.#skippedNodes.has(node)) {
      return "skip";
    }

    this.#breakGroups.clear();

    let tracedIdentifierReport: TracedIdentifierReport | null | undefined;
    let tracedIdentifier: string | null | undefined;

    if (isCallExpression(node)) {
      const id = getCallExpressionIdentifier(node, this.#callExprIdentifierOptions);
      if (id !== null) {
        tracedIdentifierReport = this.sourceFile.tracer.getDataFromIdentifier(id);
        tracedIdentifier = id;
      }
    }

    const probesForNode = this.#nodeTypeIndex.get(
      node.type
    ) ?? this.#catchAllProbes;
    for (const probe of probesForNode) {
      if (probe.breakGroup && this.#breakGroups.has(probe.breakGroup)) {
        continue;
      }

      try {
        if (probe.context && tracedIdentifierReport) {
          probe.context[CALL_EXPRESSION_IDENTIFIER] = tracedIdentifier;
          probe.context[CALL_EXPRESSION_DATA] = tracedIdentifierReport;
        }

        const signal = this.#runProbe(probe, node);
        if (signal === ProbeRunner.Signals.Continue) {
          continue;
        }

        if (signal === ProbeRunner.Signals.Skip) {
          return "skip";
        }
        if (signal === ProbeRunner.Signals.Break || probe.breakOnMatch) {
          const breakGroup = probe.breakGroup || null;

          if (breakGroup === null) {
            break;
          }
          else {
            this.#breakGroups.add(breakGroup);
          }
        }
      }
      finally {
        probe.teardown?.(this.#getProbeContext(probe));
        if (probe.context) {
          delete probe.context[CALL_EXPRESSION_DATA];
          delete probe.context[CALL_EXPRESSION_IDENTIFIER];
        }
      }
    }

    return null;
  }

  finalize(): void {
    for (const probe of this.probes) {
      probe.finalize?.(this.#getProbeContext(probe));
      if (Object.hasOwn(probe, kProbeOriginalContext)) {
        probe.context = probe[kProbeOriginalContext];
      }
    }
    this.sourceFile.tracer.removeAllListeners();
  }
}
