<script setup lang="ts">
import UiIcon from '../../atoms/icon/UiIcon.vue'
import type { UiSourceLocationProps } from './types.js'

withDefaults(defineProps<UiSourceLocationProps>(), {
  disabled: false,
  readOnly: false,
})

defineSlots<{
  context?: () => unknown
}>()

const emit = defineEmits<{
  navigate: []
}>()
</script>

<template>
  <component
    :is="readOnly ? 'span' : 'button'"
    class="ui-source-location"
    :class="{ 'ui-source-location--read-only': readOnly }"
    :type="readOnly ? undefined : 'button'"
    :disabled="readOnly ? undefined : disabled"
    @click="!readOnly && !disabled && emit('navigate')"
  >
    <ui-icon name="file" size="sm" />

    <span class="ui-source-location__content">
      <span class="ui-source-location__label">{{ label }}</span>

      <span v-if="$slots.context" class="ui-source-location__context">
        <slot name="context" />
      </span>
    </span>

    <ui-icon
      v-if="!readOnly"
      class="ui-source-location__indicator"
      name="chevron-right"
      size="sm"
    />
  </component>
</template>

<style scoped>
@layer deansu.components {
  .ui-source-location {
    box-sizing: border-box;
    display: inline-flex;
    align-items: center;
    gap: var(--deansu-space-6);
    min-width: 0;
    width: 100%;
    max-width: 100%;
    min-height: var(--deansu-control-height-sm);
    padding: var(--deansu-space-4) var(--deansu-space-8);
    border: 0;
    border-radius: var(--deansu-radius-sm);
    background: transparent;
    color: var(--deansu-color-primary-text);
    font-family: var(--deansu-font-family-code);
    font-size: var(--deansu-font-size-caption);
    line-height: var(--deansu-line-height-compact);
    text-align: start;
    cursor: pointer;
  }

  .ui-source-location__content {
    display: grid;
    grid-template-columns: minmax(0, 1fr);
    flex: 1;
    gap: var(--deansu-space-2);
    min-width: 0;
  }

  .ui-source-location__context {
    color: var(--deansu-color-text-secondary);
    font-family: var(--deansu-font-family-body);
    font-size: var(--deansu-font-size-caption);
    overflow-wrap: anywhere;
  }

  .ui-source-location__label {
    min-width: 0;
    overflow-wrap: anywhere;
  }

  .ui-source-location__indicator {
    flex-shrink: 0;
    color: var(--deansu-color-text-muted);
  }

  .ui-source-location:enabled:hover {
    background-color: var(--deansu-color-surface-hover);
  }

  .ui-source-location:focus-visible {
    outline: var(--deansu-focus-outline-width) solid var(--deansu-color-focus);
    outline-offset: var(--deansu-focus-outline-offset);
  }

  .ui-source-location:disabled {
    color: var(--deansu-color-disabled-text);
    cursor: not-allowed;
  }

  .ui-source-location--read-only {
    width: auto;
    min-height: 0;
    padding: 0;
    color: var(--deansu-color-text-secondary);
    cursor: default;
  }
}
</style>
