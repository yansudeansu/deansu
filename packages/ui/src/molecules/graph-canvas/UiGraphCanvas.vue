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
import { placeGraphLabels } from '../../graph/label-placement.js'
import type { GraphLabelCandidate } from '../../graph/label-placement.js'
import type { GraphLayoutNode } from '../../graph/layout.js'
import { findGraphNavigationTarget } from '../../graph/navigation.js'
import type { GraphNavigationKey } from '../../graph/navigation.js'
import { createGraphEdgeRoute } from '../../graph/routing.js'
import type { UiGraphPoint, UiGraphSize } from '../../graph/types.js'
import {
  expandGraphBounds,
  getGraphVisibleBounds,
  intersectsGraphBounds,
} from '../../graph/visibility.js'
import UiGraphEdgeLabel from '../graph-edge-label/UiGraphEdgeLabel.vue'
import UiGraphNode from '../graph-node/UiGraphNode.vue'
import type { UiGraphCanvasProps } from './types.js'

const props = withDefaults(defineProps<UiGraphCanvasProps>(), {
  disabled: false,
})

const emit = defineEmits<{
  'update:modelValue': [value: string | null]
  pan: [delta: UiGraphPoint]
  zoom: [factor: number, anchor: UiGraphPoint]
  resize: [size: UiGraphSize]
}>()

const arrowId = `${useId()}-arrow`
const canvas = useTemplateRef<HTMLDivElement>('canvas')

const dragThreshold = 4
const keyboardPanDistance = 40
const focusPadding = 12
const nodeCullingThreshold = 200
const edgeCullingThreshold = 400
const viewportOverscan = 128
const nodeDecorationPadding = 8
const edgeDecorationPadding = 24

const canvasSize = ref<UiGraphSize>({
  width: 0,
  height: 0,
})

const focusedNodeId = ref<string | null>(null)
const pendingFocusNodeId = ref<string | null>(null)

const tabbableNodeId = computed(() => {
  const nodes = props.layout.nodes

  return (
    nodes.find((item) => item.node.id === focusedNodeId.value)?.node.id ??
    nodes.find((item) => item.node.id === props.modelValue)?.node.id ??
    nodes[0]?.node.id ??
    null
  )
})

let observer: ResizeObserver | undefined
let suppressBackgroundClick = false

let drag:
  | {
      readonly pointerId: number
      readonly start: UiGraphPoint
      last: UiGraphPoint
      moved: boolean
    }
  | undefined

function measureCanvas(): void {
  const element = canvas.value

  if (!element) {
    return
  }

  const { width, height } = element.getBoundingClientRect()

  canvasSize.value = { width, height }

  emit('resize', { width, height })
}

function handlePointerDown(event: PointerEvent): void {
  if (
    props.disabled ||
    drag ||
    !event.isPrimary ||
    event.button !== 0 ||
    event.target !== canvas.value
  ) {
    return
  }

  suppressBackgroundClick = false

  const point = {
    x: event.clientX,
    y: event.clientY,
  }

  drag = {
    pointerId: event.pointerId,
    start: point,
    last: point,
    moved: false,
  }

  canvas.value?.focus({ preventScroll: true })
  canvas.value?.setPointerCapture(event.pointerId)
}

function handlePointerMove(event: PointerEvent): void {
  if (props.disabled || !drag || drag.pointerId !== event.pointerId) {
    return
  }

  const point = {
    x: event.clientX,
    y: event.clientY,
  }

  if (!drag.moved) {
    const distance = Math.hypot(point.x - drag.start.x, point.y - drag.start.y)

    if (distance < dragThreshold) {
      return
    }

    drag.moved = true
  }

  const delta = {
    x: point.x - drag.last.x,
    y: point.y - drag.last.y,
  }

  drag.last = point

  emit('pan', delta)
}

function finishDrag(): void {
  if (!drag) {
    return
  }

  const { pointerId, moved } = drag

  drag = undefined
  suppressBackgroundClick = moved

  const element = canvas.value

  if (element?.hasPointerCapture(pointerId)) {
    element.releasePointerCapture(pointerId)
  }
}

function handlePointerEnd(event: PointerEvent): void {
  if (drag?.pointerId === event.pointerId) {
    finishDrag()
  }
}

function handleWheel(event: WheelEvent): void {
  const element = canvas.value

  if (props.disabled || !element || (!event.ctrlKey && !event.metaKey) || event.deltaY === 0) {
    return
  }

  event.preventDefault()

  const bounds = element.getBoundingClientRect()

  const multiplier = event.deltaMode === 1 ? 16 : event.deltaMode === 2 ? bounds.height : 1

  const delta = event.deltaY * multiplier
  const factor = Math.exp(Math.max(-1, Math.min(1, -delta * 0.002)))

  emit('zoom', factor, {
    x: event.clientX - bounds.left,
    y: event.clientY - bounds.top,
  })
}

function handleKeyDown(event: KeyboardEvent): void {
  if (
    props.disabled ||
    event.target !== canvas.value ||
    event.ctrlKey ||
    event.metaKey ||
    event.altKey
  ) {
    return
  }

  let delta: UiGraphPoint

  switch (event.key) {
    case 'ArrowLeft':
      delta = { x: keyboardPanDistance, y: 0 }
      break
    case 'ArrowRight':
      delta = { x: -keyboardPanDistance, y: 0 }
      break
    case 'ArrowUp':
      delta = { x: 0, y: keyboardPanDistance }
      break
    case 'ArrowDown':
      delta = { x: 0, y: -keyboardPanDistance }
      break
    default:
      return
  }

  event.preventDefault()
  emit('pan', delta)
}

watch(
  () => props.disabled,
  (disabled) => {
    if (disabled) {
      finishDrag()
    }
  },
)

onMounted(() => {
  const element = canvas.value

  if (!element) {
    return
  }

  element.addEventListener('wheel', handleWheel, {
    passive: false,
  })

  measureCanvas()

  if (typeof ResizeObserver !== 'undefined') {
    observer = new ResizeObserver(measureCanvas)
    observer.observe(element)
  }
})

onBeforeUnmount(() => {
  finishDrag()
  observer?.disconnect()
  canvas.value?.removeEventListener('wheel', handleWheel)
})

const routes = computed(() =>
  props.layout.edges.map((connection) => ({
    connection,
    route: createGraphEdgeRoute(connection),
  })),
)

const visibleBounds = computed(() =>
  getGraphVisibleBounds(props.viewport, canvasSize.value, viewportOverscan),
)

const visibleNodes = computed(() => {
  const bounds = visibleBounds.value
  const nodes = props.layout.nodes

  if (nodes.length <= nodeCullingThreshold) {
    return nodes
  }

  if (!bounds) {
    return []
  }

  return nodes.filter(
    (item) =>
      item.node.id === tabbableNodeId.value ||
      item.node.id === pendingFocusNodeId.value ||
      item.node.id === props.modelValue ||
      intersectsGraphBounds(bounds, expandGraphBounds(item, nodeDecorationPadding)),
  )
})

const visibleRoutes = computed(() => {
  const bounds = visibleBounds.value

  if (routes.value.length <= edgeCullingThreshold) {
    return routes.value
  }

  if (!bounds) {
    return []
  }

  return routes.value.filter(({ connection, route }) => {
    const padding = Math.max(edgeDecorationPadding, connection.edge.label.length * 12)

    return intersectsGraphBounds(bounds, expandGraphBounds(route.bounds, padding))
  })
})

const labelSizes = ref(new Map<string, UiGraphSize>())

function measureLabel(id: string, size: UiGraphSize): void {
  const previous = labelSizes.value.get(id)

  if (previous?.width === size.width && previous.height === size.height) {
    return
  }

  labelSizes.value.set(id, size)
}

watch(
  () => props.layout,
  (layout) => {
    const ids = new Set(layout.edges.map(({ edge }) => edge.id))

    for (const id of labelSizes.value.keys()) {
      if (!ids.has(id)) {
        labelSizes.value.delete(id)
      }
    }
  },
)

const labelPositions = computed(() => {
  const candidates: GraphLabelCandidate[] = []

  for (const { connection, route } of visibleRoutes.value) {
    const size = labelSizes.value.get(connection.edge.id)

    if (size) {
      candidates.push({
        id: connection.edge.id,
        anchor: route.label,
        size,
      })
    }
  }

  return new Map(
    placeGraphLabels(candidates, visibleNodes.value).map(({ id, position }) => [id, position]),
  )
})

const emphasis = computed(() => {
  const selectedId = props.modelValue

  if (selectedId === null || !props.layout.nodes.some((item) => item.node.id === selectedId)) {
    return null
  }

  const nodeIds = new Set<string>([selectedId])
  const edgeIds = new Set<string>()

  for (const { edge } of props.layout.edges) {
    if (edge.source === selectedId || edge.target === selectedId) {
      nodeIds.add(edge.source)
      nodeIds.add(edge.target)
      edgeIds.add(edge.id)
    }
  }

  return { nodeIds, edgeIds }
})

const transform = computed(
  () => `translate(${props.viewport.x}px, ${props.viewport.y}px) scale(${props.viewport.scale})`,
)

function revealNode(item: GraphLayoutNode): void {
  const element = canvas.value

  if (!element) {
    return
  }

  const { width, height } = element.getBoundingClientRect()

  if (width <= 0 || height <= 0) {
    return
  }

  const { x, y, scale } = props.viewport

  const left = x + item.x * scale
  const top = y + item.y * scale
  const nodeWidth = item.width * scale
  const nodeHeight = item.height * scale
  const right = left + nodeWidth
  const bottom = top + nodeHeight

  let deltaX = 0
  let deltaY = 0

  if (nodeWidth > width - focusPadding * 2) {
    deltaX = width / 2 - left - nodeWidth / 2
  } else if (left < focusPadding) {
    deltaX = focusPadding - left
  } else if (right > width - focusPadding) {
    deltaX = width - focusPadding - right
  }

  if (nodeHeight > height - focusPadding * 2) {
    deltaY = height / 2 - top - nodeHeight / 2
  } else if (top < focusPadding) {
    deltaY = focusPadding - top
  } else if (bottom > height - focusPadding) {
    deltaY = height - focusPadding - bottom
  }

  if (deltaX !== 0 || deltaY !== 0) {
    emit('pan', { x: deltaX, y: deltaY })
  }
}

function handleNodeFocus(item: GraphLayoutNode): void {
  if (props.disabled) {
    return
  }

  focusedNodeId.value = item.node.id
  revealNode(item)
}

function findNodeElement(id: string): HTMLButtonElement | undefined {
  return Array.from(canvas.value?.querySelectorAll<HTMLButtonElement>('[data-node-id]') ?? []).find(
    (node) => node.dataset.nodeId === id,
  )
}

function focusNode(id: string): void {
  const element = findNodeElement(id)

  if (element) {
    element.focus({ preventScroll: true })
    return
  }

  const previousFocus = document.activeElement

  pendingFocusNodeId.value = id

  void nextTick(() => {
    if (pendingFocusNodeId.value !== id) {
      return
    }

    if (!props.disabled && document.activeElement === previousFocus) {
      findNodeElement(id)?.focus({ preventScroll: true })
    }

    pendingFocusNodeId.value = null
  })
}

watch(
  () => props.layout.nodes,
  async (nodes) => {
    const previousFocus = document.activeElement
    const element = canvas.value

    const removedFocusedNode =
      previousFocus instanceof HTMLButtonElement &&
      element?.contains(previousFocus) &&
      previousFocus.dataset.nodeId !== undefined &&
      !nodes.some((item) => item.node.id === previousFocus.dataset.nodeId)

    if (
      focusedNodeId.value !== null &&
      !nodes.some((item) => item.node.id === focusedNodeId.value)
    ) {
      focusedNodeId.value = null
    }

    if (!removedFocusedNode || props.disabled) {
      return
    }

    await nextTick()

    if (
      props.disabled ||
      !element?.isConnected ||
      canvas.value !== element ||
      previousFocus.isConnected ||
      document.activeElement !== document.body
    ) {
      return
    }

    const id = tabbableNodeId.value

    if (id !== null) {
      focusNode(id)
    } else {
      element.focus({ preventScroll: true })
    }
  },
)

function handleNodeKeyDown(event: KeyboardEvent, id: string): void {
  if (
    props.disabled ||
    event.isComposing ||
    event.altKey ||
    event.ctrlKey ||
    event.metaKey ||
    event.shiftKey
  ) {
    return
  }

  switch (event.key) {
    case 'Enter':
    case ' ':
      event.preventDefault()
      event.stopPropagation()

      if (!event.repeat) {
        selectNode(id)
      }

      return
    case 'Escape':
      event.preventDefault()
      event.stopPropagation()
      canvas.value?.focus({ preventScroll: true })
      return
    case 'ArrowLeft':
    case 'ArrowRight':
    case 'ArrowUp':
    case 'ArrowDown':
    case 'Home':
    case 'End': {
      event.preventDefault()
      event.stopPropagation()

      const target = findGraphNavigationTarget(
        props.layout.nodes,
        id,
        event.key satisfies GraphNavigationKey,
      )

      if (target && target.node.id !== id) {
        focusNode(target.node.id)
      }

      return
    }
    default:
      return
  }
}

function selectNode(id: string): void {
  if (!props.disabled) {
    focusedNodeId.value = id
    emit('update:modelValue', id)
  }
}

function clearSelection(): void {
  if (suppressBackgroundClick) {
    suppressBackgroundClick = false
    return
  }

  if (!props.disabled) {
    emit('update:modelValue', null)
  }
}
</script>

<template>
  <div
    ref="canvas"
    class="ui-graph-canvas"
    role="group"
    :tabindex="disabled ? -1 : 0"
    :aria-label="label"
    :aria-disabled="disabled"
    @click.self="clearSelection"
    @pointerdown="handlePointerDown"
    @pointermove="handlePointerMove"
    @pointerup="handlePointerEnd"
    @pointercancel="handlePointerEnd"
    @lostpointercapture="handlePointerEnd"
    @keydown="handleKeyDown"
  >
    <div class="ui-graph-canvas__content">
      <svg
        class="ui-graph-canvas__geometry"
        :width="layout.width"
        :height="layout.height"
        aria-hidden="true"
        focusable="false"
      >
        <defs>
          <marker
            :id="arrowId"
            viewBox="0 0 10 10"
            refX="10"
            refY="5"
            markerWidth="6"
            markerHeight="6"
            orient="auto"
          >
            <path d="M1 1 9 5 1 9" fill="none" stroke="context-stroke" />
          </marker>
        </defs>

        <g
          v-for="{ connection, route } in visibleRoutes"
          :key="connection.edge.id"
          :data-edge-id="connection.edge.id"
          class="ui-graph-canvas__edge"
          :class="[
            `ui-graph-canvas--${connection.edge.tone ?? 'neutral'}`,
            {
              'ui-graph-canvas__edge--emphasized': emphasis?.edgeIds.has(connection.edge.id),
              'ui-graph-canvas__edge--muted':
                emphasis !== null && !emphasis.edgeIds.has(connection.edge.id),
            },
          ]"
        >
          <path
            class="ui-graph-canvas__edge-path"
            :class="{
              'ui-graph-canvas__edge-path--dashed': connection.edge.dashed,
            }"
            :d="route.path"
            :marker-end="connection.edge.directed === false ? undefined : 'url(#' + arrowId + ')'"
          />
        </g>
      </svg>

      <ui-graph-edge-label
        v-for="{ connection, route } in visibleRoutes"
        :key="`label-${connection.edge.id}`"
        :edge="connection.edge"
        :position="labelPositions.get(connection.edge.id) ?? route.label"
        :visible="labelPositions.has(connection.edge.id)"
        :muted="emphasis !== null && !emphasis.edgeIds.has(connection.edge.id)"
        @resize="measureLabel(connection.edge.id, $event)"
      />

      <ui-graph-node
        v-for="item in visibleNodes"
        :key="item.node.id"
        :item="item"
        :selected="modelValue === item.node.id"
        :muted="emphasis !== null && !emphasis.nodeIds.has(item.node.id)"
        :tabbable="tabbableNodeId === item.node.id"
        :disabled="disabled"
        @click.stop="selectNode(item.node.id)"
        @focus="handleNodeFocus(item)"
        @keydown="handleNodeKeyDown($event, item.node.id)"
      />
    </div>
  </div>
</template>

<style scoped>
@layer deansu.components {
  .ui-graph-canvas {
    position: relative;
    display: block;
    width: 100%;
    height: 100%;
    min-height: var(--deansu-size-96);
    overflow: hidden;
    contain: paint;
    background-color: var(--deansu-color-surface-recessed);
    font-family: var(--deansu-font-family-body);
    user-select: none;
    touch-action: none;
    cursor: grab;
  }

  .ui-graph-canvas:active {
    cursor: grabbing;
  }

  .ui-graph-canvas:focus-visible {
    outline: var(--deansu-focus-outline-width) solid var(--deansu-color-focus);
    outline-offset: calc(-1 * var(--deansu-focus-outline-width));
  }

  .ui-graph-canvas[aria-disabled='true'] {
    cursor: default;
    touch-action: auto;
  }

  .ui-graph-canvas--neutral {
    --graph-tone: var(--deansu-color-border-strong);
  }

  .ui-graph-canvas--primary {
    --graph-tone: var(--deansu-color-primary);
  }

  .ui-graph-canvas--success {
    --graph-tone: var(--deansu-color-success);
  }

  .ui-graph-canvas--information {
    --graph-tone: var(--deansu-color-info);
  }

  .ui-graph-canvas--warning {
    --graph-tone: var(--deansu-color-warning);
  }

  .ui-graph-canvas--error {
    --graph-tone: var(--deansu-color-error);
  }

  .ui-graph-canvas__content {
    position: absolute;
    inset: 0;
    transform: v-bind(transform);
    transform-origin: 0 0;
    pointer-events: none;
  }

  .ui-graph-canvas__geometry {
    position: absolute;
    inset: 0;
    overflow: visible;
    pointer-events: none;
  }

  .ui-graph-canvas__edge {
    pointer-events: none;
  }

  .ui-graph-canvas__edge-path {
    fill: none;
    stroke: var(--graph-tone);
    stroke-width: var(--deansu-border-width-medium);
  }

  .ui-graph-canvas__edge-path--dashed {
    stroke-dasharray: 6 4;
  }

  .ui-graph-canvas__edge--emphasized .ui-graph-canvas__edge-path {
    stroke-width: var(--deansu-border-width-thick);
  }

  .ui-graph-canvas__edge--muted {
    --graph-tone: var(--deansu-color-border);
  }
}
</style>
