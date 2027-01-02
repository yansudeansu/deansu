<script setup lang="ts">
import {
  UiButton,
  UiCascadeInspector,
  UiDialog,
  UiDiagnosticsPanel,
  UiEmptyState,
  UiFileExplorer,
  UiFindingsExplorer,
  UiHeading,
  UiIcon,
  UiInput,
  UiInspectorPanel,
  UiSegmentedControl,
  UiText,
  UiWorkspaceLayout,
  UiWorkspaceStatusBar,
  UiWorkspaceToolbar,
  type UiDiagnosticSource,
  type UiSegmentedControlOption,
} from '@deansu/ui'
import { UiSourceEditor, type UiCodeEditorSelection } from '@deansu/ui/editor'
import { computed, nextTick, ref, shallowRef, useTemplateRef, watch } from 'vue'
import { createPlaygroundAnalyzer, type PlaygroundAnalysisResult } from '../playground/analysis.js'
import {
  loadPlaygroundExample,
  playgroundExampleFrameworks,
  type PlaygroundExampleFramework,
} from '../playground/examples.js'
import {
  diagnosticSummaries,
  presentPlaygroundDiagnostics,
} from '../playground/diagnostics-presentation.js'
import { presentPlaygroundExplorer } from '../playground/explorer-presentation.js'
import {
  focusPlaygroundCascade,
  presentPlaygroundCascade,
  selectPlaygroundCascadeTarget,
  selectPlaygroundCascadeTargetAtSource,
} from '../playground/cascade-presentation.js'
import PlaygroundDependencyGraph from '../components/PlaygroundDependencyGraph.vue'
import { usePlaygroundSession } from '../playground/session.js'
import { presentPlaygroundLanguage } from '../playground/workspace-presentation.js'
import {
  createPlaygroundWorkspace,
  getPlaygroundApplicationEntryUri,
  type PlaygroundWorkspace,
} from '../playground/workspace.js'

type View = 'preview' | 'explorer' | 'cascade' | 'diagnostics' | 'graph'
type CascadeScope = 'file' | 'application'

type Operation =
  | { kind: 'file' | 'folder'; parentId: string | null }
  | { kind: 'rename' | 'remove'; id: string }
  | { kind: 'reset' | 'example' }

const {
  workspace,
  selected,
  active,
  expanded,
  editorRevision,
  files,
  nodes,
  editorFiles,
  activeFile,
  selectItem,
  selectTab,
  closeFile,
  setApplicationEntry,
  updateContent,
  createItem,
  renameItem,
  removeItem,
  replaceWorkspace,
} = usePlaygroundSession()

const options: readonly UiSegmentedControlOption<View>[] = [
  { value: 'preview', label: 'Preview' },
  { value: 'explorer', label: 'Explorer' },
  { value: 'cascade', label: 'Cascade' },
  { value: 'diagnostics', label: 'Diagnostics' },
  { value: 'graph', label: 'Graph' },
]

const view = ref<View>('preview')
const inspectorExpanded = ref(false)
const operation = shallowRef<Operation | null>(null)
const name = ref('')
const error = ref('')
const busy = ref(false)
const framework = ref<PlaygroundExampleFramework>('vue')
const result = shallowRef<PlaygroundAnalysisResult | null>(null)
const status = ref<'pending' | 'ready' | 'error'>('pending')
// Demonstrate retained authored stylesheet imports where Core supports
// the assumption, without inferring runtime behavior from the framework.
const analyzer = createPlaygroundAnalyzer({
  moduleStylesheetProfile: 'retained-static-imports',
})
const editor = useTemplateRef<InstanceType<typeof UiSourceEditor>>('editor')

const categories = computed(() => (result.value ? presentPlaygroundExplorer(result.value) : []))

const cascadeScope = ref<CascadeScope>('file')
const cascadeScopeOptions: readonly UiSegmentedControlOption<CascadeScope>[] = [
  { value: 'file', label: 'Active file' },
  { value: 'application', label: 'All elements' },
]

const cascadeTarget = ref<string | null>(null)

const sourceSelections = shallowRef<ReadonlyMap<number, UiCodeEditorSelection>>(new Map())

let pendingApplicationSelection:
  | {
      readonly id: number
      readonly workspace: PlaygroundWorkspace
      readonly editorRevision: number
      readonly selection: UiCodeEditorSelection
    }
  | undefined

function establishApplicationFromSource(
  id: number,
  selection: UiCodeEditorSelection,
  analysis: PlaygroundAnalysisResult,
): boolean {
  const file = files.value.find((candidate) => candidate.id === id)

  if (
    !file ||
    file.content !== selection.content ||
    !analysis.sourceDocuments.some(
      (document) => document.uri === file.uri && document.content === selection.content,
    )
  ) {
    return false
  }

  const candidates = (analysis.applications ?? []).filter(
    ({ entry, host }) => entry.location.uri === file.uri || host?.location.uri === file.uri,
  )

  const start = Math.min(selection.anchor, selection.head)
  const end = Math.max(selection.anchor, selection.head)

  const containsSelection = (location: {
    readonly uri: string
    readonly range: {
      readonly start: { readonly offset: number }
      readonly end: { readonly offset: number }
    }
  }) =>
    location.uri === file.uri &&
    start >= location.range.start.offset &&
    start < location.range.end.offset &&
    end <= location.range.end.offset

  const matchingApplications =
    candidates.length === 1
      ? candidates
      : candidates.filter(
          ({ entry, host, scriptRelationships }) =>
            [entry, host].some(
              (evidence) => evidence !== undefined && containsSelection(evidence.location),
            ) ||
            scriptRelationships.some(({ reference }) =>
              containsSelection(reference.specifierLocation),
            ),
        )

  if (matchingApplications.length !== 1) {
    return false
  }

  const application = matchingApplications[0]

  if (!application || analysis.applicationContextId === application.id) {
    return false
  }

  setApplicationEntry(id, null, 'discovered', application.id)
  return true
}

function updateSourceSelection(id: number, selection: UiCodeEditorSelection): void {
  const file = activeFile.value

  if (!file || file.id !== id || file.content !== selection.content) {
    return
  }

  const previous = sourceSelections.value.get(id)

  sourceSelections.value = new Map(sourceSelections.value).set(id, selection)

  if (
    selection.userInitiated !== true ||
    (previous?.anchor === selection.anchor && previous?.head === selection.head)
  ) {
    return
  }

  const analysis = result.value

  if (!analysis || status.value !== 'ready') {
    pendingApplicationSelection = {
      id,
      workspace: workspace.value,
      editorRevision: editorRevision.value,
      selection,
    }
    return
  }

  pendingApplicationSelection = undefined
  establishApplicationFromSource(id, selection, analysis)
}

const applicationCascadeTargets = computed(() =>
  result.value ? presentPlaygroundCascade(result.value) : [],
)

const cascadeTargets = computed(() => {
  if (!result.value || view.value !== 'cascade') {
    return []
  }

  return cascadeScope.value === 'application'
    ? applicationCascadeTargets.value
    : focusPlaygroundCascade(applicationCascadeTargets.value, activeFile.value?.uri)
})

watch([cascadeTargets, sourceSelections], ([targets, selections]) => {
  const analysis = result.value

  if (!analysis || view.value !== 'cascade') {
    return
  }

  const file = activeFile.value
  const selection = file ? selections.get(file.id) : undefined

  if (
    cascadeScope.value === 'file' &&
    file &&
    selection &&
    selection.content === file.content &&
    analysis.sourceDocuments.some(
      (document) => document.uri === file.uri && document.content === selection.content,
    )
  ) {
    cascadeTarget.value = selectPlaygroundCascadeTargetAtSource(
      targets,
      file.uri,
      Math.min(selection.anchor, selection.head),
      cascadeTarget.value,
    )

    return
  }

  cascadeTarget.value = selectPlaygroundCascadeTarget(targets, cascadeTarget.value)
})

const diagnostics = computed(() => (result.value ? presentPlaygroundDiagnostics(result.value) : []))

async function navigateSource(source: UiDiagnosticSource): Promise<void> {
  const current = workspace.value
  const analysis = result.value

  if (status.value !== 'ready' || !analysis) {
    return
  }

  const file = files.value.find((item) => item.uri === source.documentUri)
  const analyzed = analysis.sourceDocuments.find((document) => document.uri === source.documentUri)

  if (!file || analyzed?.content !== file.content) {
    return
  }

  inspectorExpanded.value = false
  selectItem(String(file.id))
  await nextTick()

  if (workspace.value !== current || result.value !== analysis || active.value !== file.id) {
    return
  }

  if (source.start !== undefined && source.end !== undefined) {
    editor.value?.selectRange(file.id, source.start, source.end)
  } else {
    editor.value?.focusFile(file.id)
  }
}

const activeLanguageLabel = computed(() => {
  const file = activeFile.value

  if (!file) {
    return ''
  }

  const analysis = result.value?.effectiveDocuments.find(
    ({ document }) => document.uri === file.uri,
  )

  return presentPlaygroundLanguage(file.languageId, analysis)
})

const statusLabel = computed(() => {
  if (!files.value.length) {
    return 'No documents'
  }

  if (status.value === 'pending') {
    return 'Analyzing'
  }

  if (status.value === 'error') {
    return 'Analysis unavailable'
  }

  return result.value?.status === 'complete' ? 'Analysis complete' : 'Analysis limited'
})

watch(
  workspace,
  (current, _previous, onCleanup) => {
    if (pendingApplicationSelection?.workspace !== current) {
      pendingApplicationSelection = undefined
    }

    status.value = 'pending'
    result.value = null
    inspectorExpanded.value = false

    let activeRun = true

    const timer = setTimeout(() => {
      void analyzer
        .analyze(current)
        .then((update) => {
          if (activeRun && update.kind === 'updated') {
            const pending = pendingApplicationSelection
            pendingApplicationSelection = undefined

            if (
              pending?.workspace === current &&
              pending.editorRevision === editorRevision.value &&
              establishApplicationFromSource(pending.id, pending.selection, update.result)
            ) {
              return
            }

            const selectedEntryUri = getPlaygroundApplicationEntryUri(current)

            if (
              current.applicationEntryOrigin === 'discovered' &&
              (current.applicationContextId !== undefined
                ? !update.result.applications?.some(
                    ({ id, entry, host }) =>
                      id === current.applicationContextId &&
                      (entry.location.uri === selectedEntryUri ||
                        host?.location.uri === selectedEntryUri),
                  )
                : update.result.applications?.filter(
                    ({ entry, host }) =>
                      entry.location.uri === selectedEntryUri ||
                      host?.location.uri === selectedEntryUri,
                  ).length !== 1)
            ) {
              setApplicationEntry(undefined)
              return
            }

            result.value = update.result
            status.value = 'ready'
          }
        })
        .catch(() => {
          if (activeRun) {
            status.value = 'error'
          }
        })
    }, 200)

    onCleanup(() => {
      activeRun = false
      clearTimeout(timer)
    })
  },
  { immediate: true, flush: 'sync' },
)

const dialogHeading = computed(() => {
  switch (operation.value?.kind) {
    case 'file':
      return 'New file'
    case 'folder':
      return 'New folder'
    case 'rename':
      return 'Rename item'
    case 'remove':
      return 'Delete item?'
    case 'reset':
      return 'New workspace?'
    case 'example':
      return 'Load Card example'
    default:
      return 'Workspace'
  }
})

const namingItem = computed(
  () =>
    operation.value?.kind === 'file' ||
    operation.value?.kind === 'folder' ||
    operation.value?.kind === 'rename',
)

function request(next: Operation): void {
  if (next.kind === 'reset' && !workspace.value.items.length) {
    return
  }

  error.value = ''
  name.value = ''

  if (next.kind === 'rename') {
    name.value = workspace.value.items.find((item) => String(item.id) === next.id)?.name ?? ''
  }

  operation.value = next
}

function cancel(): void {
  if (!busy.value) {
    operation.value = null
  }
}

function resetInspector(): void {
  pendingApplicationSelection = undefined
  sourceSelections.value = new Map()
  cascadeScope.value = 'file'
  cascadeTarget.value = null
  view.value = 'preview'
  inspectorExpanded.value = false
}

async function confirm(): Promise<void> {
  const current = operation.value

  if (!current || busy.value) {
    return
  }

  error.value = ''
  busy.value = true

  try {
    switch (current.kind) {
      case 'file':
      case 'folder':
        createItem(current.kind, current.parentId, name.value)
        break
      case 'rename':
        renameItem(current.id, name.value)
        break
      case 'remove':
        removeItem(current.id)
        break
      case 'reset':
        replaceWorkspace(createPlaygroundWorkspace())
        resetInspector()
        break
      case 'example':
        replaceWorkspace(await loadPlaygroundExample(framework.value))
        resetInspector()
        break
    }

    operation.value = null
  } catch (cause) {
    error.value = cause instanceof Error ? cause.message : 'Unable to update the workspace.'
  } finally {
    busy.value = false
  }
}
</script>

<template>
  <section class="playground">
    <header>
      <ui-heading :level="1">Playground</ui-heading>
      <ui-text tone="secondary"> Edit your source and explore how styles connect. </ui-text>
    </header>

    <ui-workspace-layout class="playground__workspace" :inspector-expanded="inspectorExpanded">
      <template #toolbar>
        <ui-workspace-toolbar heading="Workspace" :level="2">
          <template #actions>
            <ui-button variant="ghost" size="sm" @click="request({ kind: 'reset' })">
              <ui-icon name="plus" size="sm" />
              New workspace
            </ui-button>

            <ui-button variant="outline" size="sm" @click="request({ kind: 'example' })">
              <ui-icon name="folder-open" size="sm" />
              Load example
            </ui-button>
          </template>
        </ui-workspace-toolbar>
      </template>

      <template #sidebar>
        <ui-file-explorer
          v-model:expanded="expanded"
          :model-value="selected"
          :nodes="nodes"
          label="Files"
          :level="3"
          @update:model-value="selectItem"
          @create-file="request({ kind: 'file', parentId: $event })"
          @create-folder="request({ kind: 'folder', parentId: $event })"
          @rename="request({ kind: 'rename', id: $event })"
          @remove="request({ kind: 'remove', id: $event })"
        />
      </template>

      <ui-source-editor
        :key="editorRevision"
        ref="editor"
        :files="editorFiles"
        :model-value="active"
        heading="Source editor"
        :level="3"
        @update:model-value="selectTab"
        @update:content="updateContent"
        @selection-change="updateSourceSelection"
        @close="closeFile"
      >
        <template #empty-actions>
          <ui-button variant="outline" size="sm" @click="request({ kind: 'file', parentId: null })">
            New file
          </ui-button>

          <ui-button
            v-if="!files.length"
            variant="outline"
            size="sm"
            @click="request({ kind: 'example' })"
          >
            Load example
          </ui-button>
        </template>
      </ui-source-editor>

      <template #inspector>
        <ui-inspector-panel
          v-model="view"
          heading="Inspector"
          :level="3"
          :options="options"
          label="Inspector view"
          :status="statusLabel"
          :busy="view !== 'preview' && status === 'pending' && files.length > 0"
          @update:model-value="inspectorExpanded = false"
        >
          <!-- TODO(#142): Implement isolated multi-framework live rendering. -->
          <ui-empty-state
            v-if="view === 'preview'"
            heading="Preview is not available yet"
            :level="4"
            description="Live rendering is planned for HTML, Vue, React, Angular and Svelte."
          />

          <ui-findings-explorer
            v-else-if="result && view === 'explorer' && files.length"
            :categories="categories"
            :level="4"
            @navigate="navigateSource"
          />

          <div v-else-if="result && view === 'cascade' && files.length" class="playground__cascade">
            <ui-segmented-control
              v-model="cascadeScope"
              :options="cascadeScopeOptions"
              label="Cascade scope"
            />

            <ui-empty-state
              v-if="cascadeScope === 'file' && !cascadeTargets.length"
              :heading="activeFile ? 'No relevant cascade in this file' : 'Open a source file'"
              :level="4"
              description="Choose All elements to inspect the wider application."
            />

            <ui-cascade-inspector
              v-else
              :key="cascadeScope === 'file' ? (activeFile?.uri ?? 'no-file') : 'application'"
              v-model="cascadeTarget"
              :targets="cascadeTargets"
              @navigate="navigateSource"
            />
          </div>

          <ui-diagnostics-panel
            v-else-if="result && view === 'diagnostics' && files.length"
            :diagnostics="diagnostics"
            :summaries="diagnosticSummaries"
            :level="4"
            @navigate="navigateSource"
          />

          <playground-dependency-graph
            v-else-if="result && view === 'graph' && files.length"
            v-model:expanded="inspectorExpanded"
            :result="result"
            @navigate="navigateSource"
          />

          <ui-empty-state
            v-else
            :heading="files.length ? statusLabel : 'No findings yet'"
            :level="4"
            :description="
              files.length ? 'Static source analysis.' : 'Add source files to begin analysis.'
            "
          />
        </ui-inspector-panel>
      </template>

      <template #status>
        <ui-workspace-status-bar>
          <ui-text as="span" variant="caption" tone="secondary">
            {{ files.length }} {{ files.length === 1 ? 'file' : 'files' }}
          </ui-text>

          <ui-text v-if="activeFile" as="span" variant="caption" tone="secondary">
            {{ activeLanguageLabel }}
          </ui-text>

          <ui-text as="span" variant="caption" tone="secondary">
            {{ statusLabel }}
          </ui-text>

          <template #trailing>
            <ui-text as="span" variant="caption" tone="secondary">
              Local analysis, no code execution
            </ui-text>
          </template>
        </ui-workspace-status-bar>
      </template>
    </ui-workspace-layout>

    <ui-dialog :open="operation !== null" :heading="dialogHeading" @update:open="cancel">
      <div class="playground__dialog-content">
        <template v-if="namingItem">
          <ui-input v-model="name" aria-label="Item name" @keydown.enter.prevent="confirm" />

          <ui-button
            v-if="
              operation &&
              (operation.kind === 'file' || operation.kind === 'folder') &&
              operation.parentId !== null
            "
            variant="ghost"
            size="sm"
            @click="operation = { kind: operation.kind, parentId: null }"
          >
            Create at workspace root instead
          </ui-button>
        </template>

        <template v-else-if="operation?.kind === 'example'">
          <ui-text variant="label">Framework</ui-text>

          <ui-segmented-control
            v-model="framework"
            :options="playgroundExampleFrameworks"
            label="Example framework"
          />

          <ui-text variant="label">Styling: CSS</ui-text>

          <ui-text v-if="workspace.items.length" tone="secondary">
            The current workspace and its edits will be replaced.
          </ui-text>
        </template>

        <ui-text v-else tone="secondary">
          {{
            operation?.kind === 'remove'
              ? 'The selected item and its contents will be deleted. Imports will not be rewritten.'
              : 'The current files and edits will be discarded.'
          }}
        </ui-text>

        <ui-text v-if="error" role="status">{{ error }}</ui-text>
      </div>

      <template #actions>
        <ui-button variant="outline" :disabled="busy" @click="cancel"> Cancel </ui-button>

        <ui-button
          :variant="
            operation?.kind === 'remove' || operation?.kind === 'reset' ? 'danger' : 'primary'
          "
          :disabled="busy"
          @click="confirm"
        >
          {{ namingItem ? 'Save' : dialogHeading.replace('?', '') }}
        </ui-button>
      </template>
    </ui-dialog>
  </section>
</template>

<style scoped>
.playground {
  display: grid;
  min-width: 0;
  gap: var(--deansu-space-24);
}

.playground__workspace {
  height: clamp(36rem, 72dvh, 60rem);
}

.playground__cascade {
  display: grid;
  min-width: 0;
  gap: var(--deansu-space-8);
}

.playground__dialog-content {
  display: grid;
  gap: var(--deansu-space-16);
  min-width: 0;
}

@media (max-width: 64rem) {
  .playground__workspace {
    height: auto;
  }

  .playground__workspace :deep(.ui-source-editor),
  .playground__workspace :deep(.ui-inspector-panel) {
    height: 28rem;
  }
}
</style>
