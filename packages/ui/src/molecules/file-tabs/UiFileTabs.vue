<script setup lang="ts">
import { computed, nextTick, ref, useId, useTemplateRef, watch } from 'vue'
import UiIcon from '../../atoms/icon/UiIcon.vue'
import type { UiFileTab, UiFileTabsProps } from './types.js'

const props = withDefaults(defineProps<UiFileTabsProps>(), {
  fill: false,
})

const emit = defineEmits<{
  'update:modelValue': [value: number]
  rename: [id: number]
  'commit-rename': [id: number, name: string]
  close: [id: number]
}>()

defineSlots<{
  default: (props: { readonly file: UiFileTab; readonly active: boolean }) => unknown
  actions?: () => unknown
  empty?: () => unknown
}>()

const id = useId()
const tabList = useTemplateRef<HTMLElement>('tabList')
function filenameInput() {
  return tabList.value?.querySelector<HTMLInputElement>('input')
}

const emptyState = ref<HTMLElement | null>(null)

const editingId = ref<number | null>(null)
const filename = ref('')
const error = ref('')

const editingFile = computed(() => props.files.find((file) => file.id === editingId.value))

function tabId(fileId: number): string {
  return `${id}-tab-${fileId}`
}

function panelId(fileId: number): string {
  return `${id}-panel-${fileId}`
}

function findTab(fileId: number): HTMLButtonElement | undefined {
  return Array.from(tabList.value?.querySelectorAll<HTMLButtonElement>('[role="tab"]') ?? []).find(
    (tab) => tab.id === tabId(fileId),
  )
}

function revealTab(fileId: number): void {
  const tab = editingId.value === fileId ? filenameInput() : findTab(fileId)
  const list = tabList.value

  if (!tab || !list) {
    return
  }

  const tabBounds = tab.getBoundingClientRect()
  const listBounds = list.getBoundingClientRect()

  if (tabBounds.left < listBounds.left) {
    list.scrollLeft += tabBounds.left - listBounds.left
  } else if (tabBounds.right > listBounds.right) {
    list.scrollLeft += tabBounds.right - listBounds.right
  }
}

function selectFile(fileId: number): void {
  if (fileId !== props.modelValue) {
    emit('update:modelValue', fileId)
  }
}

function focusFile(fileId: number | null): void {
  if (fileId === null) {
    return
  }

  const tab = findTab(fileId)

  tab?.focus({ preventScroll: true })
  revealTab(fileId)
}

function focusEmptyState(): void {
  const empty = emptyState.value

  if (!empty) {
    return
  }

  const candidates = empty.querySelectorAll<HTMLElement>(
    'button, a[href], input, select, textarea, [tabindex]',
  )

  for (const candidate of candidates) {
    if (
      candidate.tabIndex < 0 ||
      candidate.matches(':disabled') ||
      candidate.closest('[hidden], [inert], [aria-hidden="true"], [aria-disabled="true"]')
    ) {
      continue
    }

    candidate.focus({ preventScroll: true })

    if (document.activeElement === candidate) {
      return
    }
  }

  empty.focus({ preventScroll: true })
}

function requestRename(file: UiFileTab): void {
  if (!file.renamable) {
    return
  }

  emit('rename', file.id)

  editingId.value = file.id
  filename.value = file.label
  error.value = ''

  void nextTick(() => {
    const input = filenameInput()

    if (!input || editingId.value !== file.id) {
      return
    }

    const extension = file.label.lastIndexOf('.')

    revealTab(file.id)
    input.focus({ preventScroll: true })
    input.setSelectionRange(0, extension > 0 ? extension : file.label.length)
  })
}

function cancelOnBlur(): void {
  editingId.value = null
  filename.value = ''
  error.value = ''
}

function finishRename(): void {
  cancelOnBlur()

  void nextTick(() => {
    focusFile(props.modelValue)
  })
}

function commitRename(): void {
  const file = editingFile.value

  if (!file?.renamable) {
    return
  }

  const name = filename.value

  if (name === file.label) {
    finishRename()
    return
  }

  if (!name.trim()) {
    error.value = 'Enter a filename.'
    filenameInput()?.focus()
    return
  }

  const validationError = props.validateRename?.(file.id, name)

  if (validationError) {
    error.value = validationError
    filenameInput()?.focus()
    return
  }

  emit('commit-rename', file.id, name)

  finishRename()
}

function handleFilenameKeydown(event: KeyboardEvent): void {
  if (event.isComposing) {
    return
  }

  if (event.key === 'Enter') {
    event.preventDefault()
    commitRename()
  } else if (event.key === 'Escape') {
    event.preventDefault()
    finishRename()
  }
}

function requestClose(file: UiFileTab): void {
  if (file.closable) {
    emit('close', file.id)
  }
}

function isCloseTarget(event: MouseEvent): boolean {
  return event.target instanceof Element && event.target.closest('.ui-file-tabs__close') !== null
}

function activateTab(event: MouseEvent, file: UiFileTab): void {
  if (isCloseTarget(event)) {
    requestClose(file)
    return
  }

  selectFile(file.id)
}

function handleKeydown(event: KeyboardEvent, index: number): void {
  if (event.altKey || event.ctrlKey || event.metaKey || event.shiftKey) {
    return
  }

  const current = props.files[index]

  if (!current) {
    return
  }

  if (event.key === 'F2' && current.renamable) {
    event.preventDefault()

    if (!event.repeat) {
      requestRename(current)
    }

    return
  }

  if (event.key === 'Delete' && current.closable) {
    event.preventDefault()

    if (!event.repeat) {
      requestClose(current)
    }

    return
  }

  const count = props.files.length
  let destination: number

  switch (event.key) {
    case 'ArrowRight':
      destination = (index + 1) % count
      break

    case 'ArrowLeft':
      destination = (index - 1 + count) % count
      break

    case 'Home':
      destination = 0
      break

    case 'End':
      destination = count - 1
      break

    default:
      return
  }

  const file = props.files[destination]

  if (!file) {
    return
  }

  event.preventDefault()

  selectFile(file.id)
  focusFile(file.id)
}

watch(
  () => props.modelValue,
  async (fileId) => {
    if (editingId.value !== null && editingId.value !== fileId) {
      editingId.value = null
      filename.value = ''
      error.value = ''
    }

    await nextTick()
    if (fileId !== null) {
      revealTab(fileId)
    }
  },
  { immediate: true },
)

watch(
  () => props.files.map((file) => file.id),
  async (fileIds, previousFileIds) => {
    const focused = document.activeElement

    const removedFocusedTab = previousFileIds.some(
      (fileId) => !fileIds.includes(fileId) && findTab(fileId) === focused,
    )

    if (!removedFocusedTab) {
      return
    }

    await nextTick()

    if (focused?.isConnected || document.activeElement !== document.body) {
      return
    }

    if (props.files.length) {
      focusFile(props.modelValue ?? props.files[0]?.id ?? null)
    } else {
      focusEmptyState()
    }
  },
)

watch(editingFile, (file) => {
  if (editingId.value !== null && !file?.renamable) {
    finishRename()
  }
})

defineExpose({ focusFile, requestRename })
</script>

<template>
  <div class="ui-file-tabs" :class="{ 'ui-file-tabs--fill': fill }">
    <div v-if="files.length || $slots.actions" class="ui-file-tabs__header">
      <div
        v-if="files.length"
        ref="tabList"
        class="ui-file-tabs__list"
        :role="editingFile ? 'group' : 'tablist'"
        :aria-label="label"
      >
        <div
          v-for="(file, index) in files"
          :key="file.id"
          class="ui-file-tabs__item"
          :class="{ 'ui-file-tabs__item--selected': file.id === modelValue }"
          role="none"
        >
          <input
            v-if="editingId === file.id"
            v-model="filename"
            type="text"
            class="ui-file-tabs__filename"
            :aria-label="'Rename ' + file.label"
            :aria-invalid="error ? 'true' : undefined"
            :aria-describedby="error ? id + '-error' : undefined"
            autocomplete="off"
            spellcheck="false"
            @input="error = ''"
            @keydown="handleFilenameKeydown"
            @blur="cancelOnBlur"
          />

          <button
            :id="tabId(file.id)"
            :class="{ 'ui-file-tabs__tab--editing': editingId === file.id }"
            type="button"
            :role="editingFile ? undefined : 'tab'"
            class="ui-file-tabs__tab"
            :aria-selected="editingFile ? undefined : file.id === modelValue"
            :aria-controls="panelId(file.id)"
            :tabindex="file.id === modelValue || (modelValue === null && index === 0) ? 0 : -1"
            :aria-keyshortcuts="
              [file.renamable && 'F2', file.closable && 'Delete'].filter(Boolean).join(' ') ||
              undefined
            "
            @click="activateTab($event, file)"
            @dblclick="!isCloseTarget($event) && requestRename(file)"
            @keydown="handleKeydown($event, index)"
          >
            <span>{{ file.label }}</span>

            <span v-if="file.closable" class="ui-file-tabs__close" aria-hidden="true">
              <ui-icon name="close" size="sm" />
            </span>
          </button>
        </div>
      </div>

      <div v-if="$slots.actions" class="ui-file-tabs__actions">
        <slot name="actions" />
      </div>
    </div>

    <p v-if="error" :id="id + '-error'" class="ui-file-tabs__error" role="alert">
      {{ error }}
    </p>

    <div
      v-for="file in files"
      :id="panelId(file.id)"
      :key="file.id"
      class="ui-file-tabs__panel"
      :role="editingFile ? 'region' : 'tabpanel'"
      :aria-label="editingFile ? file.label : undefined"
      :aria-labelledby="editingFile ? undefined : tabId(file.id)"
      :hidden="file.id !== modelValue"
    >
      <slot :file="file" :active="file.id === modelValue" />
    </div>

    <div v-if="modelValue === null" ref="emptyState" class="ui-file-tabs__empty" tabindex="-1">
      <slot name="empty" />
    </div>
  </div>
</template>

<style scoped>
@layer deansu.components {
  .ui-file-tabs {
    display: flex;
    flex-direction: column;
    min-width: 0;
    min-height: 0;
  }

  .ui-file-tabs--fill {
    flex: 1 1 0;
    min-height: 0;
  }

  .ui-file-tabs--fill .ui-file-tabs__panel:not([hidden]) {
    display: flex;
    flex: 1 1 0;
    flex-direction: column;
    overflow: hidden;
  }

  .ui-file-tabs__empty {
    display: flex;
    align-self: stretch;
    flex: 1;
    min-width: 0;
    min-height: 0;
    flex-direction: column;
    align-items: center;
    justify-content: center;
  }

  .ui-file-tabs__header {
    display: flex;
    align-items: center;
    min-width: 0;
    border-bottom: var(--deansu-border-width-thin) solid var(--deansu-color-border-subtle);
    background-color: var(--deansu-color-surface);
  }

  .ui-file-tabs__list {
    display: flex;
    align-items: stretch;
    min-width: 0;
    overflow-x: auto;
    overscroll-behavior-inline: contain;
    scrollbar-width: thin;
  }

  .ui-file-tabs__item {
    position: relative;
    min-width: 0;
    max-width: 100%;
    display: flex;
    flex-shrink: 0;
    align-items: center;
    color: var(--deansu-color-text-muted);
    transition: background-color var(--deansu-duration-fast) var(--deansu-easing-standard);
  }

  .ui-file-tabs__item:hover {
    background-color: var(--deansu-color-surface-hover);
    color: var(--deansu-color-text);
  }

  .ui-file-tabs__item--selected {
    background-color: var(--deansu-color-surface-recessed);
    color: var(--deansu-color-text);
  }

  .ui-file-tabs__item--selected::after {
    position: absolute;
    inset-inline: 0;
    inset-block-end: 0;
    height: var(--deansu-space-2);
    background-color: var(--deansu-color-primary-text);
    pointer-events: none;
    content: '';
  }

  .ui-file-tabs__tab {
    border: 0;
    background-color: transparent;
    color: inherit;
    cursor: pointer;
  }

  .ui-file-tabs__tab {
    display: inline-flex;
    box-sizing: border-box;
    min-width: 0;
    max-width: 100%;
    align-items: center;
    gap: var(--deansu-space-6);
    min-height: var(--deansu-control-height-md);
    padding-inline: var(--deansu-space-12);
    font-family: var(--deansu-font-family-mono);
    font-size: var(--deansu-font-size-label);
    line-height: var(--deansu-line-height-compact);
    white-space: nowrap;
  }

  .ui-file-tabs__tab[aria-selected='true'] {
    font-weight: var(--deansu-font-weight-medium);
  }

  .ui-file-tabs__tab:has(.ui-file-tabs__close) {
    padding-inline-end: 0;
  }

  .ui-file-tabs__tab > span:first-child {
    min-width: 0;
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }

  .ui-file-tabs__close {
    display: inline-flex;
    flex-shrink: 0;
    align-items: center;
    justify-content: center;
    width: var(--deansu-size-24);
    height: var(--deansu-size-24);
    margin-inline-end: var(--deansu-space-6);
    padding: 0;
    border-radius: var(--deansu-radius-sm);
    color: var(--deansu-color-text-muted);
  }

  .ui-file-tabs__close:hover {
    background-color: var(--deansu-color-surface-active);
    color: var(--deansu-color-text);
  }

  .ui-file-tabs__tab:focus-visible {
    outline: var(--deansu-focus-outline-width) solid var(--deansu-color-focus);
    outline-offset: calc(-1 * var(--deansu-focus-outline-width));
  }

  .ui-file-tabs__actions {
    display: flex;
    flex-shrink: 0;
    align-items: center;
    gap: var(--deansu-space-2);
    padding-inline: var(--deansu-space-4);
  }

  .ui-file-tabs__tab--editing {
    visibility: hidden;
  }

  .ui-file-tabs__filename {
    position: absolute;
    inset-inline: 0;
    width: 100%;
    box-sizing: border-box;
    min-width: 0;
    min-height: var(--deansu-control-height-sm);
    padding-inline: var(--deansu-space-8);
    border: var(--deansu-border-width-thin) solid var(--deansu-color-border);
    border-radius: var(--deansu-radius-sm);
    background-color: var(--deansu-color-background);
    color: var(--deansu-color-text);
    font-family: var(--deansu-font-family-mono);
    font-size: var(--deansu-font-size-label);
  }

  .ui-file-tabs__filename:focus-visible {
    outline: var(--deansu-focus-outline-width) solid var(--deansu-color-focus);
    outline-offset: calc(-1 * var(--deansu-focus-outline-width));
  }

  .ui-file-tabs__filename[aria-invalid='true'] {
    border-color: var(--deansu-color-error);
  }

  .ui-file-tabs__error {
    margin: var(--deansu-space-4) 0 0;
    color: var(--deansu-color-error);
    font-size: var(--deansu-font-size-label);
  }

  .ui-file-tabs__panel {
    flex: 1;
    min-width: 0;
    min-height: 0;
  }

  .ui-file-tabs__panel[hidden] {
    display: none;
  }
}
</style>
