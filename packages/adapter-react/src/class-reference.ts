import type { JSXOpeningElement, Node } from '@babel/types'
import type { ClassReference, SourceLocation } from '@deansu/contracts'
import { extractClassExpression } from './class-expression.js'
import { extractStringLiteralClasses } from './class-literal.js'
import type { createJSXStringMapper } from './jsx-string.js'
import { getNodeLocation, getNodeText } from './node-source.js'
import type { ReactSource } from './source.js'

export function extractClassReferences(
  opening: JSXOpeningElement,
  source: ReactSource,
  mapString: ReturnType<typeof createJSXStringMapper>,
  component?: SourceLocation,
): readonly ClassReference[] {
  const references: ClassReference[] = []

  function appendUnresolved(node: Node): void {
    const location = getNodeLocation(node, source)
    const expression = getNodeText(node, source)

    if (!location || expression === undefined) {
      return
    }

    references.push({
      kind: 'unresolved',
      expression,
      location,
      ...(component ? { component } : {}),
    })
  }

  for (const attribute of opening.attributes) {
    if (
      attribute.type !== 'JSXAttribute' ||
      attribute.name.type !== 'JSXIdentifier' ||
      attribute.name.name !== 'className'
    ) {
      continue
    }

    const value = attribute.value

    if (!value) {
      appendUnresolved(attribute)
      continue
    }

    if (value.type === 'StringLiteral') {
      const extracted = extractStringLiteralClasses(
        value,
        source,
        mapString,
        'jsx',
        'static',
        component,
      )

      if (extracted) {
        references.push(...extracted)
      } else {
        appendUnresolved(value)
      }

      continue
    }

    if (value.type === 'JSXExpressionContainer') {
      if (value.expression.type === 'JSXEmptyExpression') {
        appendUnresolved(value)
      } else {
        references.push(...extractClassExpression(value.expression, source, mapString, component))
      }

      continue
    }

    appendUnresolved(value)
  }

  return references
}
