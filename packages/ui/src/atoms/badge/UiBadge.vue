<script setup lang="ts">
import type { UiBadgeProps } from './types.js'

withDefaults(defineProps<UiBadgeProps>(), {
  variant: 'neutral',
  monospace: false,
})
</script>

<template>
  <span class="ui-badge" :class="[`ui-badge--${variant}`, { 'ui-badge--monospace': monospace }]">
    <slot />
  </span>
</template>

<style scoped>
@layer deansu.components {
  .ui-badge {
    display: inline-flex;
    align-items: center;
    max-width: 100%;
    padding: var(--deansu-space-4) var(--deansu-space-8);
    border-radius: var(--deansu-radius-sm);
    background-color: var(--deansu-color-surface);
    color: var(--deansu-color-text-secondary);
    font-family: var(--deansu-font-family-body);
    font-size: var(--deansu-font-size-label);
    line-height: var(--deansu-line-height-relaxed);
    overflow-wrap: anywhere;
  }

  .ui-badge--primary {
    background-color: var(--deansu-color-primary-subtle);
    color: var(--deansu-color-primary-text);
  }

  .ui-badge--secondary {
    background-color: var(--deansu-color-secondary-subtle);
    color: var(--deansu-color-secondary);
  }

  .ui-badge--success {
    background-color: var(--deansu-color-success-subtle);
    color: var(--deansu-color-success);
  }

  .ui-badge--info {
    background-color: var(--deansu-color-info-subtle);
    color: var(--deansu-color-info);
  }

  .ui-badge--warning {
    background-color: var(--deansu-color-warning-subtle);
    color: var(--deansu-color-warning);
  }

  .ui-badge--error {
    background-color: var(--deansu-color-error-subtle);
    color: var(--deansu-color-error);
  }

  .ui-badge--monospace {
    font-family: var(--deansu-font-family-code);
    font-size: var(--deansu-font-size-code);
  }
}
</style>
