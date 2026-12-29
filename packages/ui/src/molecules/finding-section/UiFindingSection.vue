<script setup lang="ts">
import UiText from '../../atoms/text/UiText.vue'
import type { UiFindingSectionProps } from './types.js'

defineProps<UiFindingSectionProps>()

defineSlots<{
  default: () => unknown
}>()
</script>

<template>
  <div class="ui-finding-section">
    <div class="ui-finding-section__header">
      <ui-text as="span" variant="label">
        {{ label }}
      </ui-text>

      <ui-text v-if="count !== undefined" as="span" variant="caption" tone="secondary">
        {{ count }}
      </ui-text>
    </div>

    <div class="ui-finding-section__content">
      <slot />
    </div>
  </div>
</template>

<style scoped>
@layer deansu.components {
  .ui-finding-section {
    display: grid;
    grid-template-columns: minmax(0, 1fr);
    gap: var(--deansu-space-4);
    min-width: 0;
  }

  .ui-finding-section + .ui-finding-section {
    padding-block-start: var(--deansu-space-8);
    border-block-start: var(--deansu-border-width-thin) solid var(--deansu-color-border-subtle);
  }

  .ui-finding-section__header {
    display: flex;
    align-items: baseline;
    justify-content: space-between;
    gap: var(--deansu-space-8);
    font-weight: var(--deansu-font-weight-medium);
  }

  .ui-finding-section__content {
    display: grid;
    grid-template-columns: minmax(0, 1fr);
    gap: var(--deansu-space-4);
    min-width: 0;
    overflow-wrap: anywhere;
  }
}
</style>
