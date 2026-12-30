import type { MarkupElement } from '@deansu/contracts'
import type { DocumentAnalysis, ExternalTemplateAnalysis } from '@deansu/core'
import { formatPlaygroundLocation } from './findings.js'

export interface Target {
  readonly element: MarkupElement
  readonly documentUri: string
  readonly ownerUri: string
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
export function buildPlaygroundTargets(
  documents: readonly DocumentAnalysis[],
  externalTemplates: readonly ExternalTemplateAnalysis[] = [],
): PlaygroundTargets {
  const targets: Target[] = []
  let complete = true
  let documentKey = ''
  let documentUri = ''
  let ownerUri = ''
  let classAttribute = 'class'

  const contextualTemplates = externalTemplates.filter(
    ({ result }) => result.status !== 'failed' && result.elements !== undefined,
  )

  const contextualUris = new Set(contextualTemplates.map(({ targetUri }) => targetUri))

  function visit(element: MarkupElement, parent: Target | null, index: number): void {
    if (element.namespace && element.namespace !== 'http://www.w3.org/1999/xhtml') {
      complete = false
      return
    }

    const { tagName, attributes } = element

    const id = attributes.find((item) => item.name === 'id')?.value
    const classes = attributes.find((item) => item.name === classAttribute)?.value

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
      documentUri,
      ownerUri,
      parent,
      name,
      depth: parent ? parent.depth + 1 : 0,
      key: (parent?.key ?? documentKey) + '/' + tagName + ':' + index,
      label: name + ' (' + location + ')',
    }

    targets.push(target)

    element.children.forEach((child, position) => visit(child, target, position))
  }

  for (const document of documents) {
    if (document.kind !== 'framework' || contextualUris.has(document.document.uri)) {
      continue
    }

    complete = complete && document.result.status === 'complete'

    const elements = document.result.elements ?? []

    if (!elements.length) {
      continue
    }

    documentKey = document.document.uri
    documentUri = document.document.uri
    ownerUri = document.document.uri
    classAttribute = document.adapterId === 'react' ? 'className' : 'class'

    if (
      document.document.languageId === 'html' &&
      !elements.some((element) => element.tagName === 'html')
    ) {
      const body: MarkupElement = {
        origin: 'implicit',
        tagName: 'body',
        attributes: [],
        children: elements,
      }

      const html: MarkupElement = {
        origin: 'implicit',
        tagName: 'html',
        attributes: [],
        children: [body],
      }

      visit(html, null, 0)
    } else {
      elements.forEach((element, index) => visit(element, null, index))
    }
  }

  for (const [index, template] of contextualTemplates.entries()) {
    complete = complete && template.result.status === 'complete'

    documentKey = `${template.targetUri}:context:${index}`
    documentUri = template.targetUri
    ownerUri = template.importerUri
    classAttribute = 'class'

    template.result.elements?.forEach((element, position) => visit(element, null, position))
  }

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
