<script setup lang="ts">
import { describePlaygroundFallback } from '../playground/fallback-presentation.js'
import type { SourceLocation } from '@deansu/contracts'
import { UiDependencyGraph, UiSourceLocation, UiText, type UiDiagnosticSource } from '@deansu/ui'
import { computed, ref, watch } from 'vue'
import type { PlaygroundAnalysisResult } from '../playground/analysis.js'
import { buildPlaygroundDependencyGraph } from '../playground/dependency-graph.js'
import { presentPlaygroundDependencyGraph } from '../playground/dependency-graph-presentation.js'
import { presentSourceLocation } from '../playground/source-presentation.js'

const props = defineProps<{
  readonly result: PlaygroundAnalysisResult
  readonly disabled?: boolean
}>()

const emit = defineEmits<{
  navigate: [source: UiDiagnosticSource]
}>()

const expanded = defineModel<boolean>('expanded', { default: false })
const selection = ref<string | null>(null)

const graph = computed(() => buildPlaygroundDependencyGraph(props.result))
const presentation = computed(() => presentPlaygroundDependencyGraph(graph.value))

const nodes = computed(() => new Map(graph.value.nodes.map((node) => [node.id, node])))

const edges = computed(() => new Map(graph.value.edges.map((edge) => [edge.id, edge])))

watch(nodes, (value) => {
  if (selection.value !== null && !value.has(selection.value)) {
    selection.value = null
  }
})

function sourceLabel(location: SourceLocation | undefined): string {
  return location ? presentSourceLocation(location).label : ''
}

function navigate(location: SourceLocation | undefined): void {
  if (location && !props.disabled) {
    emit('navigate', presentSourceLocation(location))
  }
}

function fallbackLabel(id: string): string | undefined {
  const node = nodes.value.get(id)

  if (node?.kind !== 'custom-property-reference') {
    return undefined
  }

  return describePlaygroundFallback(node.fallback)
}
</script>

<template>
  <ui-dependency-graph
    v-model="selection"
    v-model:expanded="expanded"
    :nodes="presentation.nodes"
    :edges="presentation.edges"
    :disabled="disabled ?? false"
    label="Project dependency graph"
    expandable
    empty-message="No project dependencies discovered."
  >
    <template #node-details="{ node }">
      <ui-source-location
        v-if="nodes.get(node.id)?.location"
        :label="sourceLabel(nodes.get(node.id)?.location)"
        :disabled="disabled ?? false"
        @navigate="navigate(nodes.get(node.id)?.location)"
      />

      <ui-text v-if="fallbackLabel(node.id)" variant="caption" tone="secondary">
        {{ fallbackLabel(node.id) }}
      </ui-text>
    </template>

    <template #relationship-details="{ relationship }">
      <ui-source-location
        v-if="edges.get(relationship.edge.id)?.location"
        :label="sourceLabel(edges.get(relationship.edge.id)?.location)"
        :disabled="disabled ?? false"
        @navigate="navigate(edges.get(relationship.edge.id)?.location)"
      />

      <ui-source-location
        v-else-if="nodes.get(relationship.node.id)?.location"
        :label="sourceLabel(nodes.get(relationship.node.id)?.location)"
        :disabled="disabled ?? false"
        @navigate="navigate(nodes.get(relationship.node.id)?.location)"
      />

      <ui-text v-if="edges.get(relationship.edge.id)?.overlappingProperties?.length" variant="code">
        {{ edges.get(relationship.edge.id)?.overlappingProperties?.join(', ') }}
      </ui-text>

      <ui-text v-if="edges.get(relationship.edge.id)?.evidence" variant="caption" tone="secondary">
        {{ edges.get(relationship.edge.id)?.evidence?.reason }}
      </ui-text>
    </template>
  </ui-dependency-graph>
</template>
