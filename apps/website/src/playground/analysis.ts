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
  readonly applicationContextId?: NonNullable<ContextualStylesheetOptions['applicationContextId']>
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

export function createPlaygroundAnalyzer({
  moduleStylesheetProfile,
}: Pick<ContextualStylesheetOptions, 'moduleStylesheetProfile'> = {}): PlaygroundAnalyzer {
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
      const applications = update.result.applications ?? []

      const matchingApplications =
        selectedEntryUri === undefined
          ? []
          : applications.filter(
              ({ entry, host }) =>
                entry.location.uri === selectedEntryUri || host?.location.uri === selectedEntryUri,
            )

      const explicitApplication =
        workspace.applicationContextId !== undefined
          ? matchingApplications.find(({ id }) => id === workspace.applicationContextId)
          : matchingApplications.length === 1
            ? matchingApplications[0]
            : undefined

      const legacyEntryUri =
        workspace.applicationContextId === undefined &&
        workspace.applicationEntryOrigin !== 'discovered' &&
        matchingApplications.length === 0
          ? selectedEntryUri
          : undefined

      const obsoleteLegacySelection =
        workspace.applicationContextId === undefined &&
        workspace.applicationEntryOrigin === 'discovered' &&
        matchingApplications.length === 0

      const application =
        explicitApplication ??
        ((selectedEntryUri === undefined || obsoleteLegacySelection) && applications.length === 1
          ? applications[0]
          : undefined)

      const applicationEntryUri = application?.entry.location.uri ?? legacyEntryUri

      if (applicationEntryUri === undefined) {
        return update
      }

      // An independently supplied assumption requires a resolved
      // application identity. Legacy explicit workspace assumptions
      // retain their existing compatibility behavior.
      const profile =
        (explicitApplication !== undefined || legacyEntryUri !== undefined
          ? workspace.moduleStylesheetProfile
          : undefined) ?? (application === undefined ? undefined : moduleStylesheetProfile)

      return {
        kind: 'updated',
        result: Object.freeze({
          ...update.result,
          applicationEntryUri,
          ...(application === undefined ? {} : { applicationContextId: application.id }),
          ...(profile === undefined ? {} : { moduleStylesheetProfile: profile }),
        }),
      }
    },
  }
}
