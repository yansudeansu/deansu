<script setup lang="ts">
import { useModel } from 'vue'
import UiText from '../../atoms/text/UiText.vue'
import type { UiDetailsProps } from './types.js'

const props = withDefaults(defineProps<UiDetailsProps>(), {
  summary: 'Details',
  open: false,
})

defineEmits<{
  'update:open': [value: boolean]
}>()

const expanded = useModel(props, 'open')

function onToggle(event: Event) {
  const target = event.currentTarget

  if (target instanceof HTMLDetailsElement && expanded.value !== target.open) {
    expanded.value = target.open
  }
}

defineSlots<{
  summary?: () => unknown
  meta?: () => unknown
  default: () => unknown
}>()
</script>

<template>
  <details class="ui-details" :name="name" :open="expanded" @toggle="onToggle">
    <summary class="ui-details__summary">
      <ui-text as="span" variant="label" class="ui-details__label">
        <slot name="summary">{{ summary }}</slot>
      </ui-text>

      <ui-text
        v-if="$slots.meta"
        as="span"
        variant="caption"
        tone="secondary"
        class="ui-details__meta"
      >
        <slot name="meta" />
      </ui-text>
    </summary>

    <div class="ui-details__body">
      <slot />
    </div>
  </details>
</template>

<style scoped>
@layer deansu.components {
  .ui-details {
    min-width: 0;
    color: var(--deansu-color-text);
    font-family: var(--deansu-font-family-body);
  }

  .ui-details__summary {
    display: flex;
    align-items: center;
    gap: var(--deansu-space-8);
    padding: var(--deansu-space-12) var(--deansu-space-8);
    border-radius: var(--deansu-radius-sm);
    list-style: none;
    cursor: pointer;
  }

  .ui-details__summary::-webkit-details-marker {
    display: none;
  }

  .ui-details__summary::before {
    content: '';
    flex: none;
    width: var(--deansu-space-6);
    height: var(--deansu-space-6);
    border-right: var(--deansu-border-width-2) solid currentColor;
    border-bottom: var(--deansu-border-width-2) solid currentColor;
    transform: rotate(-45deg);
  }

  .ui-details[open] > .ui-details__summary::before {
    transform: rotate(45deg);
  }

  .ui-details__summary:hover {
    background-color: var(--deansu-color-surface-hover);
  }

  .ui-details__summary:focus-visible {
    outline: var(--deansu-focus-outline-width) solid var(--deansu-color-focus);
    outline-offset: calc(-1 * var(--deansu-focus-outline-width));
  }

  .ui-details__label,
  .ui-details__meta {
    min-width: 0;
    overflow-wrap: anywhere;
  }

  .ui-details__meta {
    margin-inline-start: auto;
    text-align: end;
  }

  .ui-details__body {
    padding: var(--deansu-space-8) var(--deansu-space-8) var(--deansu-space-16);
  }
}
</style>
