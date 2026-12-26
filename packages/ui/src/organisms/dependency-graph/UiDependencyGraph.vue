<script setup lang="ts">
import { computed, ref, shallowRef, watch } from 'vue'
import UiText from '../../atoms/text/UiText.vue'
import UiGraphCanvas from '../../molecules/graph-canvas/UiGraphCanvas.vue'
import UiGraphControls from '../../molecules/graph-controls/UiGraphControls.vue'
import UiGraphList from '../../molecules/graph-list/UiGraphList.vue'
import UiSegmentedControl from '../../molecules/segmented-control/UiSegmentedControl.vue'
import type { UiSegmentedControlOption } from '../../molecules/segmented-control/types.js'
import { createGraphLayout } from '../../graph/layout.js'
import type { UiGraphPoint, UiGraphSize, UiGraphViewport } from '../../graph/types.js'
import {
  centerGraphViewport,
  defaultGraphViewport,
  defaultGraphZoomLimits,
  fitGraphViewport,
  panGraphViewport,
  zoomGraphViewport,
} from '../../graph/viewport.js'
import type { UiDependencyGraphProps } from './types.js'

type GraphPresentation = 'graph' | 'list'

const props = withDefaults(defineProps<UiDependencyGraphProps>(), {
  disabled: false,
  emptyMessage: 'No graph nodes available.',
})

const emit = defineEmits<{
  'update:modelValue': [value: string | null]
}>()

const presentationOptions: readonly UiSegmentedControlOption<GraphPresentation>[] = [
  { value: 'graph', label: 'Graph' },
  { value: 'list', label: 'List' },
]

const presentation = ref<GraphPresentation>('graph')
const viewport = shallowRef<UiGraphViewport>(defaultGraphViewport)
const canvasSize = shallowRef<UiGraphSize>({ width: 0, height: 0 })

const zoomLimits = defaultGraphZoomLimits
const zoomFactor = 1.25

let initialized = false
let pendingCenter = false

const layout = computed(() => createGraphLayout(props.nodes, props.edges))

const hasNodes = computed(() => layout.value.nodes.length > 0)

const hasCanvasSize = computed(() => canvasSize.value.width > 0 && canvasSize.value.height > 0)

const selectedNode = computed(() =>
  layout.value.nodes.find((item) => item.node.id === props.modelValue),
)

const canvasCenter = computed<UiGraphPoint>(() => ({
  x: canvasSize.value.width / 2,
  y: canvasSize.value.height / 2,
}))

function selectNode(id: string | null): void {
  if (!props.disabled) {
    emit('update:modelValue', id)
  }
}

function fitViewport(): void {
  if (!hasNodes.value || !hasCanvasSize.value) {
    return
  }

  viewport.value = fitGraphViewport(
    {
      x: 0,
      y: 0,
      width: layout.value.width + 32,
      height: layout.value.height,
    },
    canvasSize.value,
  )

  initialized = true
}

function centerSelection(): void {
  const node = selectedNode.value

  if (!node) {
    pendingCenter = false
    return
  }

  if (presentation.value !== 'graph' || !hasCanvasSize.value) {
    pendingCenter = true
    return
  }

  viewport.value = centerGraphViewport(
    viewport.value,
    {
      x: node.x + node.width / 2,
      y: node.y + node.height / 2,
    },
    canvasSize.value,
  )

  pendingCenter = false
}

function resizeCanvas(size: UiGraphSize): void {
  if (size.width <= 0 || size.height <= 0) {
    return
  }

  canvasSize.value = size

  if (!initialized) {
    fitViewport()

    if (selectedNode.value) {
      centerSelection()
    }
  } else if (pendingCenter) {
    centerSelection()
  }
}

function pan(delta: UiGraphPoint): void {
  if (!props.disabled) {
    viewport.value = panGraphViewport(viewport.value, delta)
  }
}

function zoom(factor: number, anchor: UiGraphPoint): void {
  if (!props.disabled) {
    viewport.value = zoomGraphViewport(
      viewport.value,
      viewport.value.scale * factor,
      anchor,
      zoomLimits,
    )
  }
}

function zoomIn(): void {
  zoom(zoomFactor, canvasCenter.value)
}

function zoomOut(): void {
  zoom(1 / zoomFactor, canvasCenter.value)
}

function changePresentation(value: GraphPresentation): void {
  if (!props.disabled) {
    presentation.value = value
  }
}

watch(
  () => props.modelValue,
  () => {
    centerSelection()
  },
)

watch(hasNodes, (available) => {
  if (!available) {
    initialized = false
    pendingCenter = false
    viewport.value = defaultGraphViewport
    canvasSize.value = { width: 0, height: 0 }
  }
})
</script>

<template>
  <div class="ui-dependency-graph" role="group" :aria-label="label" :aria-disabled="disabled">
    <ui-text v-if="!hasNodes" tone="secondary">
      {{ emptyMessage }}
    </ui-text>

    <template v-else>
      <div class="ui-dependency-graph__toolbar">
        <ui-segmented-control
          :model-value="presentation"
          :options="presentationOptions"
          label="Graph presentation"
          :disabled="disabled"
          @update:model-value="changePresentation"
        />

        <ui-graph-controls
          v-if="presentation === 'graph'"
          :scale="viewport.scale"
          :min-scale="zoomLimits.min"
          :max-scale="zoomLimits.max"
          :disabled="disabled || !hasCanvasSize"
          @zoom-in="zoomIn"
          @zoom-out="zoomOut"
        />
      </div>

      <template v-if="presentation === 'graph'">
        <ui-graph-canvas
          class="ui-dependency-graph__canvas"
          :layout="layout"
          :viewport="viewport"
          :model-value="modelValue"
          :label="`${label} canvas`"
          :disabled="disabled"
          @update:model-value="selectNode"
          @pan="pan"
          @zoom="zoom"
          @resize="resizeCanvas"
        />
      </template>

      <ui-graph-list
        v-else
        :nodes="nodes"
        :edges="edges"
        :model-value="modelValue"
        :label="`${label} list`"
        :disabled="disabled"
        :empty-message="emptyMessage"
        @update:model-value="selectNode"
      />
    </template>
  </div>
</template>

<style scoped>
@layer deansu.components {
  .ui-dependency-graph {
    display: grid;
    align-content: start;
    gap: var(--deansu-space-12);
    min-width: 0;
  }

  .ui-dependency-graph__toolbar {
    display: flex;
    align-items: center;
    justify-content: space-between;
    flex-wrap: wrap;
    gap: var(--deansu-space-8);
    min-width: 0;
  }

  .ui-dependency-graph__canvas {
    box-sizing: border-box;
    display: block;
    width: 100%;
    height: clamp(16rem, 40dvh, 32rem);
    min-width: 0;
    border: var(--deansu-border-width-thin) solid var(--deansu-color-border);
    border-radius: var(--deansu-radius-md);
    background-color: var(--deansu-color-surface-recessed);
  }
}
</style>
