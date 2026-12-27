import type { MarkupElement, SelectorCompound, SelectorTest } from '@deansu/contracts'

export type SelectorMatch = 'match' | 'no-match' | 'conditional' | 'unsupported'

function asciiLowercase(value: string): string {
  return value.replace(/[A-Z]/g, (letter) => letter.toLowerCase())
}

/**
 * Identifies paths eligible for standards-mode HTML document analysis.
 *
 * Authored template structures do not establish rendered document paths.
 */
export function isSupportedDocumentPath(path: readonly MarkupElement[]): boolean {
  return (
    path[0] !== undefined &&
    asciiLowercase(path[0].tagName) === 'html' &&
    path.every(
      (element) =>
        element.structure !== 'template' &&
        (element.namespace === undefined || element.namespace === 'http://www.w3.org/1999/xhtml'),
    )
  )
}

function attribute(element: MarkupElement, name: string): string | undefined {
  return element.attributes.find((item) => item.namespace === undefined && item.name === name)
    ?.value
}

function matchesStaticTest(test: SelectorTest, element: MarkupElement, depth: number): boolean {
  switch (test.kind) {
    case 'type':
      return asciiLowercase(test.name) === asciiLowercase(element.tagName)

    case 'class':
      return (
        attribute(element, 'class')
          ?.split(/[\t\n\f\r ]+/)
          .includes(test.name) ?? false
      )

    case 'id':
      return attribute(element, 'id') === test.name

    case 'root':
      return depth === 0

    case 'universal':
    case 'hover':
      return true
  }
}

/**
 * Matches a supported selector against a standards-mode HTML path.
 *
 * Supply the document element first and the inspected element last.
 * Hover remains conditional even when every static constraint matches.
 */
export function matchSelectorPattern(
  pattern: readonly SelectorCompound[] | undefined,
  path: readonly MarkupElement[],
): SelectorMatch {
  if (
    !pattern?.length ||
    !isSupportedDocumentPath(path) ||
    pattern.some(
      ({ combinator, tests }, index) =>
        tests.length === 0 || (combinator === null) !== (index === 0),
    )
  ) {
    return 'unsupported'
  }

  let matches: boolean[] = []

  for (const [step, { combinator, tests }] of pattern.entries()) {
    const previous = matches
    const first = previous.indexOf(true)

    matches = path.map((element, depth) => {
      if (step === pattern.length - 1 && depth !== path.length - 1) {
        return false
      }

      if (combinator === 'child' && !previous[depth - 1]) {
        return false
      }

      if (combinator === 'descendant' && (first < 0 || first >= depth)) {
        return false
      }

      return tests.every((test) => matchesStaticTest(test, element, depth))
    })
  }

  if (!matches.at(-1)) {
    return 'no-match'
  }

  return pattern.some(({ tests }) => tests.some((test) => test.kind === 'hover'))
    ? 'conditional'
    : 'match'
}
