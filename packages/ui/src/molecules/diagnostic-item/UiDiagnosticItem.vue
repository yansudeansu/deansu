<script setup lang="ts">
import UiSeverityIndicator from '../../atoms/severity-indicator/UiSeverityIndicator.vue'
import UiText from '../../atoms/text/UiText.vue'
import type { UiDiagnosticItemProps } from './types.js'

defineProps<UiDiagnosticItemProps>()

defineSlots<{
  source?: () => unknown
  related?: () => unknown
}>()
</script>

<template>
  <div class="ui-diagnostic-item">
    <ui-severity-indicator :severity="severity" :label="severityLabel" />

    <ui-text variant="label">{{ title }}</ui-text>

    <ui-text v-if="description" variant="caption" tone="secondary">
      {{ description }}
    </ui-text>

    <div v-if="$slots.source || $slots.related" class="ui-diagnostic-item__locations">
      <slot name="source" />

      <div v-if="$slots.related" class="ui-diagnostic-item__related">
        <slot name="related" />
      </div>
    </div>
  </div>
</template>

<style scoped>
@layer deansu.components {
  .ui-diagnostic-item {
    display: grid;
    gap: var(--deansu-space-4);
    min-width: 0;
    padding: var(--deansu-space-12);
    overflow-wrap: anywhere;
  }

  .ui-diagnostic-item__locations {
    display: grid;
    gap: var(--deansu-space-4);
    justify-items: start;
    min-width: 0;
    padding: var(--deansu-space-8);
    border-radius: var(--deansu-radius-sm);
    background-color: var(--deansu-color-surface-recessed);
  }

  .ui-diagnostic-item__related {
    display: grid;
    gap: var(--deansu-space-4);
    justify-items: start;
    min-width: 0;
  }
}
</style>
