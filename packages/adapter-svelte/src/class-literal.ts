import {
  extractMappedClassTokens,
  mapAttributeValue,
  mapJavaScriptString,
} from '@deansu/adapter-utils'
import type { MappedString } from '@deansu/adapter-utils'
import type { ClassReference } from '@deansu/contracts'
import type { SvelteSource } from './source.js'

export type ClassCertainty = 'static' | 'possible'

function extractMappedClasses(
  mapped: MappedString,
  start: number,
  source: SvelteSource,
  kind: ClassCertainty,
): readonly ClassReference[] | undefined {
  const references: ClassReference[] = []

  const tokens = extractMappedClassTokens(mapped)

  if (!tokens) {
    return undefined
  }

  for (const { name, startOffset, endOffset } of tokens) {
    references.push({
      kind,
      name,
      location: source.location(start + startOffset, start + endOffset),
      component: source.component,
    })
  }

  return references
}

export function extractAttributeClasses(
  start: number,
  end: number,
  value: string,
  source: SvelteSource,
  kind: ClassCertainty = 'static',
): readonly ClassReference[] | undefined {
  const mapped = mapAttributeValue(source.read(start, end))

  if (mapped.value !== value.replace(/\r\n?/g, '\n')) {
    return undefined
  }

  return extractMappedClasses(mapped, start, source, kind)
}

export function extractJavaScriptClasses(
  start: number,
  end: number,
  value: string,
  source: SvelteSource,
  kind: ClassCertainty,
  context: 'string' | 'template' = 'string',
): readonly ClassReference[] | undefined {
  const mapped = mapJavaScriptString(source.read(start, end), value, context)

  return mapped ? extractMappedClasses(mapped, start, source, kind) : undefined
}
