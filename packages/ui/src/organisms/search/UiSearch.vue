<script setup lang="ts">
import {
  computed,
  nextTick,
  onBeforeUnmount,
  onMounted,
  ref,
  useId,
  useTemplateRef,
  watch,
} from 'vue'
import UiButton from '../../atoms/button/UiButton.vue'
import UiIcon from '../../atoms/icon/UiIcon.vue'
import UiIconButton from '../../atoms/icon-button/UiIconButton.vue'
import UiInput from '../../atoms/input/UiInput.vue'
import UiText from '../../atoms/text/UiText.vue'
import type { UiSearchProps, UiSearchResult } from './types.js'

const props = withDefaults(defineProps<UiSearchProps>(), {
  placeholder: 'Search...',
  emptyMessage: 'No results found.',
  shortcut: false,
})

const emit = defineEmits<{
  'update:modelValue': [value: string]
  select: [result: UiSearchResult]
}>()

const root = useTemplateRef<HTMLDivElement>('root')
const dialog = useTemplateRef<HTMLDialogElement>('dialog')
const input = useTemplateRef<InstanceType<typeof UiInput>>('input')

const dialogId = useId()
const listboxId = useId()
const isOpen = ref(false)
const activeIndex = ref(0)
const shortcutLabel = ref('Ctrl K')

let previousFocus: HTMLElement | undefined

const hasQuery = computed(() => props.modelValue.trim().length > 0)

const hasResults = computed(() => isOpen.value && hasQuery.value && props.results.length > 0)

const activeResult = computed(() => props.results[activeIndex.value])

function getOptionId(index: number): string {
  return `${listboxId}-option-${index}`
}

const activeOptionId = computed(() =>
  hasResults.value ? getOptionId(activeIndex.value) : undefined,
)

const query = computed({
  get: () => props.modelValue,
  set: (value: string) => {
    activeIndex.value = 0
    emit('update:modelValue', value)
  },
})

watch(
  () => props.results,
  () => {
    activeIndex.value = 0
  },
)

function getTrigger(): HTMLButtonElement | undefined {
  return root.value?.querySelector<HTMLButtonElement>('.ui-search__trigger') ?? undefined
}

function openSearch(invoker?: HTMLElement): void {
  const element = dialog.value

  if (!element) {
    return
  }

  if (!element.open) {
    const focusedElement = document.activeElement

    previousFocus =
      invoker ??
      (focusedElement instanceof HTMLElement && focusedElement !== document.body
        ? focusedElement
        : getTrigger())

    activeIndex.value = 0
    element.showModal()
    isOpen.value = true
  }

  input.value?.focus()
}

function handleTriggerClick(event: MouseEvent): void {
  openSearch(event.currentTarget instanceof HTMLElement ? event.currentTarget : undefined)
}

function restoreFocus(): void {
  if (!isOpen.value) {
    return
  }

  isOpen.value = false

  const target = previousFocus?.isConnected ? previousFocus : getTrigger()

  previousFocus = undefined
  target?.focus({ preventScroll: true })
}

function closeSearch(): void {
  if (dialog.value?.open) {
    dialog.value.close()
  }

  restoreFocus()
}

function handleDialogClose(): void {
  if (!dialog.value?.open) {
    restoreFocus()
  }
}

function clearSearch(): void {
  query.value = ''
  input.value?.focus()
}

function selectResult(result: UiSearchResult): void {
  closeSearch()
  activeIndex.value = 0
  emit('update:modelValue', '')
  emit('select', result)
}

function handleKeydown(event: KeyboardEvent): void {
  if (event.isComposing || !hasResults.value) {
    return
  }

  if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
    event.preventDefault()

    const count = props.results.length
    const direction = event.key === 'ArrowDown' ? 1 : -1

    activeIndex.value = (activeIndex.value + direction + count) % count

    void nextTick(() => {
      document.getElementById(getOptionId(activeIndex.value))?.scrollIntoView?.({
        block: 'nearest',
      })
    })

    return
  }

  if (event.key === 'Enter' && activeResult.value) {
    event.preventDefault()
    selectResult(activeResult.value)
  }
}

function handleShortcut(event: KeyboardEvent): void {
  if (
    !props.shortcut ||
    event.defaultPrevented ||
    event.altKey ||
    event.shiftKey ||
    !(event.metaKey || event.ctrlKey) ||
    event.key.toLowerCase() !== 'k'
  ) {
    return
  }

  event.preventDefault()
  openSearch()
}

onMounted(() => {
  if (/Mac|iPhone|iPad/.test(navigator.platform)) {
    shortcutLabel.value = '⌘ K'
  }

  window.addEventListener('keydown', handleShortcut)
})

onBeforeUnmount(() => {
  window.removeEventListener('keydown', handleShortcut)

  previousFocus = undefined
  isOpen.value = false

  if (dialog.value?.open) {
    dialog.value.close()
  }
})
</script>

<template>
  <div ref="root" class="ui-search">
    <ui-button
      variant="ghost"
      class="ui-search__trigger"
      :aria-label="label"
      aria-haspopup="dialog"
      :aria-expanded="isOpen"
      :aria-controls="dialogId"
      :aria-keyshortcuts="shortcut ? 'Control+K Meta+K' : undefined"
      @click="handleTriggerClick"
    >
      <ui-icon name="search" size="sm" />
      Search

      <kbd v-if="shortcut" aria-hidden="true" class="ui-search__key">
        {{ shortcutLabel }}
      </kbd>
    </ui-button>

    <dialog
      :id="dialogId"
      ref="dialog"
      class="ui-search__dialog"
      :aria-label="label"
      @cancel.prevent="closeSearch"
      @close="handleDialogClose"
      @click.self="closeSearch"
    >
      <div class="ui-search__panel">
        <div class="ui-search__header">
          <div class="ui-search__field">
            <ui-icon name="search" class="ui-search__icon" />

            <ui-input
              ref="input"
              v-model="query"
              class="ui-search__input"
              role="combobox"
              :aria-label="label"
              aria-autocomplete="list"
              aria-haspopup="listbox"
              :aria-expanded="hasResults"
              :aria-controls="hasResults ? listboxId : undefined"
              :aria-activedescendant="activeOptionId"
              :placeholder="placeholder"
              autocomplete="off"
              inputmode="search"
              spellcheck="false"
              @keydown="handleKeydown"
            />

            <ui-button
              v-if="modelValue"
              variant="ghost"
              size="sm"
              aria-label="Clear search"
              class="ui-search__clear"
              @click="clearSearch"
            >
              Clear
            </ui-button>
          </div>

          <ui-icon-button icon="close" label="Close search" @click="closeSearch" />
        </div>

        <div class="ui-search__body">
          <template v-if="hasResults">
            <ui-text role="status" variant="caption" tone="muted" class="ui-search__count">
              {{ results.length }} {{ results.length === 1 ? 'result' : 'results' }}
            </ui-text>

            <!-- [html-validate-disable-next prefer-native-element -- Editable search uses a custom suggestions listbox.] -->
            <div
              :id="listboxId"
              role="listbox"
              aria-label="Search results"
              class="ui-search__results"
            >
              <button
                v-for="(result, index) in results"
                :id="getOptionId(index)"
                :key="result.id"
                type="button"
                role="option"
                tabindex="-1"
                :aria-selected="index === activeIndex"
                class="ui-search__option"
                @pointermove="activeIndex = index"
                @mousedown.prevent
                @click="selectResult(result)"
              >
                <span class="ui-search__option-header">
                  <ui-text as="span" variant="label" class="ui-search__title">
                    {{ result.title }}
                  </ui-text>

                  <ui-text v-if="result.group" as="span" variant="caption" tone="muted">
                    {{ result.group }}
                  </ui-text>
                </span>

                <ui-text v-if="result.description" as="span" variant="label" tone="secondary">
                  {{ result.description }}
                </ui-text>
              </button>
            </div>
          </template>

          <ui-text v-else-if="hasQuery" role="status" tone="muted" class="ui-search__empty">
            {{ emptyMessage }}
          </ui-text>

          <ui-text v-else tone="muted" class="ui-search__empty"> Type to search. </ui-text>
        </div>

        <div class="ui-search__footer">
          <div class="ui-search__hint">
            <kbd class="ui-search__key">↑ ↓</kbd>
            <ui-text as="span" variant="caption" tone="muted">Navigate</ui-text>
          </div>

          <div class="ui-search__hint">
            <kbd class="ui-search__key">↵</kbd>
            <ui-text as="span" variant="caption" tone="muted">Open</ui-text>
          </div>

          <div class="ui-search__hint">
            <kbd class="ui-search__key">Esc</kbd>
            <ui-text as="span" variant="caption" tone="muted">Close</ui-text>
          </div>
        </div>
      </div>
    </dialog>
  </div>
</template>

<style scoped>
@layer deansu.components {
  .ui-search {
    min-width: 0;
  }

  .ui-search .ui-search__trigger {
    padding-inline: var(--deansu-space-8);
    color: var(--deansu-color-text-secondary);
    font-weight: var(--deansu-font-weight-normal);
    white-space: nowrap;
  }

  .ui-search__key {
    padding: var(--deansu-space-2) var(--deansu-space-4);
    border: var(--deansu-border-width-thin) solid var(--deansu-color-border-subtle);
    border-radius: var(--deansu-radius-sm);
    color: var(--deansu-color-text-muted);
    font-family: var(--deansu-font-family-body);
    font-size: var(--deansu-font-size-caption);
    line-height: var(--deansu-line-height-compact);
    white-space: nowrap;
  }

  .ui-search__dialog {
    box-sizing: border-box;
    position: fixed;
    inset: 0;
    width: min(36rem, calc(100% - 2 * var(--deansu-layout-gutter)));
    height: min(30rem, calc(100dvh - 2 * var(--deansu-layout-gutter)));
    max-width: none;
    max-height: none;
    margin: auto;
    padding: 0;
    overflow: hidden;
    border: var(--deansu-border-width-thin) solid var(--deansu-color-border);
    border-radius: var(--deansu-radius-lg);
    background-color: var(--deansu-color-surface);
    color: var(--deansu-color-text);
  }

  .ui-search__dialog::backdrop {
    background-color: color-mix(in srgb, var(--deansu-color-neutral-950) 65%, transparent);
  }

  .ui-search__panel {
    display: grid;
    grid-template-rows: auto minmax(0, 1fr) auto;
    height: 100%;
  }

  .ui-search__header {
    display: flex;
    align-items: center;
    gap: var(--deansu-space-12);
    padding: var(--deansu-space-16);
    border-bottom: var(--deansu-border-width-thin) solid var(--deansu-color-border-subtle);
  }

  .ui-search__field {
    position: relative;
    flex: 1;
    min-width: 0;
  }

  .ui-search__input {
    --ui-input-padding-start: var(--deansu-space-40);
    --ui-input-padding-end: var(--deansu-space-64);
  }

  .ui-search__icon {
    position: absolute;
    inset-block-start: 50%;
    inset-inline-start: var(--deansu-space-12);
    color: var(--deansu-color-text-muted);
    transform: translateY(-50%);
    pointer-events: none;
  }

  .ui-search__clear {
    position: absolute;
    inset-block-start: 50%;
    inset-inline-end: var(--deansu-space-4);
    transform: translateY(-50%);
  }

  .ui-search__body {
    min-height: 0;
    overflow-y: auto;
    padding: var(--deansu-space-12);
  }

  .ui-search__count {
    padding: var(--deansu-space-4) var(--deansu-space-12) var(--deansu-space-8);
  }

  .ui-search__results {
    display: grid;
    gap: var(--deansu-space-4);
  }

  .ui-search__option {
    display: grid;
    gap: var(--deansu-space-4);
    width: 100%;
    padding: var(--deansu-space-12);
    border: 0;
    border-inline-start: var(--deansu-border-width-medium) solid transparent;
    border-radius: var(--deansu-radius-md);
    background-color: transparent;
    font: inherit;
    text-align: start;
    overflow-wrap: anywhere;
    cursor: pointer;
  }

  .ui-search__option[aria-selected='true'] {
    border-inline-start-color: var(--deansu-color-primary);
    background-color: var(--deansu-color-primary-subtle);
  }

  .ui-search__option-header {
    display: flex;
    flex-wrap: wrap;
    align-items: baseline;
    justify-content: space-between;
    gap: var(--deansu-space-8);
  }

  .ui-search__title {
    font-weight: var(--deansu-font-weight-semibold);
  }

  .ui-search__option[aria-selected='true'] .ui-search__title {
    color: var(--deansu-color-primary-text);
  }

  .ui-search__empty {
    padding: var(--deansu-space-32) var(--deansu-space-12);
    text-align: center;
  }

  .ui-search__footer {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: var(--deansu-space-16);
    padding: var(--deansu-space-12) var(--deansu-space-16);
    border-top: var(--deansu-border-width-thin) solid var(--deansu-color-border-subtle);
  }

  .ui-search__hint {
    display: inline-flex;
    align-items: center;
    gap: var(--deansu-space-8);
  }
}
</style>
