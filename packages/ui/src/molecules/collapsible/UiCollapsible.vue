<script setup lang="ts">
import { useModel } from 'vue'
import UiIcon from '../../atoms/icon/UiIcon.vue'
import UiText from '../../atoms/text/UiText.vue'
import type { UiCollapsibleProps } from './types.js'

const props = withDefaults(defineProps<UiCollapsibleProps>(), {
  summary: 'Details',
  open: false,
  variant: 'default',
  indicatorPosition: 'start',
})

defineEmits<{
  'update:open': [value: boolean]
}>()

const expanded = useModel(props, 'open')

function onToggle(event: Event): void {
  const target = event.currentTarget

  if (target instanceof HTMLDetailsElement && expanded.value !== target.open) {
    expanded.value = target.open
  }
}

defineSlots<{
  summary?: () => unknown
  meta?: () => unknown
  default?: () => unknown
}>()
</script>

<template>
  <details
    class="ui-collapsible"
    :class="[`ui-collapsible--${variant}`, `ui-collapsible--indicator-${indicatorPosition}`]"
    :name="name"
    :open="expanded"
    @toggle="onToggle"
  >
    <summary class="ui-collapsible__summary">
      <ui-icon
        :name="expanded ? 'chevron-down' : 'chevron-right'"
        size="sm"
        class="ui-collapsible__indicator"
      />

      <ui-text as="span" variant="label" class="ui-collapsible__label">
        <slot name="summary">{{ summary }}</slot>
      </ui-text>

      <ui-text
        v-if="$slots.meta"
        as="span"
        variant="caption"
        tone="secondary"
        class="ui-collapsible__meta"
      >
        <slot name="meta" />
      </ui-text>
    </summary>

    <div class="ui-collapsible__body">
      <slot />
    </div>
  </details>
</template>

<style scoped>
@layer deansu.components {
  .ui-collapsible {
    min-width: 0;
    color: var(--deansu-color-text);
    font-family: var(--deansu-font-family-body);
  }

  .ui-collapsible__summary {
    display: flex;
    align-items: center;
    gap: var(--deansu-space-8);
    padding: var(--deansu-space-12) var(--deansu-space-8);
    border-radius: var(--deansu-radius-sm);
    list-style: none;
    cursor: pointer;
  }

  .ui-collapsible__summary::-webkit-details-marker {
    display: none;
  }

  .ui-collapsible__summary:hover {
    background-color: var(--deansu-color-surface-hover);
  }

  .ui-collapsible__summary:focus-visible {
    outline: var(--deansu-focus-outline-width) solid var(--deansu-color-focus);
    outline-offset: calc(-1 * var(--deansu-focus-outline-width));
  }

  .ui-collapsible__label,
  .ui-collapsible__meta {
    min-width: 0;
    overflow-wrap: anywhere;
  }

  .ui-collapsible__label {
    flex: 1;
  }

  .ui-collapsible__meta {
    text-align: end;
  }

  .ui-collapsible__body {
    padding: var(--deansu-space-8) var(--deansu-space-8) var(--deansu-space-16);
  }

  .ui-collapsible--indicator-end .ui-collapsible__indicator {
    order: 1;
  }

  .ui-collapsible--compact .ui-collapsible__summary {
    box-sizing: border-box;
    min-height: var(--deansu-control-height-md);
    padding: var(--deansu-space-6) var(--deansu-space-12);
    border-radius: var(--deansu-radius-md);
  }

  .ui-collapsible--compact .ui-collapsible__label {
    font-weight: var(--deansu-font-weight-semibold);
  }

  .ui-collapsible--compact .ui-collapsible__body {
    padding-block: var(--deansu-space-4);
    padding-inline: var(--deansu-space-12) 0;
  }
}
</style>
