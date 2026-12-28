<script setup lang="ts">
import type { SourceLocation } from '@deansu/contracts'
import {
  UiButton,
  UiDialog,
  UiFileTabs,
  UiHeading,
  UiIconButton,
  UiSegmentedControl,
  UiText,
  type UiFileTab,
  type UiSegmentedControlOption,
} from '@deansu/ui'
import { UiCodeEditor } from '@deansu/ui/editor'
import { computed, nextTick, ref, shallowRef, useTemplateRef, watch } from 'vue'
import PlaygroundAnalysisResults from '../components/PlaygroundAnalysisResults.vue'
import PlaygroundPreview from '../components/PlaygroundPreview.vue'
import { createPlaygroundAnalysis, type PlaygroundAnalysisResult } from '../playground/analysis.js'
import { playgroundExamples, type PlaygroundExample } from '../playground/examples.js'
import {
  addPlaygroundStylesheet,
  createPlaygroundWorkspace,
  cssEntryUri,
  removePlaygroundStylesheet,
  renamePlaygroundStylesheet,
  updatePlaygroundFile,
  type PlaygroundLanguage,
  type PlaygroundWorkspace,
} from '../playground/workspace.js'

type Project = Pick<PlaygroundExample, 'id' | 'title' | 'workspace'>
type SourceEditor = Pick<InstanceType<typeof UiCodeEditor>, 'selectRange'>

interface Draft {
  readonly workspace: PlaygroundWorkspace
  readonly selectedFile: number
}

type Confirmation =
  { readonly kind: 'remove'; readonly file: UiFileTab } | { readonly kind: 'reset' }

const blankProject: Project = {
  id: 'blank',
  title: 'Blank',
  workspace: createPlaygroundWorkspace(),
}

const projects: readonly Project[] = [blankProject, ...playgroundExamples]
const activeExample = shallowRef<Project>(blankProject)
const drafts = new Map<string, Draft>()
const analysis = createPlaygroundAnalysis()

const exampleOptions: readonly UiSegmentedControlOption[] = projects.map((project) => ({
  value: project.id,
  label: project.title,
}))

const workspace = shallowRef(blankProject.workspace)
const previewSources = shallowRef(workspace.value)
const result = shallowRef<PlaygroundAnalysisResult | null>(null)
const status = ref<'pending' | 'ready' | 'error'>('pending')
const editorRevision = ref(0)
const selectedFile = ref(1)
const analysisExpanded = ref(false)
const confirmation = shallowRef<Confirmation | null>(null)

const tabs = useTemplateRef<InstanceType<typeof UiFileTabs>>('tabs')
const editors = new Map<number, SourceEditor>()

let analyzedWorkspace: PlaygroundWorkspace | null = null

const fileTabs = computed<readonly UiFileTab[]>(() =>
  workspace.value.files.map((file) => ({
    id: file.id,
    label: file.uri.slice('playground:///'.length),
    closable: file.languageId === 'css' && file.uri !== cssEntryUri,
    renamable: file.languageId === 'css' && file.uri !== cssEntryUri,
  })),
)

const isModified = computed(() => {
  const original = activeExample.value.workspace.files
  const files = workspace.value.files

  return (
    files.length !== original.length ||
    files.some(
      (file, index) =>
        file.uri !== original[index]?.uri || file.content !== original[index]?.content,
    )
  )
})

function contentFor(id: number): string {
  return workspace.value.files.find((file) => file.id === id)?.content ?? ''
}

function languageFor(id: number): PlaygroundLanguage | 'text' {
  return workspace.value.files.find((file) => file.id === id)?.languageId ?? 'text'
}

function updateFile(id: number, content: string): void {
  workspace.value = updatePlaygroundFile(workspace.value, id, content)
}

function isSourceEditor(editor: unknown): editor is SourceEditor {
  return (
    typeof editor === 'object' &&
    editor !== null &&
    'selectRange' in editor &&
    typeof editor.selectRange === 'function'
  )
}

function registerEditor(id: number, editor: unknown): void {
  if (isSourceEditor(editor)) {
    editors.set(id, editor)
  } else {
    editors.delete(id)
  }
}

watch(
  [workspace, editorRevision],
  ([current], _previous, onCleanup) => {
    status.value = 'pending'
    let active = true

    const timer = setTimeout(() => {
      previewSources.value = current

      void analysis
        .analyze(current)
        .then((update) => {
          if (!active || update.kind !== 'completed') {
            return
          }

          analyzedWorkspace = current
          result.value = update.result
          status.value = 'ready'
        })
        .catch(() => {
          if (active) {
            analyzedWorkspace = null
            result.value = null
            status.value = 'error'
          }
        })
    }, 200)

    onCleanup(() => {
      active = false
      clearTimeout(timer)
    })
  },
  { immediate: true },
)

async function navigate(location: SourceLocation): Promise<void> {
  const current = workspace.value

  if (status.value !== 'ready' || !result.value || analyzedWorkspace !== current) {
    return
  }

  const target = result.value.documents.find(({ document }) => document.uri === location.uri)
  const file = current.files.find((item) => item.uri === location.uri)

  if (!file || target?.document.content !== file.content) {
    return
  }

  const { start, end } = location.range

  selectedFile.value = file.id
  await nextTick()

  if (
    workspace.value === current &&
    status.value === 'ready' &&
    analyzedWorkspace === current &&
    selectedFile.value === file.id
  ) {
    editors.get(file.id)?.selectRange(start.offset, end.offset)
  }
}

function loadWorkspace(next: PlaygroundWorkspace, selected = 1): void {
  confirmation.value = null
  workspace.value = next
  selectedFile.value = next.files.some((file) => file.id === selected) ? selected : 1
  previewSources.value = next
  analyzedWorkspace = null
  result.value = null
  status.value = 'pending'
  editorRevision.value += 1
}

function selectExample(id: string): void {
  const example = projects.find((item) => item.id === id)

  if (!example || example.id === activeExample.value.id) {
    return
  }

  drafts.set(activeExample.value.id, {
    workspace: workspace.value,
    selectedFile: selectedFile.value,
  })

  activeExample.value = example
  const draft = drafts.get(id)

  loadWorkspace(draft?.workspace ?? example.workspace, draft?.selectedFile)
}

function resetExample(): void {
  drafts.delete(activeExample.value.id)
  loadWorkspace(activeExample.value.workspace)
}

function requestReset(): void {
  if (isModified.value) {
    confirmation.value = { kind: 'reset' }
  } else if (status.value === 'error') {
    resetExample()
  }
}

function validateRename(id: number, name: string): string | undefined {
  try {
    renamePlaygroundStylesheet(workspace.value, id, name)
    return undefined
  } catch (error) {
    return error instanceof Error ? error.message : 'Invalid filename'
  }
}

function commitRename(id: number, name: string): void {
  if (!validateRename(id, name)) {
    workspace.value = renamePlaygroundStylesheet(workspace.value, id, name)
  }
}

function addFile(): void {
  const id = workspace.value.nextFileId
  let suffix = id
  let name = 'stylesheet-' + suffix + '.css'

  while (fileTabs.value.some((file) => file.label.toLowerCase() === name.toLowerCase())) {
    suffix += 1
    name = 'stylesheet-' + suffix + '.css'
  }

  workspace.value = addPlaygroundStylesheet(workspace.value, name)
  selectedFile.value = id

  const revision = editorRevision.value

  void nextTick(() => {
    if (editorRevision.value !== revision || selectedFile.value !== id) {
      return
    }

    const file = fileTabs.value.find((item) => item.id === id)

    if (file) {
      tabs.value?.requestRename(file)
    }
  })
}

function removeFile(id: number): void {
  const files = fileTabs.value
  const index = files.findIndex((file) => file.id === id && file.closable)

  if (index < 0) {
    return
  }

  const neighbour = files[index + 1] ?? files[index - 1]

  if (!neighbour) {
    return
  }

  workspace.value = removePlaygroundStylesheet(workspace.value, id)

  if (selectedFile.value === id) {
    selectedFile.value = neighbour.id
  }

  void nextTick(() => {
    tabs.value?.focusFile(selectedFile.value)
  })
}

function requestClose(id: number): void {
  const file = fileTabs.value.find((item) => item.id === id && item.closable)

  if (!file) {
    return
  }

  if (contentFor(id) === '') {
    removeFile(id)
  } else {
    confirmation.value = { kind: 'remove', file }
  }
}

function cancelConfirmation(): void {
  const action = confirmation.value
  confirmation.value = null

  if (action?.kind === 'remove') {
    void nextTick(() => {
      tabs.value?.focusFile(selectedFile.value)
    })
  }
}

function confirmAction(): void {
  const action = confirmation.value
  confirmation.value = null

  if (action?.kind === 'remove') {
    removeFile(action.file.id)
  } else if (action?.kind === 'reset') {
    resetExample()

    void nextTick(() => {
      tabs.value?.focusFile(selectedFile.value)
    })
  }
}
</script>

<template>
  <section class="playground">
    <header class="playground__header">
      <div>
        <ui-heading :level="1" class="playground__title">Playground</ui-heading>

        <ui-text tone="secondary"> Edit your source and explore how styles connect. </ui-text>
      </div>

      <div class="playground__actions">
        <ui-segmented-control
          :model-value="activeExample.id"
          :options="exampleOptions"
          label="Example project"
          @update:model-value="selectExample"
        />

        <ui-button
          variant="outline"
          :disabled="!isModified && status !== 'error'"
          @click="requestReset"
        >
          {{ activeExample.id === 'blank' ? 'Reset workspace' : 'Reset example' }}
        </ui-button>
      </div>
    </header>

    <div class="playground__workspace">
      <section v-show="!analysisExpanded" class="playground__panel">
        <ui-heading :level="2" class="playground__panel-heading">Preview</ui-heading>

        <div class="playground__preview">
          <playground-preview :sources="previewSources" />
        </div>
      </section>

      <section
        class="playground__panel playground__analysis"
        :class="{ 'playground__analysis--expanded': analysisExpanded }"
      >
        <div class="playground__panel-header">
          <ui-heading :level="2" class="playground__panel-heading"> Static analysis </ui-heading>

          <ui-icon-button
            :icon="analysisExpanded ? 'minimize' : 'maximize'"
            :label="analysisExpanded ? 'Restore layout' : 'Expand analysis'"
            :aria-expanded="analysisExpanded"
            size="sm"
            @click="analysisExpanded = !analysisExpanded"
          />
        </div>

        <playground-analysis-results
          :key="activeExample.id"
          :result="result"
          :status="status"
          @navigate="navigate"
        />
      </section>

      <section class="playground__panel playground__source">
        <ui-heading :level="2" class="playground__panel-heading">Source</ui-heading>

        <ui-file-tabs
          :key="editorRevision"
          ref="tabs"
          v-model="selectedFile"
          class="playground__file-tabs"
          label="Source files"
          :files="fileTabs"
          :validate-rename="validateRename"
          @commit-rename="commitRename"
          @close="requestClose"
        >
          <template #actions>
            <ui-icon-button icon="plus" label="Add stylesheet" size="sm" @click="addFile" />
          </template>

          <template #default="{ file }">
            <ui-code-editor
              :ref="(editor: unknown) => registerEditor(file.id, editor)"
              :model-value="contentFor(file.id)"
              :label="languageFor(file.id) === 'html' ? 'HTML source' : 'CSS source: ' + file.label"
              :language="languageFor(file.id)"
              fill
              @update:model-value="updateFile(file.id, $event)"
            />
          </template>
        </ui-file-tabs>
      </section>
    </div>

    <ui-text variant="caption" tone="muted">
      All analysis runs locally in your browser. Your source is never uploaded.
    </ui-text>

    <ui-dialog
      :open="confirmation !== null"
      :heading="
        confirmation?.kind === 'remove'
          ? 'Remove ' + confirmation.file.label + '?'
          : 'Reset workspace?'
      "
      :description="
        confirmation?.kind === 'remove'
          ? 'This file and its contents will be removed. Existing import statements will be kept.'
          : 'All changes to this project will be discarded.'
      "
      @update:open="cancelConfirmation"
    >
      <template #actions>
        <ui-button variant="secondary" @click="cancelConfirmation"> Cancel </ui-button>

        <ui-button variant="danger" @click="confirmAction">
          {{ confirmation?.kind === 'remove' ? 'Remove file' : 'Reset workspace' }}
        </ui-button>
      </template>
    </ui-dialog>
  </section>
</template>

<style scoped>
.playground {
  display: grid;
  gap: var(--deansu-space-32);
  min-width: 0;
}

.playground__header {
  display: flex;
  flex-wrap: wrap;
  align-items: flex-end;
  justify-content: space-between;
  gap: var(--deansu-space-24);
}

.playground__title {
  margin-block-end: var(--deansu-space-8);
}

.playground__actions {
  display: flex;
  min-width: 0;
  max-width: 100%;
  flex-wrap: wrap;
  align-items: center;
  gap: var(--deansu-space-12);
}

.playground__workspace {
  --playground-pane-height: clamp(20rem, 38dvh, 36rem);

  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: var(--deansu-space-24);
}

.playground__panel {
  display: grid;
  grid-template-columns: minmax(0, 1fr);
  grid-template-rows: auto var(--playground-pane-height);
  gap: var(--deansu-space-12);
  min-width: 0;
}

.playground__panel-heading {
  margin: 0;
  font-size: var(--deansu-font-size-h4);
}

.playground__panel > .playground__panel-heading,
.playground__panel-header {
  min-block-size: var(--deansu-size-28);
}

.playground__panel-header {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: space-between;
  gap: var(--deansu-space-8);
  min-width: 0;
}

.playground__analysis--expanded {
  grid-column: 1 / -1;
  grid-template-rows: auto minmax(0, 1fr);
}

.playground__analysis--expanded > :last-child {
  min-height: clamp(32rem, 65dvh, 56rem);
}

.playground__preview {
  overflow: hidden;
  border: var(--deansu-border-width-thin) solid var(--deansu-color-border-subtle);
  border-radius: var(--deansu-radius-md);
}

.playground__source {
  grid-column: 1 / -1;
}

.playground__file-tabs {
  min-height: 0;
  overflow: hidden;
  border: var(--deansu-border-width-thin) solid var(--deansu-color-border);
  border-radius: var(--deansu-radius-md);
  background-color: var(--deansu-color-surface-recessed);
}

.playground__file-tabs :deep(.cm-editor) {
  border: 0;
  border-radius: 0;
}

@media (max-width: 56rem) {
  .playground__workspace {
    --playground-pane-height: clamp(18rem, 40svh, 26rem);

    grid-template-columns: minmax(0, 1fr);
  }

  .playground__header {
    align-items: flex-start;
  }
}
</style>
