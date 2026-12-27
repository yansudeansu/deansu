import type { JSXElement, Node } from '@babel/types'
import type {
  InlineStyleFinding,
  InlineStyleProperty,
  SourceLocation,
  UnresolvedInlineStyle,
} from '@deansu/contracts'
import { createUnresolvedInlineStyle, extractInlineStyleProperty } from './inline-style-property.js'
import { getNodeLocation } from './node-source.js'
import type { ReactSource } from './source.js'

function extractInlineStyleEntries(
  node: Node,
  source: ReactSource,
): readonly (InlineStyleProperty | UnresolvedInlineStyle)[] {
  if (node.type === 'ObjectExpression') {
    return node.properties.flatMap((member) => {
      const entry = extractInlineStyleProperty(member, source)

      return entry ? [entry] : []
    })
  }

  const unresolved = createUnresolvedInlineStyle(node, source)

  return unresolved ? [unresolved] : []
}

export function extractInlineStyles(
  node: JSXElement,
  source: ReactSource,
  component?: SourceLocation,
): readonly InlineStyleFinding[] {
  const element = getNodeLocation(node, source)

  if (!element) {
    return []
  }

  const findings: InlineStyleFinding[] = []

  for (const attribute of node.openingElement.attributes) {
    if (
      attribute.type !== 'JSXAttribute' ||
      attribute.name.type !== 'JSXIdentifier' ||
      attribute.name.name !== 'style'
    ) {
      continue
    }

    const location = getNodeLocation(attribute, source)

    if (!location) {
      continue
    }

    const value = attribute.value
    const expression =
      value?.type === 'JSXExpressionContainer' && value.expression.type !== 'JSXEmptyExpression'
        ? value.expression
        : (value ?? attribute)

    findings.push({
      location,
      element,
      ...(component ? { component } : {}),
      entries: extractInlineStyleEntries(expression, source),
    })
  }

  return findings
}
