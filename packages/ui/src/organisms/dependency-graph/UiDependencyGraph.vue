<script setup lang="ts">
import { computed, nextTick, ref, shallowRef, useTemplateRef, watch } from 'vue'
import UiText from '../../atoms/text/UiText.vue'
import UiGraphCanvas from '../../molecules/graph-canvas/UiGraphCanvas.vue'
import UiGraphControls from '../../molecules/graph-controls/UiGraphControls.vue'
import UiGraphList from '../../molecules/graph-list/UiGraphList.vue'
import UiGraphRelationships from '../../molecules/graph-relationships/UiGraphRelationships.vue'
import UiSegmentedControl from '../../molecules/segmented-control/UiSegmentedControl.vue'
import type { UiSegmentedControlOption } from '../../molecules/segmented-control/types.js'
import { createGraphLayout, defaultGraphLayoutOptions } from '../../graph/layout.js'
import type { UiGraphPoint, UiGraphSize, UiGraphViewport } from '../../graph/types.js'
import {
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
  expandable: false,
  expanded: false,
  emptyMessage: 'No graph nodes available.',
})

const emit = defineEmits<{
  'update:modelValue': [value: string | null]
  'update:expanded': [value: boolean]
}>()

const presentationOptions: readonly UiSegmentedControlOption<GraphPresentation>[] = [
  { value: 'graph', label: 'Graph' },
  { value: 'list', label: 'List' },
]

const root = useTemplateRef<HTMLDivElement>('root')
const presentation = ref<GraphPresentation>('graph')
const viewport = shallowRef<UiGraphViewport>(defaultGraphViewport)
const canvasSize = shallowRef<UiGraphSize>({ width: 0, height: 0 })

const zoomLimits = defaultGraphZoomLimits
const zoomFactor = 1.25

let initialized = false
let automaticFit = true

const direction = computed(() =>
  canvasSize.value.width > 0 && canvasSize.value.width < 600 ? 'vertical' : 'horizontal',
)

const layout = computed(() =>
  createGraphLayout(props.nodes, props.edges, {
    ...defaultGraphLayoutOptions,
    direction: direction.value,
    ...(direction.value === 'vertical' ? { columnGap: 24, rowGap: 72 } : {}),
  }),
)

const hasNodes = computed(() => layout.value.nodes.length > 0)

const hasCanvasSize = computed(() => canvasSize.value.width > 0 && canvasSize.value.height > 0)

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
      height: layout.value.height + (direction.value === 'vertical' ? 32 : 0),
    },
    canvasSize.value,
  )

  initialized = true
}

watch(
  () => props.expanded,
  () => {
    automaticFit = true
  },
)

function resizeCanvas(size: UiGraphSize): void {
  if (size.width <= 0 || size.height <= 0) {
    return
  }

  const previousDirection = direction.value
  const previousCenter = canvasCenter.value

  canvasSize.value = size

  if (!initialized || automaticFit || previousDirection !== direction.value) {
    fitViewport()
  } else {
    viewport.value = panGraphViewport(viewport.value, {
      x: canvasCenter.value.x - previousCenter.x,
      y: canvasCenter.value.y - previousCenter.y,
    })
  }
}

function pan(delta: UiGraphPoint): void {
  if (!props.disabled) {
    automaticFit = false
    viewport.value = panGraphViewport(viewport.value, delta)
  }
}

function zoom(factor: number, anchor: UiGraphPoint): void {
  if (!props.disabled) {
    automaticFit = false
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

    if (value === 'list' && props.expanded) {
      emit('update:expanded', false)
    }
  }
}

watch(layout, () => {
  if (presentation.value === 'graph' && automaticFit) {
    fitViewport()
  }
})

watch(hasNodes, async (available) => {
  if (!available) {
    const previousFocus = document.activeElement
    const element = root.value

    const restoreFocus =
      !props.disabled && previousFocus instanceof HTMLElement && element?.contains(previousFocus)

    initialized = false
    automaticFit = true
    viewport.value = defaultGraphViewport
    canvasSize.value = { width: 0, height: 0 }

    if (!restoreFocus) {
      return
    }

    await nextTick()

    if (
      props.disabled ||
      hasNodes.value ||
      !element?.isConnected ||
      root.value !== element ||
      previousFocus.isConnected ||
      document.activeElement !== document.body
    ) {
      return
    }

    element.focus({ preventScroll: true })
  }
})
</script>

<template>
  <div
    ref="root"
    class="ui-dependency-graph"
    role="group"
    :aria-label="label"
    :aria-disabled="disabled"
    tabindex="-1"
  >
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
          :expandable="expandable"
          :expanded="expanded"
          :scale="viewport.scale"
          :min-scale="zoomLimits.min"
          :max-scale="zoomLimits.max"
          :disabled="disabled || !hasCanvasSize"
          @zoom-in="zoomIn"
          @zoom-out="zoomOut"
          @update:expanded="emit('update:expanded', $event)"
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

        <ui-graph-relationships
          :nodes="nodes"
          :edges="edges"
          :model-value="modelValue"
          :disabled="disabled"
          @update:model-value="selectNode"
        >
          <template #node-details="scope">
            <slot name="node-details" v-bind="scope" />
          </template>

          <template #relationship-details="scope">
            <slot name="relationship-details" v-bind="scope" />
          </template>
        </ui-graph-relationships>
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
      >
        <template #node-details="scope">
          <slot name="node-details" v-bind="scope" />
        </template>

        <template #relationship-details="scope">
          <slot name="relationship-details" v-bind="scope" />
        </template>
      </ui-graph-list>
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

  .ui-dependency-graph:focus-visible {
    outline: var(--deansu-focus-outline-width) solid var(--deansu-color-focus);
    outline-offset: var(--deansu-focus-outline-offset);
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
