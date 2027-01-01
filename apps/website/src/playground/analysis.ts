import {
  createProjectAnalyzer,
  type ProjectAnalyzer,
  type ContextualStylesheetOptions,
  type ProjectAnalysisResult,
  type ProjectAnalysisUpdate,
} from '@deansu/core'
import { createPlaygroundAdapters, getPlaygroundAdapterKey } from './adapters.js'
import { resolvePlaygroundResource } from './resources.js'
import {
  getPlaygroundApplicationEntryUri,
  getPlaygroundFiles,
  type PlaygroundFile,
  type PlaygroundWorkspace,
} from './workspace.js'

export interface PlaygroundAnalysisResult extends ProjectAnalysisResult {
  readonly applicationEntryUri?: string
  readonly moduleStylesheetProfile?: NonNullable<
    ContextualStylesheetOptions['moduleStylesheetProfile']
  >
}

export type PlaygroundAnalysisUpdate =
  | Extract<ProjectAnalysisUpdate, { kind: 'superseded' }>
  | {
      readonly kind: 'updated'
      readonly result: PlaygroundAnalysisResult
    }

export interface PlaygroundAnalyzer {
  readonly analyze: (workspace: PlaygroundWorkspace) => Promise<PlaygroundAnalysisUpdate>
}

export function createPlaygroundAnalyzer(): PlaygroundAnalyzer {
  let revision = 0
  let adapterKey: string | undefined
  let analyzer: ProjectAnalyzer | undefined
  let files: readonly PlaygroundFile[] = []

  const provider = {
    get: (uri: string) => files.find((file) => file.uri === uri),
    list: () => files,
  }

  return {
    async analyze(workspace) {
      revision += 1
      const currentRevision = revision
      const nextFiles = getPlaygroundFiles(workspace)
      const nextKey = getPlaygroundAdapterKey(nextFiles.map((file) => file.languageId))

      if (!analyzer || adapterKey !== nextKey) {
        const configuration = await createPlaygroundAdapters(nextKey)

        if (currentRevision !== revision) {
          return { kind: 'superseded' }
        }

        analyzer = createProjectAnalyzer({
          registry: configuration.registry,
          provider,
          resolveSpecifier: resolvePlaygroundResource,
          selectEmbeddedStylingAdapter(_document, block, frameworkAdapterId) {
            return configuration.selectContextualStylingAdapter(
              block.languageId,
              frameworkAdapterId,
            )
          },
          selectExternalStylingAdapter(_importer, _reference, target, frameworkAdapterId) {
            return configuration.selectContextualStylingAdapter(
              target.languageId,
              frameworkAdapterId,
            )
          },
          selectImportedStylingAdapter(_origin, _importChain, target, frameworkAdapterId) {
            return configuration.selectContextualStylingAdapter(
              target.languageId,
              frameworkAdapterId,
            )
          },
        })

        adapterKey = nextKey
      }

      files = nextFiles

      const update = await analyzer.analyze()

      if (currentRevision !== revision || update.kind !== 'updated') {
        return { kind: 'superseded' }
      }

      const selectedEntryUri = getPlaygroundApplicationEntryUri(workspace)
      const candidates = update.result.applicationEntryUris ?? []
      const explicitEntryUri =
        workspace.applicationEntryOrigin === 'discovered' &&
        !candidates.includes(selectedEntryUri ?? '')
          ? undefined
          : selectedEntryUri
      const applicationEntryUri =
        explicitEntryUri ?? (candidates.length === 1 ? candidates[0] : undefined)

      if (applicationEntryUri === undefined) {
        return update
      }

      return {
        kind: 'updated',
        result: Object.freeze({
          ...update.result,
          applicationEntryUri,
          ...(explicitEntryUri === undefined || workspace.moduleStylesheetProfile === undefined
            ? {}
            : { moduleStylesheetProfile: workspace.moduleStylesheetProfile }),
        }),
      }
    },
  }
}
