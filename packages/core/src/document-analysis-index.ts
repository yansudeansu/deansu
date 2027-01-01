import { hasSameDocumentProvenance, snapshotSourceDocument } from './source-document-snapshot.js'
import type { SourceDocument, StyleRule, StylingAnalysisResult } from '@deansu/contracts'
import {
  createClassIndexView,
  createCustomPropertyIndexView,
  type ClassIndexView,
  type CustomPropertyIndexView,
} from './analysis-index-views.js'
import { createClassIndex } from './class-index.js'
import { createCustomPropertyIndex } from './custom-property-index.js'
import {
  analyzeDocument,
  type DocumentAnalysis,
  type DocumentAnalysisAdapter,
} from './document-analysis.js'
import {
  analyzeEmbeddedStyles,
  type EmbeddedStyleAnalysis,
  type EmbeddedStyleAnalysisOptions,
} from './embedded-style-analysis.js'

import { analyzeInlineStyles, type InlineStyleAnalysis } from './inline-style-analysis.js'

export type DocumentAnalysisUpdate =
  | {
      readonly kind: 'updated' | 'unchanged'
      readonly analysis: DocumentAnalysis
    }
  | {
      readonly kind: 'superseded'
    }

export interface DocumentAnalysisIndexOptions {
  readonly embeddedStyles?: EmbeddedStyleAnalysisOptions
}

interface AnalysisEntry {
  readonly adapter: DocumentAnalysisAdapter
  readonly analysis: DocumentAnalysis
  readonly embeddedStyles: readonly EmbeddedStyleAnalysis[]
  readonly inlineStyles: readonly InlineStyleAnalysis[]
}

export interface DocumentAnalysisIndex {
  readonly size: number

  readonly classIndex: ClassIndexView
  readonly customPropertyIndex: CustomPropertyIndexView

  readonly update: (
    document: SourceDocument,
    adapter: DocumentAnalysisAdapter,
  ) => Promise<DocumentAnalysisUpdate>

  readonly get: (uri: string) => DocumentAnalysis | undefined
  readonly has: (uri: string) => boolean
  readonly remove: (uri: string) => boolean
  readonly list: () => readonly DocumentAnalysis[]

  readonly listEmbeddedStyles: (uri?: string) => readonly EmbeddedStyleAnalysis[]

  readonly listInlineStyles: (uri?: string) => readonly InlineStyleAnalysis[]

  readonly listStyleRules: () => readonly StyleRule[]
}

function getStylingResults(entry: AnalysisEntry): readonly StylingAnalysisResult[] {
  if (entry.analysis.result.status === 'failed') {
    return []
  }

  if (entry.analysis.kind === 'styling') {
    return [entry.analysis.result]
  }

  return entry.embeddedStyles
    .map(({ result }) => result)
    .filter((result) => result.status !== 'failed')
}

export function createDocumentAnalysisIndex(
  options: DocumentAnalysisIndexOptions = {},
): DocumentAnalysisIndex {
  const entries = new Map<string, AnalysisEntry>()
  const pending = new Map<string, symbol>()

  const classes = createClassIndex()
  const customProperties = createCustomPropertyIndex()
  const embeddedOptions = options.embeddedStyles
    ? Object.freeze({ ...options.embeddedStyles })
    : undefined

  function replaceFindings(entry: AnalysisEntry): void {
    const { analysis } = entry
    const { document, result } = analysis
    const uri = document.uri

    if (result.status === 'failed') {
      classes.remove(uri)
      customProperties.remove(uri)
      return
    }

    const stylingResults = getStylingResults(entry)

    classes.register({
      documentUri: uri,
      classDefinitions: stylingResults.flatMap(({ classDefinitions }) => classDefinitions),
      classReferences: analysis.kind === 'framework' ? analysis.result.classReferences : [],
    })

    const propertyFindings = stylingResults.flatMap(({ customProperties: findings }) =>
      findings ? [findings] : [],
    )

    if (propertyFindings.length > 0) {
      customProperties.register({
        documentUri: uri,
        definitions: propertyFindings.flatMap(({ definitions }) => definitions),
        references: propertyFindings.flatMap(({ references }) => references),
      })
    } else {
      customProperties.remove(uri)
    }
  }

  return {
    get size() {
      return entries.size
    },

    classIndex: createClassIndexView(classes),

    customPropertyIndex: createCustomPropertyIndexView(customProperties),

    async update(document, adapter) {
      const snapshot = snapshotSourceDocument(document)

      const previous = entries.get(snapshot.uri)

      if (
        previous?.adapter === adapter &&
        previous.analysis.document.languageId === snapshot.languageId &&
        previous.analysis.document.content === snapshot.content &&
        hasSameDocumentProvenance(previous.analysis.document.provenance, snapshot.provenance) &&
        previous.analysis.result.status !== 'failed' &&
        previous.embeddedStyles.every(({ result }) => result.status !== 'failed') &&
        previous.inlineStyles.every(({ status }) => status !== 'failed')
      ) {
        pending.delete(snapshot.uri)

        return {
          kind: 'unchanged',
          analysis: previous.analysis,
        }
      }

      const token = Symbol()

      pending.set(snapshot.uri, token)

      const analysis = await analyzeDocument(snapshot, adapter)

      if (pending.get(snapshot.uri) !== token) {
        return { kind: 'superseded' }
      }

      const embeddedStyles =
        analysis.kind === 'framework' && embeddedOptions
          ? await analyzeEmbeddedStyles(analysis, embeddedOptions)
          : Object.freeze([])

      if (pending.get(snapshot.uri) !== token) {
        return { kind: 'superseded' }
      }

      const inlineStyles =
        analysis.kind === 'framework' && analysis.result.status !== 'failed' && embeddedOptions
          ? await analyzeInlineStyles(
              analysis.document,
              analysis.result.inlineStyles ?? [],
              embeddedOptions.registry,
            )
          : Object.freeze([])

      if (pending.get(snapshot.uri) !== token) {
        return { kind: 'superseded' }
      }

      pending.delete(snapshot.uri)

      const entry: AnalysisEntry = {
        adapter,
        analysis,
        embeddedStyles,
        inlineStyles,
      }

      replaceFindings(entry)

      entries.set(snapshot.uri, entry)

      return {
        kind: 'updated',
        analysis,
      }
    },

    get: (uri) => entries.get(uri)?.analysis,

    has: (uri) => entries.has(uri),

    remove(uri) {
      const cancelled = pending.delete(uri)
      const removed = entries.delete(uri)

      classes.remove(uri)
      customProperties.remove(uri)

      return cancelled || removed
    },

    list: () => [...entries.values()].map(({ analysis }) => analysis),

    listEmbeddedStyles: (uri) =>
      uri === undefined
        ? [...entries.values()].flatMap(({ embeddedStyles }) => embeddedStyles)
        : (entries.get(uri)?.embeddedStyles ?? Object.freeze([])),

    listInlineStyles: (uri) =>
      uri === undefined
        ? [...entries.values()].flatMap(({ inlineStyles }) => inlineStyles)
        : (entries.get(uri)?.inlineStyles ?? Object.freeze([])),

    listStyleRules: () =>
      [...entries.values()].flatMap((entry) =>
        getStylingResults(entry).flatMap(({ rules }) => rules),
      ),
  }
}
