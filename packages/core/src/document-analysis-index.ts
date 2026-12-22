import type { SourceDocument, StyleRule } from '@deansu/contracts'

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

export type DocumentAnalysisUpdate =
  | {
      readonly kind: 'updated' | 'unchanged'
      readonly analysis: DocumentAnalysis
    }
  | {
      readonly kind: 'superseded'
    }

interface AnalysisEntry {
  readonly adapter: DocumentAnalysisAdapter
  readonly analysis: DocumentAnalysis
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

  readonly listStyleRules: () => readonly StyleRule[]
}

export function createDocumentAnalysisIndex(): DocumentAnalysisIndex {
  const entries = new Map<string, AnalysisEntry>()
  const pending = new Map<string, symbol>()

  const classes = createClassIndex()
  const customProperties = createCustomPropertyIndex()

  function replaceFindings(analysis: DocumentAnalysis): void {
    const { document, result } = analysis
    const uri = document.uri

    if (result.status === 'failed') {
      classes.remove(uri)
      customProperties.remove(uri)
      return
    }

    if (analysis.kind === 'framework') {
      classes.register({
        documentUri: uri,
        classDefinitions: [],
        classReferences: analysis.result.classReferences,
      })

      customProperties.remove(uri)
      return
    }

    classes.register({
      documentUri: uri,
      classDefinitions: analysis.result.classDefinitions,
      classReferences: [],
    })

    if (analysis.result.customProperties) {
      customProperties.register({
        documentUri: uri,
        ...analysis.result.customProperties,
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
      const snapshot = Object.freeze({
        uri: document.uri,
        languageId: document.languageId,
        content: document.content,
      })

      const previous = entries.get(snapshot.uri)

      if (
        previous?.adapter === adapter &&
        previous.analysis.document.languageId === snapshot.languageId &&
        previous.analysis.document.content === snapshot.content &&
        previous.analysis.result.status !== 'failed'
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

      pending.delete(snapshot.uri)

      replaceFindings(analysis)

      entries.set(snapshot.uri, {
        adapter,
        analysis,
      })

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

    listStyleRules: () =>
      [...entries.values()].flatMap(({ analysis }) =>
        analysis.kind === 'styling' && analysis.result.status !== 'failed'
          ? analysis.result.rules
          : [],
      ),
  }
}
