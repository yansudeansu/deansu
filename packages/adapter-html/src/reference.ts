import type {
  AnalysisDiagnostic,
  ClassReference,
  MarkupAttribute,
  MarkupElement,
} from '@deansu/contracts'
import { mapAttributeValue } from '@deansu/adapter-utils'
import { visitElements } from './element.js'
import type { HtmlSourceReader } from './source.js'

type StaticClassReference = Extract<ClassReference, { kind: 'static' }>

interface ClassReferenceResult {
  readonly classReferences: readonly ClassReference[]
  readonly diagnostics: readonly AnalysisDiagnostic[]
}

function isClassAttribute(attribute: MarkupAttribute): boolean {
  return (
    attribute.name === 'class' &&
    attribute.namespace === undefined &&
    attribute.prefix === undefined
  )
}

function extractAttributeReferences(
  attribute: MarkupAttribute,
  source: HtmlSourceReader,
  diagnostics: AnalysisDiagnostic[],
): readonly StaticClassReference[] {
  if (!/[^\t\n\f\r ]/.test(attribute.value)) {
    return []
  }

  if (!attribute.valueLocation) {
    diagnostics.push({
      code: 'html-class-location-unavailable',
      severity: 'warning',
      message: 'Unable to locate the original class attribute value',
      source: 'html',
      ...(attribute.location ? { location: attribute.location } : {}),
    })

    return []
  }

  const { start, end } = attribute.valueLocation.range
  const { text } = source.read({
    startOffset: start.offset,
    endOffset: end.offset,
  })

  const { value, ranges } = mapAttributeValue(text)

  if (value !== attribute.value) {
    diagnostics.push({
      code: 'html-class-source-mismatch',
      severity: 'warning',
      message: 'Unable to map the normalized class value to its original source',
      source: 'html',
      location: attribute.valueLocation,
    })

    return []
  }

  return Array.from(
    value.matchAll(/[^\t\n\f\r ]+/g),
    ({ 0: name, index }): StaticClassReference => {
      const firstRange = ranges[index]
      const lastRange = ranges[index + name.length - 1]

      if (!firstRange || !lastRange) {
        throw new Error('Missing class reference source mapping')
      }

      return {
        kind: 'static',
        name,
        location: source.resolveLocation(
          start.offset + firstRange.startOffset,
          start.offset + lastRange.endOffset,
        ),
      }
    },
  )
}

export function extractClassReferences(
  elements: readonly MarkupElement[],
  source: HtmlSourceReader,
): ClassReferenceResult {
  const references = new Map<string, StaticClassReference>()
  const diagnostics: AnalysisDiagnostic[] = []

  visitElements(elements, (element) => {
    element.attributes.filter(isClassAttribute).forEach((attribute) => {
      extractAttributeReferences(attribute, source, diagnostics).forEach((reference) => {
        const { uri, range } = reference.location

        const key = JSON.stringify([uri, range.start.offset, range.end.offset, reference.name])

        references.set(key, reference)
      })
    })
  })

  return {
    classReferences: [...references.values()].sort(
      (left, right) => left.location.range.start.offset - right.location.range.start.offset,
    ),
    diagnostics,
  }
}
