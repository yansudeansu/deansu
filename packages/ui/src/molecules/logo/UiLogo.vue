<script setup lang="ts">
import type { UiLogoProps } from './types.js'

defineProps<UiLogoProps>()

defineSlots<{
  icon?: () => unknown
}>()
</script>

<template>
  <span class="ui-logo">
    <span v-if="$slots.icon" class="ui-logo__icon" aria-hidden="true">
      <slot name="icon" />
    </span>

    <span>{{ name }}</span>
  </span>
</template>

<style scoped>
@layer deansu.components {
  .ui-logo {
    display: inline-flex;
    align-items: center;
    gap: var(--deansu-space-12);
    font-family: var(--deansu-font-family-heading);
    font-size: var(--deansu-font-size-24);
    font-weight: var(--deansu-font-weight-bold);
    line-height: var(--deansu-line-height-tight);
    letter-spacing: var(--deansu-letter-spacing-tight);
  }

  .ui-logo__icon {
    display: inline-flex;
    flex-shrink: 0;
    align-items: center;
  }
}
</style>
