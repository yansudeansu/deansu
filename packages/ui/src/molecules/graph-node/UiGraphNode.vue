<script setup lang="ts">
import { computed } from 'vue'
import UiButton from '../../atoms/button/UiButton.vue'
import UiText from '../../atoms/text/UiText.vue'
import type { UiGraphNodeProps } from './types.js'

const props = withDefaults(defineProps<UiGraphNodeProps>(), {
  disabled: false,
})

const left = computed(() => `${props.item.x}px`)
const top = computed(() => `${props.item.y}px`)
const width = computed(() => `${props.item.width}px`)
const height = computed(() => `${props.item.height}px`)

const accessibleLabel = computed(() => {
  const { label, description } = props.item.node

  return description ? `${label}, ${description}` : label
})
</script>

<template>
  <ui-button
    variant="outline"
    class="ui-graph-node"
    :class="[
      `ui-graph-node--${item.node.tone ?? 'neutral'}`,
      {
        'ui-graph-node--selected': selected,
        'ui-graph-node--muted': muted,
      },
    ]"
    :data-node-id="item.node.id"
    :tabindex="!disabled && tabbable ? 0 : -1"
    :aria-label="accessibleLabel"
    :aria-pressed="selected"
    :aria-disabled="disabled"
    :disabled="disabled"
    :title="accessibleLabel"
  >
    <ui-text as="span" variant="label" class="ui-graph-node__label">
      {{ item.node.label }}
    </ui-text>
    {{ ' ' }}
    <ui-text
      v-if="item.node.description"
      as="span"
      variant="caption"
      tone="secondary"
      class="ui-graph-node__description"
    >
      {{ item.node.description }}
    </ui-text>
  </ui-button>
</template>

<style scoped>
@layer deansu.components {
  .ui-graph-node.ui-button {
    --button-background: var(--graph-surface);
    --button-background-hover: var(--graph-surface);
    --button-background-active: var(--graph-surface);
    --button-border: var(--graph-tone);
    --button-color: var(--deansu-color-text);

    position: absolute;
    left: v-bind(left);
    top: v-bind(top);
    width: v-bind(width);
    height: v-bind(height);
    display: flex;
    flex-direction: column;
    align-items: stretch;
    justify-content: center;
    min-height: 0;
    gap: 0;
    padding: var(--deansu-space-4) var(--deansu-space-12);
    text-align: start;
    pointer-events: auto;
  }

  .ui-graph-node--neutral {
    --graph-tone: var(--deansu-color-border-strong);
    --graph-surface: var(--deansu-color-surface);
  }

  .ui-graph-node--primary {
    --graph-tone: var(--deansu-color-primary);
    --graph-surface: var(--deansu-color-primary-subtle);
  }

  .ui-graph-node--success {
    --graph-tone: var(--deansu-color-success);
    --graph-surface: var(--deansu-color-success-subtle);
  }

  .ui-graph-node--information {
    --graph-tone: var(--deansu-color-info);
    --graph-surface: var(--deansu-color-info-subtle);
  }

  .ui-graph-node--warning {
    --graph-tone: var(--deansu-color-warning);
    --graph-surface: var(--deansu-color-warning-subtle);
  }

  .ui-graph-node--error {
    --graph-tone: var(--deansu-color-error);
    --graph-surface: var(--deansu-color-error-subtle);
  }

  .ui-graph-node__label,
  .ui-graph-node__description {
    display: block;
    min-width: 0;
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }

  .ui-graph-node__label {
    font-weight: var(--deansu-font-weight-semibold);
  }

  .ui-graph-node--selected {
    box-shadow: 0 0 0 var(--deansu-border-width-medium) var(--deansu-color-primary);
  }

  .ui-graph-node--muted:not(:focus-visible):not(:hover) {
    --graph-tone: var(--deansu-color-border);
    --graph-surface: var(--deansu-color-surface);
  }

  .ui-graph-node[aria-disabled='true'] {
    cursor: default;
  }
}
</style>
