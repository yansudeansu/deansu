<script setup lang="ts">
import UiIconButton from '../../atoms/icon-button/UiIconButton.vue'
import UiText from '../../atoms/text/UiText.vue'
import type { UiGraphControlsProps } from './types.js'

withDefaults(defineProps<UiGraphControlsProps>(), {
  disabled: false,
  expandable: false,
  expanded: false,
})

const emit = defineEmits<{
  'zoom-in': []
  'zoom-out': []
  'update:expanded': [value: boolean]
}>()
</script>

<template>
  <div class="ui-graph-controls" role="group" aria-label="Graph controls">
    <ui-icon-button
      icon="minus"
      label="Zoom out"
      size="sm"
      :disabled="disabled || scale <= minScale"
      @click="emit('zoom-out')"
    />
    <ui-text
      as="span"
      variant="label"
      class="ui-graph-controls__scale"
      aria-live="polite"
      aria-atomic="true"
    >
      {{ Math.round(scale * 100) }}%
    </ui-text>
    <ui-icon-button
      icon="plus"
      label="Zoom in"
      size="sm"
      :disabled="disabled || scale >= maxScale"
      @click="emit('zoom-in')"
    />
    <ui-icon-button
      v-if="expandable"
      :icon="expanded ? 'minimize' : 'maximize'"
      :label="expanded ? 'Collapse graph' : 'Expand graph'"
      tooltip-placement="bottom"
      tooltip-alignment="end"
      :aria-expanded="expanded"
      size="sm"
      :disabled="disabled"
      @click="emit('update:expanded', !expanded)"
    />
  </div>
</template>

<style scoped>
@layer deansu.components {
  .ui-graph-controls {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: var(--deansu-space-4);
  }

  .ui-graph-controls__scale {
    min-inline-size: var(--deansu-size-48);
    text-align: center;
    font-variant-numeric: tabular-nums;
  }
}
</style>
