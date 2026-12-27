import type { StringLiteral, TemplateLiteral } from '@babel/types'
import type { ClassReference, SourceLocation } from '@deansu/contracts'
import { extractClassTokens } from './class-token.js'
import { mapJavaScriptString } from './javascript-string.js'
import type { createJSXStringMapper } from './jsx-string.js'
import { getNodeLocation } from './node-source.js'
import type { ReactSource } from './source.js'

export function extractStringLiteralClasses(
  node: StringLiteral,
  source: ReactSource,
  mapString: ReturnType<typeof createJSXStringMapper>,
  context: 'jsx' | 'javascript',
  kind: 'static' | 'possible',
  component?: SourceLocation,
): readonly ClassReference[] | undefined {
  const location = getNodeLocation(node, source)

  if (!location) {
    return undefined
  }

  const start = location.range.start.offset + 1
  const end = location.range.end.offset - 1

  if (end < start) {
    return undefined
  }

  const raw = source.read(start, end)
  const mapped =
    context === 'jsx' ? mapString(raw, node.value) : mapJavaScriptString(raw, node.value, 'string')

  return mapped ? extractClassTokens(mapped, start, source, kind, component) : undefined
}

export function extractTemplateLiteralClasses(
  node: TemplateLiteral,
  source: ReactSource,
  kind: 'static' | 'possible',
  component?: SourceLocation,
): readonly ClassReference[] | undefined {
  if (node.expressions.length !== 0 || node.quasis.length !== 1) {
    return undefined
  }

  const quasi = node.quasis[0]

  if (!quasi || typeof quasi.value.cooked !== 'string') {
    return undefined
  }

  const location = getNodeLocation(quasi, source)

  if (!location) {
    return undefined
  }

  const start = location.range.start.offset
  const end = location.range.end.offset
  const raw = source.read(start, end)
  const mapped = mapJavaScriptString(raw, quasi.value.cooked, 'template')

  return mapped ? extractClassTokens(mapped, start, source, kind, component) : undefined
}
