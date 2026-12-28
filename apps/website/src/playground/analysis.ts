import { createCssAdapter } from '@deansu/adapter-css'
import { createHtmlAdapter } from '@deansu/adapter-html'
import type { AnalysisDiagnostic, SourceDocument } from '@deansu/contracts'
import {
  collectAnalysisFindings,
  createDocumentAnalysisIndex,
  type AnalysisFindings,
  type DocumentAnalysis,
} from '@deansu/core'
import { filterPlaygroundStyleConflicts } from './style-conflicts.js'
import { resolvePlaygroundStylesheets } from './stylesheets.js'
import { cssEntryUri, type PlaygroundWorkspace } from './workspace.js'

export interface PlaygroundSources {
  readonly html: string
  readonly css: string
}

export interface PlaygroundDiagnostic extends AnalysisDiagnostic {
  readonly uri: string
}

export interface PlaygroundAnalysisResult {
  readonly mode: 'static'
  readonly documents: readonly DocumentAnalysis[]
  readonly includedStylesheetUris: readonly string[]
  readonly diagnostics: readonly PlaygroundDiagnostic[]
  readonly findings: AnalysisFindings
}

export type PlaygroundAnalysisUpdate =
  | {
      readonly kind: 'completed'
      readonly result: PlaygroundAnalysisResult
    }
  | {
      readonly kind: 'superseded'
    }

export interface PlaygroundAnalysis {
  readonly analyze: (
    sources: PlaygroundSources | PlaygroundWorkspace,
  ) => Promise<PlaygroundAnalysisUpdate>
}

function sourceDocuments(
  sources: PlaygroundSources | PlaygroundWorkspace,
): readonly SourceDocument[] {
  if ('files' in sources) {
    return sources.files
  }

  return [
    {
      uri: 'playground:///index.html',
      languageId: 'html',
      content: sources.html,
    },
    {
      uri: 'playground:///styles.css',
      languageId: 'css',
      content: sources.css,
    },
  ]
}

/**
 * Maintains an independent, in-memory analysis session for a playground.
 */
export function createPlaygroundAnalysis(): PlaygroundAnalysis {
  const index = createDocumentAnalysisIndex()
  const htmlAdapter = createHtmlAdapter({ mode: 'fragment' })
  const cssAdapter = createCssAdapter({ includeSelectorPatterns: true })

  let revision = 0
  let documentUris = new Set<string>()

  return {
    async analyze(sources) {
      revision += 1
      const currentRevision = revision
      const files = sourceDocuments(sources)
      const nextUris = new Set(files.map((file) => file.uri))

      for (const uri of documentUris) {
        if (!nextUris.has(uri)) {
          index.remove(uri)
        }
      }

      documentUris = nextUris

      const updates = await Promise.all(
        files.map((file) =>
          index.update(file, file.languageId === 'html' ? htmlAdapter : cssAdapter),
        ),
      )

      if (currentRevision !== revision) {
        return { kind: 'superseded' }
      }

      const documents: DocumentAnalysis[] = []

      for (const update of updates) {
        if (update.kind === 'superseded') {
          return { kind: 'superseded' }
        }

        documents.push(update.analysis)
      }

      const resolution = 'files' in sources ? resolvePlaygroundStylesheets(sources) : undefined

      const byUri = new Map(documents.map((analysis) => [analysis.document.uri, analysis]))

      const ordered = resolution
        ? resolution.orderedUris.flatMap((uri) => {
            const analysis = byUri.get(uri)

            return analysis ? [analysis] : []
          })
        : documents

      // Keep every document indexed while ranking only rendered stylesheets.
      const findings = collectAnalysisFindings({
        ...index,
        list: () => documents,
        listStyleRules: () =>
          ordered.flatMap((analysis) =>
            analysis.kind === 'styling' && analysis.result.status !== 'failed'
              ? analysis.result.rules
              : [],
          ),
      })

      return {
        kind: 'completed',
        result: {
          mode: 'static',
          documents,
          includedStylesheetUris: [
            ...new Set(
              resolution?.orderedUris ??
                files.filter((file) => file.languageId === 'css').map((file) => file.uri),
            ),
          ],
          diagnostics: [
            ...documents.flatMap(({ document, result }) =>
              result.diagnostics.map((diagnostic) => ({
                ...diagnostic,
                uri: document.uri,
              })),
            ),
            ...(resolution?.diagnostics.map((diagnostic) => ({
              ...diagnostic,
              uri: diagnostic.location?.uri ?? cssEntryUri,
            })) ?? []),
          ],
          findings: {
            ...findings,
            potentialStyleConflicts: filterPlaygroundStyleConflicts(
              findings.potentialStyleConflicts,
              documents,
            ),
          },
        },
      }
    },
  }
}
