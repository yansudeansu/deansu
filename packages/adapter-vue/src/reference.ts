import { mapAttributeValue } from '@deansu/adapter-utils'
import type {
  AnalysisDiagnostic,
  ClassReference,
  MarkupAttribute,
  MarkupElement,
} from '@deansu/contracts'
import type { VueSource } from './source.js'

type StaticClassReference = Extract<ClassReference, { kind: 'static' }>

interface ClassReferenceResult {
  readonly classReferences: readonly StaticClassReference[]
  readonly diagnostics: readonly AnalysisDiagnostic[]
}

function extractAttributeReferences(
  attribute: MarkupAttribute,
  source: VueSource,
  diagnostics: AnalysisDiagnostic[],
): readonly StaticClassReference[] {
  const names = attribute.value.match(/[^\t\n\f\r ]+/g) ?? []

  if (names.length === 0) {
    return []
  }

  if (!attribute.valueLocation) {
    diagnostics.push({
      code: 'vue-class-location-unavailable',
      severity: 'warning',
      message: 'Unable to locate the original class attribute value',
      source: 'vue',
      ...(attribute.location ? { location: attribute.location } : {}),
    })

    return []
  }

  const { start, end } = attribute.valueLocation.range
  const { value, ranges } = mapAttributeValue(source.read(start.offset, end.offset))
  const tokens = [...value.matchAll(/[^\t\n\f\r ]+/g)]

  if (tokens.length !== names.length || tokens.some((token, index) => token[0] !== names[index])) {
    diagnostics.push({
      code: 'vue-class-source-mismatch',
      severity: 'warning',
      message: 'Unable to map the normalized class value to its original source',
      source: 'vue',
      location: attribute.valueLocation,
    })

    return []
  }

  return tokens.map(({ 0: name, index }): StaticClassReference => {
    const firstRange = ranges[index]
    const lastRange = ranges[index + name.length - 1]

    if (!firstRange || !lastRange) {
      throw new Error('Missing class reference source mapping')
    }

    return {
      kind: 'static',
      name,
      location: source.location(
        start.offset + firstRange.startOffset,
        start.offset + lastRange.endOffset,
      ),
    }
  })
}

export function extractClassReferences(
  elements: readonly MarkupElement[],
  source: VueSource,
): ClassReferenceResult {
  const references: StaticClassReference[] = []
  const diagnostics: AnalysisDiagnostic[] = []

  function visit(element: MarkupElement): void {
    for (const attribute of element.attributes) {
      if (
        attribute.name === 'class' &&
        attribute.namespace === undefined &&
        attribute.prefix === undefined
      ) {
        references.push(...extractAttributeReferences(attribute, source, diagnostics))
      }
    }

    element.children.forEach(visit)
    element.templateContent?.forEach(visit)
  }

  elements.forEach(visit)

  return {
    classReferences: references.sort(
      (left, right) => left.location.range.start.offset - right.location.range.start.offset,
    ),
    diagnostics,
  }
}
