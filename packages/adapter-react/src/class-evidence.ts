import type { JSXOpeningElement, Node } from '@babel/types'
import { createClassEvidence } from '@deansu/adapter-utils'
import type { MarkupClassEvidence, MarkupElementIdentity } from '@deansu/contracts'
import { analyzeClassExpression } from './class-expression.js'
import { createJSXStringMapper } from './jsx-string.js'
import type { ReactSource } from './source.js'

export function resolveElementIdentity(opening: JSXOpeningElement): MarkupElementIdentity {
  const name = opening.name

  if (name.type === 'JSXMemberExpression') {
    return 'component'
  }

  if (name.type !== 'JSXIdentifier') {
    return 'unknown'
  }

  if (/^[A-Z]/.test(name.name)) {
    return 'component'
  }

  if (/^[a-z]/.test(name.name) && !name.name.includes('-')) {
    return 'native'
  }

  return 'unknown'
}

/**
 * Establishes authored class membership for supported intrinsic JSX elements.
 * Component props are not evidence of rendered DOM class membership.
 */
export function analyzeElementClassEvidence(
  opening: JSXOpeningElement,
  source: ReactSource,
): MarkupClassEvidence {
  if (resolveElementIdentity(opening) !== 'native') {
    return createClassEvidence([], [], false)
  }

  let evidence = createClassEvidence([], [], true)
  let literalClassEvidence = createClassEvidence([], [], true)
  let uncertainClassAttribute = false
  const mapString = createJSXStringMapper()

  function applyUnknownSpread(): void {
    evidence = createClassEvidence([], [...evidence.established, ...evidence.possible], false)
    literalClassEvidence = createClassEvidence(
      [],
      [...literalClassEvidence.established, ...literalClassEvidence.possible],
      false,
    )
    uncertainClassAttribute = true
  }

  function applySpread(node: Node, depth = 0): void {
    if (depth >= 64) {
      applyUnknownSpread()
      return
    }

    switch (node.type) {
      case 'ParenthesizedExpression':
      case 'TSAsExpression':
      case 'TSSatisfiesExpression':
      case 'TSNonNullExpression':
        applySpread(node.expression, depth + 1)
        return

      case 'ObjectExpression':
        for (const member of node.properties) {
          if (member.type === 'SpreadElement') {
            applySpread(member.argument, depth + 1)
            continue
          }

          const key =
            member.key.type === 'StringLiteral'
              ? member.key.value
              : !member.computed && member.key.type === 'Identifier'
                ? member.key.name
                : undefined

          if (member.computed && key === undefined) {
            applyUnknownSpread()
            continue
          }

          if (key !== 'className' && key !== 'class') {
            continue
          }

          let memberEvidence: MarkupClassEvidence

          if (
            member.type === 'ObjectProperty' &&
            member.value.type !== 'AssignmentPattern' &&
            member.value.type !== 'ArrayPattern' &&
            member.value.type !== 'ObjectPattern' &&
            member.value.type !== 'RestElement' &&
            member.value.type !== 'VoidPattern'
          ) {
            memberEvidence = analyzeClassExpression(member.value, source, mapString).evidence
          } else {
            memberEvidence = createClassEvidence([], [], false)
          }

          if (key === 'class') {
            literalClassEvidence = memberEvidence
            uncertainClassAttribute = true
          } else {
            evidence = memberEvidence
          }
        }
        return

      case 'NullLiteral':
      case 'BooleanLiteral':
      case 'NumericLiteral':
      case 'StringLiteral':
      case 'BigIntLiteral':
        return

      default:
        applyUnknownSpread()
    }
  }

  for (const attribute of opening.attributes) {
    if (attribute.type === 'JSXSpreadAttribute') {
      applySpread(attribute.argument)
      continue
    }

    if (attribute.name.type !== 'JSXIdentifier') {
      continue
    }

    const key = attribute.name.name

    if (key !== 'className' && key !== 'class') {
      continue
    }

    const value = attribute.value
    let attributeEvidence: MarkupClassEvidence

    if (!value) {
      attributeEvidence = createClassEvidence([], [], true)
    } else if (value.type === 'StringLiteral') {
      attributeEvidence = createClassEvidence([value.value], [], true)
    } else if (
      value.type === 'JSXExpressionContainer' &&
      value.expression.type !== 'JSXEmptyExpression'
    ) {
      attributeEvidence = analyzeClassExpression(value.expression, source, mapString).evidence
    } else {
      attributeEvidence = createClassEvidence([], [], false)
    }

    if (key === 'class') {
      literalClassEvidence = attributeEvidence
      uncertainClassAttribute = true
    } else {
      evidence = attributeEvidence
    }
  }

  return uncertainClassAttribute
    ? createClassEvidence(
        [],
        [
          ...evidence.established,
          ...evidence.possible,
          ...literalClassEvidence.established,
          ...literalClassEvidence.possible,
        ],
        false,
      )
    : evidence
}
