import type { MarkupElement } from '@deansu/contracts'
import type { DocumentAnalysis } from './document-analysis.js'
import type { ExternalTemplateAnalysis } from './external-template-analysis.js'

export type MarkupContextStatus = 'complete' | 'incomplete' | 'unavailable'

interface MarkupContextBase {
  readonly documentUri: string
  readonly ownerUri: string
  readonly status: MarkupContextStatus
  readonly elements: readonly MarkupElement[]
}

export type MarkupContext =
  | (MarkupContextBase & {
      readonly kind: 'document'
      readonly analysis: Extract<DocumentAnalysis, { readonly kind: 'framework' }>
    })
  | (MarkupContextBase & {
      readonly kind: 'external-template'
      readonly analysis: ExternalTemplateAnalysis
    })

function getMarkupStatus(result: MarkupContext['analysis']['result']): MarkupContextStatus {
  if (result.status === 'failed' || result.elements === undefined) {
    return 'unavailable'
  }

  return result.status === 'complete' ? 'complete' : 'incomplete'
}

/**
 * Collects available markup interpretations without conflating authored
 * template structure with rendered document structure.
 *
 * Completeness describes adapter findings, not runtime markup.
 */
export function collectMarkupContexts(
  documents: readonly DocumentAnalysis[],
  externalTemplates: readonly ExternalTemplateAnalysis[],
): readonly MarkupContext[] {
  const contexts: MarkupContext[] = []

  for (const analysis of documents) {
    if (analysis.kind !== 'framework') {
      continue
    }

    const status = getMarkupStatus(analysis.result)

    contexts.push(
      Object.freeze({
        kind: 'document',
        documentUri: analysis.document.uri,
        ownerUri: analysis.document.uri,
        status,
        elements: status === 'unavailable' ? Object.freeze([]) : (analysis.result.elements ?? []),
        analysis,
      }),
    )
  }

  for (const analysis of externalTemplates) {
    const status = getMarkupStatus(analysis.result)

    contexts.push(
      Object.freeze({
        kind: 'external-template',
        documentUri: analysis.targetUri,
        ownerUri: analysis.importerUri,
        status,
        elements: status === 'unavailable' ? Object.freeze([]) : (analysis.result.elements ?? []),
        analysis,
      }),
    )
  }

  return Object.freeze(contexts)
}

export interface MarkupTarget {
  readonly context: MarkupContext
  readonly element: MarkupElement
  readonly path: readonly MarkupElement[]
}

/**
 * Traverses authored markup in document order without expanding
 * template content or inferring runtime component relationships.
 */
export function collectMarkupTargets(context: MarkupContext): readonly MarkupTarget[] {
  const targets: MarkupTarget[] = []

  function visit(element: MarkupElement, ancestors: readonly MarkupElement[]): void {
    const path = Object.freeze([...ancestors, element])

    targets.push(Object.freeze({ context, element, path }))

    for (const child of element.children) {
      visit(child, path)
    }
  }

  for (const element of context.elements) {
    visit(element, [])
  }

  return Object.freeze(targets)
}

export function isEstablishedMarkupDocumentRoot(target: MarkupTarget): boolean {
  return (
    target.path.length === 1 &&
    target.context.status === 'complete' &&
    target.context.kind === 'document' &&
    target.context.analysis.document.languageId === 'html' &&
    target.element.tagName === 'html' &&
    target.element.structure === 'document' &&
    target.element.identity === 'native' &&
    target.element.structuralEvidence?.presence === 'established'
  )
}
