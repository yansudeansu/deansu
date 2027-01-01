import type { Expression } from '@babel/types'
import {
  classifyPrimitiveTruthiness,
  createClassEvidence,
  mergeAlternativeClassEvidence,
} from '@deansu/adapter-utils'
import type { ClassReference, MarkupClassEvidence, SourceLocation } from '@deansu/contracts'
import { extractComposedClasses } from './class-composition.js'
import { extractStringLiteralClasses, extractTemplateLiteralClasses } from './class-literal.js'
import type { createJSXStringMapper } from './jsx-string.js'
import { getNodeLocation, getNodeText } from './node-source.js'
import type { ReactSource } from './source.js'

const maxExpressionDepth = 64

type PrimitiveValue = string | number | boolean | null

function readPrimitiveValue(node: Expression, depth: number): PrimitiveValue | undefined {
  if (depth >= maxExpressionDepth) {
    return undefined
  }

  switch (node.type) {
    case 'StringLiteral':
    case 'NumericLiteral':
    case 'BooleanLiteral':
      return node.value

    case 'NullLiteral':
      return null

    case 'ParenthesizedExpression':
    case 'TSAsExpression':
    case 'TSSatisfiesExpression':
    case 'TSNonNullExpression':
      return readPrimitiveValue(node.expression, depth + 1)

    default:
      return undefined
  }
}

interface ClassExpressionAnalysis {
  readonly references: readonly ClassReference[]
  readonly evidence: MarkupClassEvidence
}

export function analyzeClassExpression(
  expression: Expression,
  source: ReactSource,
  mapString: ReturnType<typeof createJSXStringMapper>,
  component?: SourceLocation,
): ClassExpressionAnalysis {
  function unresolved(node: Expression, complete = false): ClassExpressionAnalysis {
    const location = getNodeLocation(node, source)
    const text = getNodeText(node, source)

    return {
      references:
        location && text !== undefined
          ? [
              {
                kind: 'unresolved',
                expression: text,
                location,
                ...(component ? { component } : {}),
              },
            ]
          : [],
      evidence: createClassEvidence([], [], complete),
    }
  }

  function fromReferences(
    node: Expression,
    references: readonly ClassReference[] | undefined,
  ): ClassExpressionAnalysis {
    if (!references) {
      return unresolved(node)
    }

    return {
      references,
      evidence: createClassEvidence(
        references.flatMap((reference) => (reference.kind === 'static' ? [reference.name] : [])),
        references.flatMap((reference) => (reference.kind === 'possible' ? [reference.name] : [])),
        references.every((reference) => reference.kind !== 'unresolved'),
      ),
    }
  }

  function alternatives(outcomes: readonly ClassExpressionAnalysis[]): ClassExpressionAnalysis {
    return {
      references: outcomes.flatMap((outcome) =>
        outcome.references.map((reference): ClassReference =>
          reference.kind === 'static' ? { ...reference, kind: 'possible' } : reference,
        ),
      ),
      evidence: mergeAlternativeClassEvidence(outcomes.map((outcome) => outcome.evidence)),
    }
  }

  function visit(node: Expression, depth: number): ClassExpressionAnalysis {
    if (depth >= maxExpressionDepth) {
      return unresolved(node)
    }

    switch (node.type) {
      case 'StringLiteral':
        return fromReferences(
          node,
          extractStringLiteralClasses(node, source, mapString, 'javascript', 'static', component),
        )

      case 'TemplateLiteral':
        return fromReferences(
          node,
          extractTemplateLiteralClasses(node, source, 'static', component) ??
            extractComposedClasses(node, source, 'static', component, depth),
        )

      case 'BinaryExpression':
        return fromReferences(
          node,
          extractComposedClasses(node, source, 'static', component, depth),
        )

      case 'ConditionalExpression': {
        const consequent = visit(node.consequent, depth + 1)
        const alternate = visit(node.alternate, depth + 1)
        const combined = alternatives([consequent, alternate])
        const test = readPrimitiveValue(node.test, depth + 1)

        if (test === undefined) {
          return combined
        }

        return {
          references: combined.references,
          evidence:
            classifyPrimitiveTruthiness(test) === 'truthy'
              ? consequent.evidence
              : alternate.evidence,
        }
      }

      case 'LogicalExpression': {
        const left = node.operator === '&&' ? unresolved(node.left) : visit(node.left, depth + 1)
        const right = visit(node.right, depth + 1)
        const combined = alternatives([left, right])
        const value = readPrimitiveValue(node.left, depth + 1)

        if (value === undefined) {
          return combined
        }

        const truthiness = classifyPrimitiveTruthiness(value)
        const selectsRight =
          node.operator === '&&'
            ? truthiness === 'truthy'
            : node.operator === '||'
              ? truthiness === 'falsy'
              : value === null

        return {
          references: combined.references,
          evidence: selectsRight
            ? right.evidence
            : node.operator === '&&'
              ? visit(node.left, depth + 1).evidence
              : left.evidence,
        }
      }

      case 'NullLiteral':
      case 'BooleanLiteral':
        return unresolved(node, true)

      case 'ParenthesizedExpression':
      case 'TSAsExpression':
      case 'TSSatisfiesExpression':
      case 'TSNonNullExpression':
        return visit(node.expression, depth + 1)

      default:
        return unresolved(node)
    }
  }

  return visit(expression, 0)
}

export function extractClassExpression(
  expression: Expression,
  source: ReactSource,
  mapString: ReturnType<typeof createJSXStringMapper>,
  component?: SourceLocation,
): readonly ClassReference[] {
  return analyzeClassExpression(expression, source, mapString, component).references
}
