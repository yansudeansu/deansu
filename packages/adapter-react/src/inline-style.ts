import type { JSXElement, Node } from '@babel/types'
import type {
  InlineStyleFinding,
  InlineStyleProperty,
  SourceLocation,
  UnresolvedInlineStyle,
} from '@deansu/contracts'
import { createUnresolvedInlineStyle, extractInlineStyleProperty } from './inline-style-property.js'
import { interpretReactInlineObject } from './inline-style-object.js'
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
  const { name, attributes } = node.openingElement

  // Component props and custom-element properties are not assumed
  // to have ordinary intrinsic element style semantics.
  const hasCustomizedElementAttribute = attributes.some(
    (attribute) =>
      attribute.type === 'JSXAttribute' &&
      attribute.name.type === 'JSXIdentifier' &&
      attribute.name.name === 'is',
  )

  const intrinsic =
    name.type === 'JSXIdentifier' &&
    /^[a-z][a-zA-Z0-9]*$/.test(name.name) &&
    !hasCustomizedElementAttribute

  const hasSpreadAttributes = attributes.some(
    (attribute) => attribute.type === 'JSXSpreadAttribute',
  )

  const styleAttributeCount = attributes.filter(
    (attribute) =>
      attribute.type === 'JSXAttribute' &&
      attribute.name.type === 'JSXIdentifier' &&
      attribute.name.name === 'style',
  ).length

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

    const authoredEntries = extractInlineStyleEntries(expression, source)

    // An empty object is only established as empty inline
    // styling when the element has supported style semantics.
    // Custom component props remain authored, unresolved evidence.
    const unresolvedEmptyExpression =
      !intrinsic && authoredEntries.length === 0
        ? createUnresolvedInlineStyle(expression, source)
        : undefined

    const entries = unresolvedEmptyExpression ? [unresolvedEmptyExpression] : authoredEntries

    const interpretation =
      intrinsic && expression.type === 'ObjectExpression'
        ? interpretReactInlineObject(entries)
        : undefined

    findings.push({
      location,
      element,
      ...(component ? { component } : {}),
      entries,
      ...(interpretation
        ? {
            declarationInputs: {
              languageId: 'css' as const,
              declarations: interpretation.declarations,
              complete:
                interpretation.complete &&
                expression.type === 'ObjectExpression' &&
                entries.length === expression.properties.length &&
                !hasSpreadAttributes &&
                styleAttributeCount === 1,
            },
          }
        : {}),
    })
  }

  // A JSX spread may supply a style property even when no
  // explicit style attribute is present. Preserve this authored
  // uncertainty without evaluating the spread expression.
  if (styleAttributeCount === 0 && hasSpreadAttributes) {
    for (const attribute of attributes) {
      if (attribute.type !== 'JSXSpreadAttribute') continue

      const unresolved = createUnresolvedInlineStyle(attribute, source)
      if (!unresolved) continue

      findings.push({
        location: unresolved.location,
        element,
        ...(component ? { component } : {}),
        entries: [unresolved],
      })
    }
  }

  return findings
}
