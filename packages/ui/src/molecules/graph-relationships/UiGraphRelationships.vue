<script setup lang="ts">
import { computed, nextTick, ref, useTemplateRef, watch } from 'vue'
import UiFindingSection from '../finding-section/UiFindingSection.vue'
import UiBadge from '../../atoms/badge/UiBadge.vue'
import UiButton from '../../atoms/button/UiButton.vue'
import UiText from '../../atoms/text/UiText.vue'
import { getBadgeVariant } from '../../graph/badge.js'
import { createGraphRelationshipIndex } from '../../graph/relationships.js'
import type { GraphRelationshipDirection } from '../../graph/relationships.js'
import type { UiGraphNode } from '../../graph/types.js'
import type { UiGraphRelationshipsProps } from './types.js'

const props = withDefaults(defineProps<UiGraphRelationshipsProps>(), {
  disabled: false,
})

const emit = defineEmits<{
  'update:modelValue': [value: string | null]
}>()

const pageSize = 20

const relationshipPage = ref(0)
const section = useTemplateRef<HTMLElement>('section')
const clearButton = useTemplateRef<InstanceType<typeof UiButton>>('clearButton')

const index = computed(() => createGraphRelationshipIndex(props.nodes, props.edges))

const selectedNode = computed(() =>
  props.modelValue === null ? undefined : index.value.nodesById.get(props.modelValue),
)

const relationships = computed(() =>
  selectedNode.value ? (index.value.relationshipsByNodeId.get(selectedNode.value.id) ?? []) : [],
)

const relationshipPageCount = computed(() =>
  Math.max(1, Math.ceil(relationships.value.length / pageSize)),
)

const visibleRelationships = computed(() =>
  relationships.value.slice(
    relationshipPage.value * pageSize,
    (relationshipPage.value + 1) * pageSize,
  ),
)

const directionLabels: Record<GraphRelationshipDirection, string> = {
  incoming: 'Incoming',
  outgoing: 'Outgoing',
  undirected: 'Undirected',
  self: 'Self relationship',
}

const relationshipGroups = computed(() =>
  (Object.keys(directionLabels) as GraphRelationshipDirection[])
    .map((direction) => ({
      direction,
      label: directionLabels[direction],
      relationships: visibleRelationships.value.filter(
        (relationship) => relationship.direction === direction,
      ),
    }))
    .filter((group) => group.relationships.length > 0),
)

function getNodeLabel(node: UiGraphNode): string {
  return node.description ? `${node.label} ${node.description}` : node.label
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

function changeRelationshipPage(delta: number, event: MouseEvent): void {
  if (!props.disabled) {
    relationshipPage.value = Math.max(
      0,
      Math.min(relationshipPageCount.value - 1, relationshipPage.value + delta),
    )
    restorePaginationFocus(event)
  }
}

watch(index, async () => {
  const previousFocus = document.activeElement

  if (
    props.disabled ||
    !(previousFocus instanceof HTMLElement) ||
    !section.value?.contains(previousFocus)
  ) {
    return
  }

  await nextTick()

  if (props.disabled || previousFocus.isConnected || document.activeElement !== document.body) {
    return
  }

  const button = clearButton.value?.$el

  if (button instanceof HTMLButtonElement && !button.disabled) {
    button.focus({ preventScroll: true })
  }
})

watch(relationshipPageCount, (count) => {
  relationshipPage.value = Math.min(relationshipPage.value, count - 1)
})

watch(
  () => props.modelValue,
  () => {
    relationshipPage.value = 0
  },
)
</script>

<template>
  <section ref="section" class="ui-graph-relationships__section" aria-label="Graph relationships">
    <div class="ui-graph-relationships__heading">
      <ui-text variant="label">Relationships</ui-text>

      <ui-badge v-if="selectedNode">
        {{ relationships.length }}
      </ui-badge>
    </div>

    <ui-text v-if="!selectedNode" tone="secondary">
      Select a node to explore its relationships.
    </ui-text>

    <template v-else>
      <div class="ui-graph-relationships__heading">
        <ui-text variant="label">
          {{ getNodeLabel(selectedNode) }}
        </ui-text>

        <ui-button
          ref="clearButton"
          variant="ghost"
          size="sm"
          :disabled="disabled"
          @click="emit('update:modelValue', null)"
        >
          Clear selection
        </ui-button>
      </div>

      <slot name="node-details" :node="selectedNode" />

      <ui-text v-if="relationships.length === 0" tone="secondary">
        This node has no relationships.
      </ui-text>

      <template v-else>
        <ui-finding-section
          v-for="group in relationshipGroups"
          :key="group.direction"
          :label="group.label"
          :count="group.relationships.length"
        >
          <ul class="ui-graph-relationships__items">
            <li
              v-for="relationship in group.relationships"
              :key="relationship.edge.id"
              class="ui-graph-relationships__item"
            >
              <ui-badge :variant="getBadgeVariant(relationship.edge.tone)">
                {{ relationship.edge.label }}
              </ui-badge>

              <ui-button
                class="ui-graph-relationships__node"
                variant="ghost"
                size="sm"
                :disabled="disabled"
                @click="emit('update:modelValue', relationship.node.id)"
              >
                <ui-text as="span" variant="label">
                  {{ relationship.node.label }}
                </ui-text>
                {{ ' ' }}
                <ui-badge
                  v-if="relationship.node.description"
                  :variant="getBadgeVariant(relationship.node.tone)"
                >
                  {{ relationship.node.description }}
                </ui-badge>
              </ui-button>

              <slot name="relationship-details" :relationship="relationship" />
            </li>
          </ul>
        </ui-finding-section>
      </template>

      <div
        v-if="relationshipPageCount > 1"
        class="ui-graph-relationships__pagination"
        role="group"
        aria-label="Relationship pagination"
      >
        <ui-button
          variant="outline"
          size="sm"
          aria-label="Previous relationship page"
          :disabled="disabled || relationshipPage === 0"
          @click="changeRelationshipPage(-1, $event)"
        >
          Previous
        </ui-button>

        <ui-text as="span" variant="caption" aria-live="polite" aria-atomic="true">
          Page {{ relationshipPage + 1 }} of
          {{ relationshipPageCount }}
        </ui-text>

        <ui-button
          variant="outline"
          size="sm"
          aria-label="Next relationship page"
          :disabled="disabled || relationshipPage >= relationshipPageCount - 1"
          @click="changeRelationshipPage(1, $event)"
        >
          Next
        </ui-button>
      </div>
    </template>
  </section>
</template>

<style scoped>
@layer deansu.components {
  .ui-graph-relationships__section {
    display: grid;
    align-content: start;
    gap: var(--deansu-space-8);
    min-width: 0;
    padding: var(--deansu-space-8);
    border-radius: var(--deansu-radius-sm);
    background-color: var(--deansu-color-surface-recessed);
  }

  .ui-graph-relationships__heading {
    display: flex;
    align-items: center;
    justify-content: space-between;
    flex-wrap: wrap;
    gap: var(--deansu-space-8);
    min-width: 0;
    overflow-wrap: anywhere;
  }

  .ui-graph-relationships__items {
    display: grid;
    gap: var(--deansu-space-4);
    min-width: 0;
    margin: 0;
    padding: 0;
    list-style: none;
  }

  .ui-graph-relationships__item {
    display: grid;
    gap: var(--deansu-space-4);
    min-width: 0;
    padding: var(--deansu-space-4);
    border-block-end: var(--deansu-border-width-thin) solid var(--deansu-color-border-subtle);
    overflow-wrap: anywhere;
  }

  .ui-graph-relationships__item:last-child {
    border-block-end: 0;
  }

  .ui-graph-relationships__node {
    justify-content: flex-start;
    flex-wrap: wrap;
    width: 100%;
    min-width: 0;
    height: auto;
    white-space: normal;
    text-align: start;
    overflow-wrap: anywhere;
  }

  .ui-graph-relationships__pagination {
    display: flex;
    align-items: center;
    justify-content: space-between;
    flex-wrap: wrap;
    gap: var(--deansu-space-8);
  }
}
</style>
