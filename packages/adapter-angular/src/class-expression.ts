import {
  Binary,
  Conditional,
  LiteralArray,
  LiteralMap,
  LiteralPrimitive,
  ParenthesizedExpression,
  TemplateLiteral,
  type AST,
} from '@angular/compiler'
import { createClassEvidence, mergeAlternativeClassEvidence } from '@deansu/adapter-utils'
import type { ClassReference, MarkupClassEvidence, SourceLocation } from '@deansu/contracts'
import type { AngularAttributeValueSource } from './attribute-value-mapping.js'
import { extractComposedClasses, readCompleteStringComposition } from './class-composition.js'
import {
  classifyClassOperations,
  contributionFromEvidence,
  createNgClassStringContribution,
  mergeAlternativeClassContributions,
  type ClassContribution,
  type ClassOperation,
} from './class-contribution.js'
import { extractClassTokens, type ClassWhitespaceMode } from './class-token.js'
import {
  createMapPropertySource,
  createStringLiteralSource,
  createTemplateLiteralSource,
} from './expression-literal-mapping.js'
import { classifyExpressionTruthiness, selectLogicalOperand } from './expression-truthiness.js'
import { createUnresolvedExpressionReference } from './unresolved-class.js'

const maxExpressionDepth = 64

type ClassCollectionMode = 'native' | 'ng-class'

interface ClassExpressionAnalysis {
  readonly references: readonly ClassReference[] | undefined
  readonly evidence: MarkupClassEvidence
  readonly contribution: ClassContribution
}

export function analyzeClassExpression(
  expression: AST,
  source: AngularAttributeValueSource,
  component?: SourceLocation,
  allowCollections = false,
  collectionMode?: ClassCollectionMode,
  whitespaceMode: ClassWhitespaceMode = collectionMode === 'ng-class' ? 'angular' : 'css',
): ClassExpressionAnalysis {
  function fromReferences(
    references: readonly ClassReference[] | undefined,
  ): ClassExpressionAnalysis {
    const evidence = createClassEvidence(
      references?.flatMap((reference) => (reference.kind === 'static' ? [reference.name] : [])) ??
        [],
      references?.flatMap((reference) => (reference.kind === 'possible' ? [reference.name] : [])) ??
        [],
      references !== undefined && references.every((reference) => reference.kind !== 'unresolved'),
    )

    return {
      references,
      evidence,
      contribution: contributionFromEvidence(evidence),
    }
  }

  function unresolved(node: AST): ClassExpressionAnalysis {
    const reference = createUnresolvedExpressionReference(node, source, component)

    return fromReferences(reference === undefined ? undefined : [reference])
  }

  function combineReferences(
    outcomes: readonly ClassExpressionAnalysis[],
    possible = false,
  ): readonly ClassReference[] | undefined {
    const references: ClassReference[] = []

    for (const outcome of outcomes) {
      if (outcome.references === undefined) {
        return undefined
      }

      for (const reference of outcome.references) {
        references.push(
          possible && reference.kind === 'static' ? { ...reference, kind: 'possible' } : reference,
        )
      }
    }

    return references
  }

  function alternatives(outcomes: readonly ClassExpressionAnalysis[]): ClassExpressionAnalysis {
    const references = combineReferences(outcomes, true)

    const evidence =
      references === undefined
        ? createClassEvidence([], [], false)
        : mergeAlternativeClassEvidence(outcomes.map((outcome) => outcome.evidence))

    return {
      references,
      evidence,
      contribution:
        references === undefined
          ? contributionFromEvidence(evidence)
          : mergeAlternativeClassContributions(outcomes.map((outcome) => outcome.contribution)),
    }
  }

  function mergeArrayEntryAlternatives(
    alternatives: readonly ClassContribution[],
  ): ClassContribution {
    const merged = mergeAlternativeClassContributions(alternatives)
    const operations = new Map<string, readonly ClassOperation[]>()

    for (const [name, values] of merged.operations) {
      operations.set(
        name,
        values.filter((operation) => operation !== 'disable'),
      )
    }

    return {
      operations,
      complete: merged.complete,
      ...(merged.rawKeys === undefined
        ? {}
        : {
            rawKeys: {
              operations: new Map(
                [...merged.rawKeys.operations].map(([name, values]) => [
                  name,
                  values.filter((operation) => operation !== 'disable'),
                ]),
              ),
              complete: merged.rawKeys.complete,
            },
          }),
    }
  }

  function normalizeArrayEntry(
    entry: AST,
    depth: number,
    mode: ClassCollectionMode,
  ): ClassContribution {
    const operations = new Map<string, readonly ClassOperation[]>()

    if (depth >= maxExpressionDepth) {
      return { operations, complete: false }
    }

    if (entry instanceof ParenthesizedExpression) {
      return normalizeArrayEntry(entry.expression, depth + 1, mode)
    }

    if (entry instanceof Conditional) {
      const truthiness = classifyExpressionTruthiness(entry.condition)

      if (truthiness !== 'unknown') {
        return normalizeArrayEntry(
          truthiness === 'truthy' ? entry.trueExp : entry.falseExp,
          depth + 1,
          mode,
        )
      }

      return mergeArrayEntryAlternatives([
        normalizeArrayEntry(entry.trueExp, depth + 1, mode),
        normalizeArrayEntry(entry.falseExp, depth + 1, mode),
      ])
    }

    if (entry instanceof Binary) {
      if (entry.operation === '&&' || entry.operation === '||' || entry.operation === '??') {
        const selected = selectLogicalOperand(entry, depth)

        if (selected !== 'unknown') {
          return normalizeArrayEntry(
            selected === 'right' ? entry.right : entry.left,
            depth + 1,
            mode,
          )
        }

        return mergeArrayEntryAlternatives([
          normalizeArrayEntry(entry.left, depth + 1, mode),
          normalizeArrayEntry(entry.right, depth + 1, mode),
        ])
      }
    }

    const value =
      entry instanceof LiteralPrimitive
        ? entry.value
        : readCompleteStringComposition(entry, source, depth)

    if (mode === 'ng-class' && typeof value !== 'string') {
      return { operations, complete: false }
    }

    if (typeof value !== 'string' && typeof value !== 'number') {
      return { operations, complete: false }
    }

    const key = String(value)
    const rawKeys =
      mode === 'ng-class'
        ? {
            operations: new Map<string, readonly ClassOperation[]>([[key, ['enable']]]),
            complete: true,
          }
        : undefined

    if (mode === 'native' && (key.length === 0 || key.includes(' '))) {
      return { operations, complete: true }
    }

    const names = createClassEvidence([key], [], true).established

    if (mode === 'native' && (names.length !== 1 || names[0] !== key)) {
      return { operations, complete: false }
    }

    if (mode === 'ng-class' && /[^\S\t\n\f\r ]/u.test(key)) {
      return {
        operations,
        complete: false,
        ...(rawKeys === undefined ? {} : { rawKeys }),
      }
    }

    for (const name of names) {
      operations.set(name, ['enable'])
    }

    return {
      operations,
      complete: true,
      ...(rawKeys === undefined ? {} : { rawKeys }),
    }
  }

  function visitArray(node: LiteralArray, depth: number): ClassExpressionAnalysis {
    const outcomes = node.expressions.map((entry) => visit(entry, depth + 1, false))
    const references = combineReferences(outcomes)

    const evidence =
      references === undefined
        ? createClassEvidence([], [], false)
        : createClassEvidence(
            outcomes.flatMap((outcome) => outcome.evidence.established),
            outcomes.flatMap((outcome) => outcome.evidence.possible),
            outcomes.every((outcome) => outcome.evidence.complete),
          )

    let contribution = contributionFromEvidence(evidence)

    if (collectionMode !== undefined && references !== undefined) {
      const mode = collectionMode
      const entries = node.expressions.map((entry) => normalizeArrayEntry(entry, depth + 1, mode))

      function combineEntries(contributions: readonly ClassContribution[]): ClassContribution {
        const operations = new Map<string, readonly ClassOperation[]>()

        for (const entry of contributions) {
          for (const [name, entryOperations] of entry.operations) {
            const previous = operations.get(name)

            if (
              (previous?.length === 1 && previous[0] === 'enable') ||
              (entryOperations.length === 1 && entryOperations[0] === 'enable')
            ) {
              operations.set(name, ['enable'])
            } else {
              operations.set(name, [...new Set([...(previous ?? []), ...entryOperations])])
            }
          }
        }

        return {
          operations,
          complete: contributions.every((entry) => entry.complete),
        }
      }

      contribution = {
        ...combineEntries(entries),
        ...(mode === 'ng-class'
          ? {
              rawKeys: combineEntries(
                entries.map(
                  (entry) =>
                    entry.rawKeys ?? {
                      operations: new Map(),
                      complete: false,
                    },
                ),
              ),
            }
          : {}),
      }
    }

    return {
      references,
      evidence,
      contribution,
    }
  }

  function visitMap(node: LiteralMap): ClassExpressionAnalysis {
    if (node.keys.length !== node.values.length) {
      return unresolved(node)
    }

    const names = new Set<string>()

    for (const key of node.keys) {
      if (key.kind !== 'property' || names.has(key.key)) {
        return unresolved(node)
      }

      names.add(key.key)
    }

    const references: ClassReference[] = []
    const operations = new Map<string, readonly ClassOperation[]>()
    const rawOperations = new Map<string, readonly ClassOperation[]>()
    let complete = true

    for (const [index, key] of node.keys.entries()) {
      const value = node.values[index]

      if (key.kind !== 'property' || value === undefined) {
        return unresolved(node)
      }

      const literal = createMapPropertySource(key, source)

      if (literal === undefined) {
        return unresolved(node)
      }

      if (collectionMode !== undefined) {
        const names = createClassEvidence([key.key], [], true).established
        const classOperations = classifyClassOperations(value, collectionMode)

        if (collectionMode === 'ng-class') {
          rawOperations.set(key.key, classOperations)
        }

        if (collectionMode === 'native' && key.key.includes(' ')) {
          // Native class-map normalization rejects keys containing spaces.
        } else if (collectionMode === 'native' && (names.length !== 1 || names[0] !== key.key)) {
          // Other whitespace cannot safely be represented as one class token.
          complete = false
        } else if (collectionMode === 'ng-class' && /[^\S\t\n\f\r ]/u.test(key.key)) {
          // NgClass uses broader whitespace splitting than CSS class tokens.
          complete = false
        } else {
          for (const name of names) {
            operations.set(name, [
              ...new Set([...(operations.get(name) ?? []), ...classOperations]),
            ])
          }
        }
      }

      const truthiness = classifyExpressionTruthiness(value)

      if (truthiness === 'falsy') {
        continue
      }

      references.push(
        ...extractClassTokens(
          literal,
          truthiness === 'unknown' ? 'possible' : 'static',
          component,
          whitespaceMode,
        ),
      )
    }

    const analysis = fromReferences(references)

    return collectionMode === undefined
      ? analysis
      : {
          ...analysis,
          contribution: {
            operations,
            complete,
            ...(collectionMode === 'ng-class'
              ? {
                  rawKeys: {
                    operations: rawOperations,
                    complete: true,
                  },
                }
              : {}),
          },
        }
  }

  function withStringContribution(
    analysis: ClassExpressionAnalysis,
    node: AST,
    depth: number,
    collections: boolean,
  ): ClassExpressionAnalysis {
    if (!collections || analysis.references === undefined) {
      return analysis
    }

    if (collectionMode === 'native' && node instanceof LiteralPrimitive && node.value == null) {
      return {
        ...analysis,
        contribution: {
          operations: new Map(),
          complete: true,
        },
      }
    }

    if (collectionMode !== 'ng-class') {
      return analysis
    }

    const value =
      node instanceof LiteralPrimitive
        ? node.value == null
          ? ''
          : node.value
        : readCompleteStringComposition(node, source, depth)

    return typeof value === 'string'
      ? {
          ...analysis,
          contribution: createNgClassStringContribution(value),
        }
      : analysis
  }

  function visit(node: AST, depth: number, collections: boolean): ClassExpressionAnalysis {
    if (depth >= maxExpressionDepth) {
      return unresolved(node)
    }

    if (node instanceof LiteralPrimitive) {
      const literal = createStringLiteralSource(node, source)

      return withStringContribution(
        literal === undefined
          ? unresolved(node)
          : fromReferences(extractClassTokens(literal, 'static', component, whitespaceMode)),
        node,
        depth,
        collections,
      )
    }

    if (node instanceof TemplateLiteral) {
      const literal = createTemplateLiteralSource(node, source)

      if (literal !== undefined) {
        return withStringContribution(
          fromReferences(extractClassTokens(literal, 'static', component, whitespaceMode)),
          node,
          depth,
          collections,
        )
      }

      const composed = extractComposedClasses(
        node,
        source,
        'static',
        component,
        depth,
        whitespaceMode,
      )

      return withStringContribution(
        composed === undefined ? unresolved(node) : fromReferences(composed),
        node,
        depth,
        collections,
      )
    }

    if (node instanceof ParenthesizedExpression) {
      return visit(node.expression, depth + 1, collections)
    }

    if (node instanceof Conditional) {
      const consequent = visit(node.trueExp, depth + 1, collections)
      const alternate = visit(node.falseExp, depth + 1, collections)
      const combined = alternatives([consequent, alternate])
      const truthiness = classifyExpressionTruthiness(node.condition)

      if (truthiness === 'unknown' || combined.references === undefined) {
        return combined
      }

      const selected = truthiness === 'truthy' ? consequent : alternate

      return {
        ...selected,
        references: combined.references,
      }
    }

    if (node instanceof Binary) {
      if (node.operation === '+') {
        const composed = extractComposedClasses(
          node,
          source,
          'static',
          component,
          depth,
          whitespaceMode,
        )

        return withStringContribution(
          composed === undefined ? unresolved(node) : fromReferences(composed),
          node,
          depth,
          collections,
        )
      }

      if (node.operation === '&&' || node.operation === '||' || node.operation === '??') {
        const left =
          node.operation === '&&' ? unresolved(node.left) : visit(node.left, depth + 1, collections)
        const right = visit(node.right, depth + 1, collections)
        const combined = alternatives([left, right])

        if (combined.references === undefined) {
          return combined
        }

        const operand = selectLogicalOperand(node, depth)

        if (operand === 'unknown') {
          return combined
        }

        const selected =
          operand === 'right'
            ? right
            : node.operation === '&&'
              ? visit(node.left, depth + 1, collections)
              : left

        return {
          ...selected,
          references: combined.references,
        }
      }
    }

    if (collections) {
      if (node instanceof LiteralArray) {
        return visitArray(node, depth)
      }

      if (node instanceof LiteralMap) {
        return visitMap(node)
      }
    }

    return unresolved(node)
  }

  return visit(expression, 0, allowCollections)
}

export function extractClassExpression(
  expression: AST,
  source: AngularAttributeValueSource,
  component?: SourceLocation,
  allowCollections = false,
  whitespaceMode: ClassWhitespaceMode = 'css',
): readonly ClassReference[] | undefined {
  return analyzeClassExpression(
    expression,
    source,
    component,
    allowCollections,
    undefined,
    whitespaceMode,
  ).references
}
