<script setup lang="ts">
import type { UiButtonProps } from './types.js'

withDefaults(defineProps<UiButtonProps>(), {
  variant: 'primary',
  size: 'md',
  type: 'button',
  disabled: false,
  iconOnly: false,
})

const emit = defineEmits<{
  click: [event: MouseEvent]
}>()
</script>

<template>
  <button
    class="ui-button"
    :class="[`ui-button--${variant}`, `ui-button--${size}`, { 'ui-button--icon-only': iconOnly }]"
    :type="type"
    :disabled="disabled"
    @click="emit('click', $event)"
  >
    <slot />
  </button>
</template>

<style scoped>
@layer deansu.components {
  .ui-button {
    --button-height: var(--deansu-control-height-md);
    --button-background: var(--deansu-color-primary);
    --button-background-hover: var(--deansu-color-primary-hover);
    --button-background-active: var(--deansu-color-primary-active);
    --button-color: var(--deansu-color-on-primary);
    --button-border: transparent;

    box-sizing: border-box;
    display: inline-flex;
    align-items: center;
    justify-content: center;
    gap: var(--deansu-space-8);
    min-height: var(--button-height);
    padding: var(--deansu-space-8) var(--deansu-space-16);
    border: var(--deansu-border-width-thin) solid var(--button-border);
    border-radius: var(--deansu-radius-md);
    background-color: var(--button-background);
    color: var(--button-color);
    font-family: var(--deansu-font-family-body);
    font-size: var(--deansu-font-size-label);
    font-weight: var(--deansu-font-weight-semibold);
    line-height: var(--deansu-line-height-compact);
    text-align: center;
    cursor: pointer;
    transition: background-color var(--deansu-duration-fast) var(--deansu-easing-standard);
  }

  .ui-button--secondary {
    --button-background: var(--deansu-color-secondary);
    --button-background-hover: var(--deansu-color-secondary-hover);
    --button-background-active: var(--deansu-color-secondary-active);
    --button-color: var(--deansu-color-on-secondary);
  }

  .ui-button--outline {
    --button-background: transparent;
    --button-background-hover: var(--deansu-color-surface-hover);
    --button-background-active: var(--deansu-color-surface-active);
    --button-color: var(--deansu-color-text);
    --button-border: var(--deansu-color-border-strong);
  }

  .ui-button--ghost {
    --button-background: transparent;
    --button-background-hover: var(--deansu-color-surface-hover);
    --button-background-active: var(--deansu-color-surface-active);
    --button-color: var(--deansu-color-text);
  }

  .ui-button--danger {
    --button-background: var(--deansu-color-error);
    --button-background-hover: var(--deansu-color-error-hover);
    --button-background-active: var(--deansu-color-error-active);
    --button-color: var(--deansu-color-on-error);
  }

  .ui-button--sm {
    --button-height: var(--deansu-control-height-sm);

    padding: var(--deansu-space-4) var(--deansu-space-12);
  }

  .ui-button--lg {
    --button-height: var(--deansu-control-height-lg);

    padding: var(--deansu-space-12) var(--deansu-space-24);
    font-size: var(--deansu-font-size-body);
  }

  .ui-button--icon-only {
    width: var(--button-height);
    padding: 0;
  }

  .ui-button:enabled:hover {
    background-color: var(--button-background-hover);
  }

  .ui-button:enabled:active {
    background-color: var(--button-background-active);
  }

  .ui-button:focus-visible {
    outline: var(--deansu-focus-outline-width) solid var(--deansu-color-focus);
    outline-offset: var(--deansu-focus-outline-offset);
  }

  .ui-button:disabled {
    border-color: transparent;
    background-color: var(--deansu-color-disabled-background);
    color: var(--deansu-color-disabled-text);
    cursor: not-allowed;
  }
}
</style>
