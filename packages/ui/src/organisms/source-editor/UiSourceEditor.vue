<script setup lang="ts">
import { computed } from 'vue'
import UiCodeEditor from '../../molecules/code-editor/UiCodeEditor.vue'
import UiEmptyState from '../../molecules/empty-state/UiEmptyState.vue'
import UiFileTabs from '../../molecules/file-tabs/UiFileTabs.vue'
import UiPanelHeader from '../../molecules/panel-header/UiPanelHeader.vue'
import type { UiHeadingLevel } from '../../atoms/heading/types.js'
import type { UiCodeEditorSelection } from '../../molecules/code-editor/types.js'
import type { UiSourceEditorProps } from './types.js'

const props = defineProps<UiSourceEditorProps>()

const emit = defineEmits<{
  'update:modelValue': [id: number]
  'update:content': [id: number, content: string]
  'selection-change': [id: number, selection: UiCodeEditorSelection]
  close: [id: number]
}>()

defineSlots<{
  actions?: () => unknown
  'empty-actions'?: () => unknown
}>()

const tabs = computed(() =>
  props.files.map((file) => ({
    id: file.id,
    label: file.label,
    closable: true,
  })),
)

const documents = computed(() => new Map(props.files.map((file) => [file.id, file])))

const emptyLevel = computed(() => Math.min(props.level + 1, 6) as UiHeadingLevel)

const editors = new Map<number, InstanceType<typeof UiCodeEditor>>()

function registerEditor(id: number, editor: unknown): void {
  if (editor) {
    editors.set(id, editor as InstanceType<typeof UiCodeEditor>)
  } else {
    editors.delete(id)
  }
}

function updateSelection(id: number, selection: UiCodeEditorSelection): void {
  if (props.modelValue === id) {
    emit('selection-change', id, selection)
  }
}

function focusFile(id: number): void {
  if (props.modelValue === id) {
    editors.get(id)?.focus()
  }
}

function selectRange(id: number, start: number, end: number): void {
  if (props.modelValue === id) {
    editors.get(id)?.selectRange(start, end)
  }
}

defineExpose({ focusFile, selectRange })
</script>

<template>
  <div class="ui-source-editor">
    <ui-panel-header :heading="heading" :level="level">
      <template v-if="$slots.actions" #actions>
        <slot name="actions" />
      </template>
    </ui-panel-header>

    <ui-file-tabs
      :files="tabs"
      :model-value="modelValue"
      label="Open files"
      :fill="true"
      @update:model-value="emit('update:modelValue', $event)"
      @close="emit('close', $event)"
    >
      <template #default="{ file }">
        <ui-code-editor
          :ref="(editor) => registerEditor(file.id, editor)"
          :model-value="documents.get(file.id)?.content ?? ''"
          :language="documents.get(file.id)?.language ?? 'text'"
          :label="file.label"
          :read-only="readOnly ?? false"
          :wrap="wrap ?? false"
          fill
          @update:model-value="emit('update:content', file.id, $event)"
          @selection-change="updateSelection(file.id, $event)"
        />
      </template>

      <template #empty>
        <ui-empty-state
          heading="No open files"
          :level="emptyLevel"
          description="Select a file from the workspace to begin editing."
          icon="file"
        >
          <template v-if="$slots['empty-actions']" #actions>
            <slot name="empty-actions" />
          </template>
        </ui-empty-state>
      </template>
    </ui-file-tabs>
  </div>
</template>

<style scoped>
@layer deansu.components {
  .ui-source-editor {
    display: flex;
    flex: 1;
    flex-direction: column;
    min-width: 0;
    min-height: 0;
    height: 100%;
    overflow: hidden;
  }

  .ui-source-editor > :deep(.ui-file-tabs) {
    height: auto;
  }

  .ui-source-editor :deep(.cm-editor) {
    border: 0;
    border-radius: 0;
  }
}
</style>
