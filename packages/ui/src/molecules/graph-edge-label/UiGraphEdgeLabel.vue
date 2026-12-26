<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, useTemplateRef } from 'vue'
import UiBadge from '../../atoms/badge/UiBadge.vue'
import { getBadgeVariant } from '../../graph/badge.js'
import type { UiGraphSize } from '../../graph/types.js'
import type { UiGraphEdgeLabelProps } from './types.js'

const props = withDefaults(defineProps<UiGraphEdgeLabelProps>(), {
  visible: true,
})

const emit = defineEmits<{
  resize: [size: UiGraphSize]
}>()

const element = useTemplateRef<HTMLDivElement>('element')
const left = computed(() => `${props.position.x}px`)
const top = computed(() => `${props.position.y}px`)
const variant = computed(() => (props.muted ? 'neutral' : getBadgeVariant(props.edge.tone)))

let observer: ResizeObserver | undefined

function measure(): void {
  const label = element.value

  if (!label) {
    return
  }

  emit('resize', {
    width: label.offsetWidth,
    height: label.offsetHeight,
  })
}

onMounted(() => {
  measure()

  if (element.value && typeof ResizeObserver !== 'undefined') {
    observer = new ResizeObserver(measure)
    observer.observe(element.value)
  }
})

onBeforeUnmount(() => {
  observer?.disconnect()
})
</script>

<template>
  <div
    ref="element"
    class="ui-graph-edge-label"
    :class="{ 'ui-graph-edge-label--hidden': !visible }"
    :data-edge-id="edge.id"
    aria-hidden="true"
  >
    <ui-badge :variant="variant">
      {{ edge.label }}
    </ui-badge>
  </div>
</template>

<style scoped>
@layer deansu.components {
  .ui-graph-edge-label {
    position: absolute;
    left: v-bind(left);
    top: v-bind(top);
    transform: translate(-50%, -100%);
    white-space: nowrap;
    pointer-events: none;
  }

  .ui-graph-edge-label--hidden {
    visibility: hidden;
  }
}
</style>
