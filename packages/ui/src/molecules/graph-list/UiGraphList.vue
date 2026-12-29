<script setup lang="ts">
import { computed, nextTick, ref, useTemplateRef, watch } from 'vue'
import UiBadge from '../../atoms/badge/UiBadge.vue'
import UiButton from '../../atoms/button/UiButton.vue'
import UiText from '../../atoms/text/UiText.vue'
import { getBadgeVariant } from '../../graph/badge.js'
import { createGraphRelationshipIndex } from '../../graph/relationships.js'
import UiGraphRelationships from '../graph-relationships/UiGraphRelationships.vue'
import type { UiGraphNode } from '../../graph/types.js'
import type { UiGraphListProps } from './types.js'

const props = withDefaults(defineProps<UiGraphListProps>(), {
  disabled: false,
  emptyMessage: 'No graph nodes available.',
})

const emit = defineEmits<{
  'update:modelValue': [value: string | null]
}>()

const pageSize = 20

const nodePage = ref(0)
const nodeList = useTemplateRef<HTMLUListElement>('nodeList')
const directory = useTemplateRef<HTMLElement>('directory')

const index = computed(() => createGraphRelationshipIndex(props.nodes, props.edges))

const selectedNode = computed(() =>
  props.modelValue === null ? undefined : index.value.nodesById.get(props.modelValue),
)

const nodePageCount = computed(() => Math.max(1, Math.ceil(index.value.nodes.length / pageSize)))

const visibleNodes = computed(() =>
  index.value.nodes.slice(nodePage.value * pageSize, (nodePage.value + 1) * pageSize),
)

function getNodeLabel(node: UiGraphNode): string {
  return node.description ? `${node.label} ${node.description}` : node.label
}

function selectNode(id: string | null): void {
  if (!props.disabled) {
    emit('update:modelValue', id)
  }
}

function revealNode(id: string): void {
  const position = index.value.nodes.findIndex((node) => node.id === id)

  if (position !== -1) {
    nodePage.value = Math.floor(position / pageSize)
  }
}

function focusNode(id: string): void {
  const buttons = nodeList.value?.querySelectorAll<HTMLButtonElement>('button[data-node-id]')

  const button = Array.from(buttons ?? []).find((element) => element.dataset.nodeId === id)

  button?.focus()
}

function followRelationship(id: string): void {
  if (props.disabled) {
    return
  }

  const previousFocus = document.activeElement

  selectNode(id)

  void nextTick(() => {
    if (props.disabled || props.modelValue !== id) {
      return
    }

    revealNode(id)

    void nextTick(() => {
      if (
        !props.disabled &&
        props.modelValue === id &&
        (document.activeElement === previousFocus || document.activeElement === document.body)
      ) {
        focusNode(id)
      }
    })
  })
}

function clearSelection(): void {
  const id = selectedNode.value?.id

  if (props.disabled || id === undefined) {
    return
  }

  const previousFocus = document.activeElement

  selectNode(null)

  void nextTick(() => {
    if (props.disabled || props.modelValue !== null) {
      return
    }

    revealNode(id)

    void nextTick(() => {
      if (
        !props.disabled &&
        props.modelValue === null &&
        (document.activeElement === previousFocus || document.activeElement === document.body)
      ) {
        focusNode(id)
      }
    })
  })
}

function restorePaginationFocus(event: MouseEvent): void {
  const button = event.currentTarget

  if (!(button instanceof HTMLButtonElement)) {
    return
  }

  const pagination = button.parentElement

  if (document.activeElement !== button) {
    return
  }

  void nextTick(() => {
    if (props.disabled || !button.disabled || !button.isConnected) {
      return
    }

    if (document.activeElement !== button && document.activeElement !== document.body) {
      return
    }

    pagination?.querySelector<HTMLButtonElement>('button:not(:disabled)')?.focus()
  })
}

function changeNodePage(delta: number, event: MouseEvent): void {
  if (!props.disabled) {
    nodePage.value = Math.max(0, Math.min(nodePageCount.value - 1, nodePage.value + delta))
    restorePaginationFocus(event)
  }
}

watch(index, async () => {
  const previousFocus = document.activeElement

  if (
    props.disabled ||
    !(previousFocus instanceof HTMLElement) ||
    !directory.value?.contains(previousFocus)
  ) {
    return
  }

  await nextTick()

  if (props.disabled || previousFocus.isConnected || document.activeElement !== document.body) {
    return
  }

  const fallback =
    visibleNodes.value.find((node) => node.id === props.modelValue) ?? visibleNodes.value[0]

  if (fallback) {
    focusNode(fallback.id)
  }
})

watch(nodePageCount, (count) => {
  nodePage.value = Math.min(nodePage.value, count - 1)
})

watch(
  [() => props.modelValue, index],
  ([id]) => {
    if (id !== null) {
      revealNode(id)
    }
  },
  { immediate: true },
)
</script>

<template>
  <div class="ui-graph-list" role="group" :aria-label="label" :aria-disabled="disabled">
    <ui-text v-if="index.nodes.length === 0" tone="secondary">
      {{ emptyMessage }}
    </ui-text>

    <template v-else>
      <section ref="directory" class="ui-graph-list__section" aria-label="Graph nodes">
        <div class="ui-graph-list__heading">
          <ui-text variant="label">Nodes</ui-text>
          <ui-badge>{{ index.nodes.length }}</ui-badge>
        </div>

        <ul ref="nodeList" class="ui-graph-list__items">
          <li v-for="node in visibleNodes" :key="node.id" class="ui-graph-list__item">
            <ui-button
              class="ui-graph-list__node"
              variant="ghost"
              size="sm"
              :aria-pressed="modelValue === node.id"
              :aria-label="getNodeLabel(node)"
              :data-node-id="node.id"
              :disabled="disabled"
              @click="selectNode(node.id)"
            >
              <ui-text as="span" variant="label">
                {{ node.label }}
              </ui-text>

              <ui-badge v-if="node.description" :variant="getBadgeVariant(node.tone)">
                {{ node.description }}
              </ui-badge>
            </ui-button>
          </li>
        </ul>

        <div
          v-if="nodePageCount > 1"
          class="ui-graph-list__pagination"
          role="group"
          aria-label="Node pagination"
        >
          <ui-button
            variant="outline"
            size="sm"
            aria-label="Previous node page"
            :disabled="disabled || nodePage === 0"
            @click="changeNodePage(-1, $event)"
          >
            Previous
          </ui-button>

          <ui-text as="span" variant="caption" aria-live="polite" aria-atomic="true">
            Page {{ nodePage + 1 }} of {{ nodePageCount }}
          </ui-text>

          <ui-button
            variant="outline"
            size="sm"
            aria-label="Next node page"
            :disabled="disabled || nodePage >= nodePageCount - 1"
            @click="changeNodePage(1, $event)"
          >
            Next
          </ui-button>
        </div>
      </section>

      <ui-graph-relationships
        :nodes="nodes"
        :edges="edges"
        :model-value="modelValue"
        :disabled="disabled"
        @update:model-value="$event === null ? clearSelection() : followRelationship($event)"
      >
        <template #node-details="scope">
          <slot name="node-details" v-bind="scope" />
        </template>

        <template #relationship-details="scope">
          <slot name="relationship-details" v-bind="scope" />
        </template>
      </ui-graph-relationships>
    </template>
  </div>
</template>

<style scoped>
@layer deansu.components {
  .ui-graph-list {
    display: grid;
    gap: var(--deansu-space-8);
    min-width: 0;
  }

  .ui-graph-list__section {
    display: grid;
    align-content: start;
    gap: var(--deansu-space-8);
    min-width: 0;
    padding: var(--deansu-space-8);
    border-radius: var(--deansu-radius-sm);
    background-color: var(--deansu-color-surface-recessed);
  }

  .ui-graph-list__heading {
    display: flex;
    align-items: center;
    justify-content: space-between;
    flex-wrap: wrap;
    gap: var(--deansu-space-8);
    min-width: 0;
    overflow-wrap: anywhere;
  }

  .ui-graph-list__items {
    display: grid;
    gap: var(--deansu-space-4);
    min-width: 0;
    margin: 0;
    padding: 0;
    list-style: none;
  }

  .ui-graph-list__item {
    display: grid;
    justify-items: start;
    gap: var(--deansu-space-4);
    min-width: 0;
    padding: 0;
    border-block-end: var(--deansu-border-width-thin) solid var(--deansu-color-border-subtle);
    overflow-wrap: anywhere;
  }

  .ui-graph-list__item:last-child {
    border-block-end: 0;
  }

  .ui-graph-list__node {
    justify-content: flex-start;
    flex-wrap: wrap;
    width: 100%;
    min-width: 0;
    height: auto;
    white-space: normal;
    text-align: start;
    overflow-wrap: anywhere;
  }

  .ui-graph-list__node[aria-pressed='true']:enabled {
    --button-background: var(--deansu-color-surface-active);
    --button-background-hover: var(--deansu-color-surface-active);
    --button-background-active: var(--deansu-color-surface-active);
    --button-border: var(--deansu-color-primary-text);
  }

  .ui-graph-list__pagination {
    display: flex;
    align-items: center;
    justify-content: space-between;
    flex-wrap: wrap;
    gap: var(--deansu-space-8);
  }
}
</style>
