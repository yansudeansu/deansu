import type { MarkupElement } from '@deansu/contracts'
import type { DocumentAnalysis } from '@deansu/core'
import { formatPlaygroundLocation } from './findings.js'

export interface Target {
  readonly element: MarkupElement
  readonly parent: Target | null
  readonly name: string
  readonly depth: number
  readonly key: string
  readonly label: string
}

export interface PlaygroundTargets {
  readonly targets: readonly Target[]

  /**
   * Whether the available HTML analysis and traversal are complete.
   * Incomplete traversal cannot establish that a selector has no matches.
   */
  readonly complete: boolean
}

/**
 * Builds inspectable HTML targets while preserving authored locations.
 */
export function buildPlaygroundTargets(documents: readonly DocumentAnalysis[]): PlaygroundTargets {
  const document = documents.find((item) => item.kind === 'framework')

  if (document?.kind !== 'framework' || !document.result.elements?.length) {
    return { targets: [], complete: false }
  }

  const body: MarkupElement = {
    origin: 'implicit',
    tagName: 'body',
    attributes: [],
    children: document.result.elements,
  }

  const html: MarkupElement = {
    origin: 'implicit',
    tagName: 'html',
    attributes: [],
    children: [body],
  }

  const targets: Target[] = []
  let complete = document.result.status === 'complete'

  function visit(element: MarkupElement, parent: Target | null, index: number): void {
    if (element.namespace && element.namespace !== 'http://www.w3.org/1999/xhtml') {
      complete = false
      return
    }

    const { tagName, attributes } = element

    const id = attributes.find((item) => item.name === 'id')?.value
    const classes = attributes.find((item) => item.name === 'class')?.value

    const name =
      tagName +
      (id ? '#' + id : '') +
      (classes
        ? '.' +
          classes
            .trim()
            .split(/[\t\n\f\r ]+/)
            .join('.')
        : '')

    const location =
      element.origin === 'authored'
        ? formatPlaygroundLocation(element.startTagLocation ?? element.location)
        : 'implicit'

    const target = {
      element,
      parent,
      name,
      depth: parent ? parent.depth + 1 : 0,
      key: (parent?.key ?? '') + '/' + tagName + ':' + index,
      label: name + ' (' + location + ')',
    }

    targets.push(target)

    element.children.forEach((child, position) => visit(child, target, position))
  }

  visit(html, null, 0)

  return { targets, complete }
}

/**
 * Returns the path from the document element to the inspected element.
 */
export function targetPath(target: Target): MarkupElement[] {
  const path: MarkupElement[] = []

  for (let item: Target | null = target; item; item = item.parent) {
    path.push(item.element)
  }

  return path.reverse()
}
