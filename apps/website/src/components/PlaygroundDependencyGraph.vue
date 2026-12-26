<script setup lang="ts">
import type { SourceLocation } from '@deansu/contracts'
import { UiBadge, UiButton, UiDependencyGraph, UiText } from '@deansu/ui'
import { computed, ref, watch } from 'vue'
import type { PlaygroundAnalysisResult } from '../playground/analysis.js'
import { buildPlaygroundDependencyGraph } from '../playground/dependency-graph.js'
import { presentPlaygroundDependencyGraph } from '../playground/dependency-graph-presentation.js'
import { getPlaygroundGraphRelationships } from '../playground/dependency-graph-selection.js'
import PlaygroundSourceLocation from './PlaygroundSourceLocation.vue'

const props = defineProps<{
  readonly result: PlaygroundAnalysisResult
  readonly disabled: boolean
}>()

const emit = defineEmits<{
  navigate: [location: SourceLocation]
}>()

const pageSize = 10
const selection = ref<string | null>(null)
const page = ref(0)

const graph = computed(() => buildPlaygroundDependencyGraph(props.result))

const presentation = computed(() => presentPlaygroundDependencyGraph(graph.value))

const selectedNode = computed(() => graph.value.nodes.find(({ id }) => id === selection.value))

const selectedPresentation = computed(() =>
  presentation.value.nodes.find(({ id }) => id === selection.value),
)

const relationships = computed(() => getPlaygroundGraphRelationships(graph.value, selection.value))

const presentedEdges = computed(
  () => new Map(presentation.value.edges.map((edge) => [edge.id, edge])),
)

const pageCount = computed(() => Math.max(1, Math.ceil(relationships.value.length / pageSize)))

const visibleRelationships = computed(() =>
  relationships.value.slice(page.value * pageSize, (page.value + 1) * pageSize),
)

const fallback = computed(() => {
  const node = selectedNode.value

  if (node?.kind !== 'custom-property-reference') {
    return undefined
  }

  if (!node.fallback) {
    return 'No fallback'
  }

  if (node.fallback.text === '') {
    return 'Empty fallback'
  }

  if (!node.fallback.text.trim()) {
    return 'Whitespace fallback'
  }

  return `Fallback: ${node.fallback.text.trim()}`
})

watch(graph, (value) => {
  if (selection.value !== null && !value.nodes.some(({ id }) => id === selection.value)) {
    selection.value = null
  }
})

watch(selection, () => {
  page.value = 0
})

watch(pageCount, (count) => {
  page.value = Math.min(page.value, count - 1)
})

function changePage(delta: number): void {
  if (!props.disabled) {
    page.value = Math.max(0, Math.min(pageCount.value - 1, page.value + delta))
  }
}

function navigate(location: SourceLocation): void {
  if (!props.disabled) {
    emit('navigate', location)
  }
}
</script>

<template>
  <div class="playground-dependency-graph">
    <ui-dependency-graph
      v-model="selection"
      :nodes="presentation.nodes"
      :edges="presentation.edges"
      :disabled="disabled"
      label="Style dependency graph"
      empty-message="No style dependencies discovered."
    />

    <section
      v-if="selectedNode"
      class="playground-dependency-graph__selection"
      aria-label="Selected graph node"
    >
      <div class="playground-dependency-graph__heading">
        <ui-text variant="label">{{ selectedNode.label }}</ui-text>

        <ui-badge v-if="selectedPresentation?.description">
          {{ selectedPresentation.description }}
        </ui-badge>
      </div>

      <playground-source-location
        v-if="selectedNode.location"
        :location="selectedNode.location"
        :disabled="disabled"
        @navigate="navigate"
      />

      <ui-text v-if="fallback" variant="caption" tone="secondary">
        {{ fallback }}
      </ui-text>

      <div class="playground-dependency-graph__heading">
        <ui-text variant="label">Relationships</ui-text>
        <ui-badge>{{ relationships.length }}</ui-badge>
      </div>

      <ui-text v-if="!relationships.length" variant="caption" tone="secondary">
        No relationships discovered.
      </ui-text>

      <ul v-else class="playground-dependency-graph__relationships">
        <li
          v-for="relationship in visibleRelationships"
          :key="relationship.edge.id"
          class="playground-dependency-graph__relationship"
        >
          <div class="playground-dependency-graph__heading">
            <div class="playground-dependency-graph__occurrence">
              <ui-text
                v-if="relationship.node.label !== selectedNode.label || !relationship.node.location"
                variant="label"
              >
                {{ relationship.node.label }}
              </ui-text>

              <playground-source-location
                v-if="relationship.node.location"
                :location="relationship.node.location"
                :disabled="disabled"
                @navigate="navigate"
              />
            </div>

            <ui-badge
              :variant="
                relationship.edge.kind === 'potential-conflict' || relationship.edge.potentialCycle
                  ? 'warning'
                  : relationship.edge.kind === 'defines'
                    ? 'success'
                    : relationship.edge.kind === 'references'
                      ? 'info'
                      : 'neutral'
              "
            >
              {{ presentedEdges.get(relationship.edge.id)?.label }}
            </ui-badge>
          </div>

          <ui-text v-if="relationship.edge.overlappingProperties?.length" variant="code">
            {{ relationship.edge.overlappingProperties.join(', ') }}
          </ui-text>

          <ui-text v-if="relationship.edge.evidence" variant="caption" tone="secondary">
            {{ relationship.edge.evidence.reason }}
          </ui-text>
        </li>
      </ul>

      <div
        v-if="pageCount > 1"
        class="playground-dependency-graph__pagination"
        role="group"
        aria-label="Selected node relationship pagination"
      >
        <ui-button
          variant="outline"
          size="sm"
          aria-label="Previous selected node relationship page"
          :disabled="disabled || page === 0"
          @click="changePage(-1)"
        >
          Previous
        </ui-button>

        <ui-text variant="caption" aria-live="polite" aria-atomic="true">
          Page {{ page + 1 }} of {{ pageCount }}
        </ui-text>

        <ui-button
          variant="outline"
          size="sm"
          aria-label="Next selected node relationship page"
          :disabled="disabled || page >= pageCount - 1"
          @click="changePage(1)"
        >
          Next
        </ui-button>
      </div>
    </section>
  </div>
</template>

<style scoped>
@layer deansu.components {
  .playground-dependency-graph {
    display: grid;
    min-width: 0;
    gap: var(--deansu-space-12);
  }

  .playground-dependency-graph__selection {
    display: grid;
    min-width: 0;
    gap: var(--deansu-space-8);
    padding: var(--deansu-space-12);
    border: var(--deansu-border-width-thin) solid var(--deansu-color-border-subtle);
    border-radius: var(--deansu-radius-md);
    overflow-wrap: anywhere;
  }

  .playground-dependency-graph__heading,
  .playground-dependency-graph__pagination {
    display: flex;
    align-items: center;
    justify-content: space-between;
    flex-wrap: wrap;
    gap: var(--deansu-space-8);
    min-width: 0;
  }

  .playground-dependency-graph__selection > :deep(.source-location) {
    justify-self: start;
  }

  .playground-dependency-graph__occurrence {
    display: flex;
    align-items: center;
    flex-wrap: wrap;
    gap: var(--deansu-space-8);
    min-width: 0;
  }

  .playground-dependency-graph__relationships {
    display: grid;
    min-width: 0;
    gap: 0;
    margin: 0;
    padding: 0;
    list-style: none;
  }

  .playground-dependency-graph__relationship {
    display: grid;
    min-width: 0;
    gap: var(--deansu-space-4);
    padding-block: var(--deansu-space-8);
    border-block-start: var(--deansu-border-width-thin) solid var(--deansu-color-border-subtle);
  }
}
</style>
