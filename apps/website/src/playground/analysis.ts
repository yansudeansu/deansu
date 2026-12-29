import {
  createProjectAnalyzer,
  type ProjectAnalyzer,
  type ProjectAnalysisResult,
  type ProjectAnalysisUpdate,
} from '@deansu/core'
import { createPlaygroundAdapters, getPlaygroundAdapterKey } from './adapters.js'
import { resolvePlaygroundResource } from './resources.js'
import { getPlaygroundFiles, type PlaygroundFile, type PlaygroundWorkspace } from './workspace.js'

export type PlaygroundAnalysisResult = ProjectAnalysisResult

export interface PlaygroundAnalyzer {
  readonly analyze: (workspace: PlaygroundWorkspace) => Promise<ProjectAnalysisUpdate>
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

      return currentRevision === revision ? update : { kind: 'superseded' }
    },
  }
}
