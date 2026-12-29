<script setup lang="ts">
import UiText from '../../atoms/text/UiText.vue'
import type { UiCascadeDeclarationProps } from './types.js'

withDefaults(defineProps<UiCascadeDeclarationProps>(), {
  important: false,
})

defineSlots<{
  source?: () => unknown
  context?: () => unknown
}>()
</script>

<template>
  <div class="ui-cascade-declaration" :class="'ui-cascade-declaration--' + kind">
    <div class="ui-cascade-declaration__header">
      <code class="ui-cascade-declaration__selector">
        {{ selector }}
      </code>

      <strong class="ui-cascade-declaration__reason">
        {{ reason }}
      </strong>
    </div>

    <code class="ui-cascade-declaration__code">
      <span class="ui-cascade-declaration__property">{{ property }}</span>: {{ value
      }}<span v-if="important" class="ui-cascade-declaration__important"> !important</span>;
    </code>

    <div class="ui-cascade-declaration__metadata">
      <ui-text v-if="specificity" as="span" variant="caption" tone="secondary">
        Specificity {{ specificity }}
      </ui-text>

      <slot name="context" />
    </div>

    <div v-if="$slots.source" class="ui-cascade-declaration__source">
      <slot name="source" />
    </div>
  </div>
</template>

<style scoped>
@layer deansu.components {
  .ui-cascade-declaration {
    display: grid;
    grid-template-columns: minmax(0, 1fr);
    gap: var(--deansu-space-4);
    min-width: 0;
    padding: var(--deansu-space-8) var(--deansu-space-12);
    border-inline-start: var(--deansu-border-width-2) solid var(--deansu-color-border-subtle);
    border-radius: var(--deansu-radius-sm);
    background-color: var(--deansu-color-code-background);
    overflow-wrap: anywhere;
  }

  .ui-cascade-declaration__header,
  .ui-cascade-declaration__metadata {
    display: flex;
    flex-wrap: wrap;
    align-items: baseline;
    gap: var(--deansu-space-4) var(--deansu-space-8);
    min-width: 0;
  }

  .ui-cascade-declaration__selector,
  .ui-cascade-declaration__code {
    font-family: var(--deansu-font-family-code);
    font-size: var(--deansu-font-size-code);
  }

  .ui-cascade-declaration__selector {
    color: var(--deansu-color-syntax-selector);
  }

  .ui-cascade-declaration__reason {
    margin-inline-start: auto;
    color: var(--deansu-color-text-secondary);
    font-size: var(--deansu-font-size-caption);
    font-weight: var(--deansu-font-weight-semibold);
  }

  .ui-cascade-declaration__code {
    color: var(--deansu-color-syntax-plain);
  }

  .ui-cascade-declaration__property {
    color: var(--deansu-color-syntax-property);
  }

  .ui-cascade-declaration__important {
    color: var(--deansu-color-syntax-keyword);
  }

  .ui-cascade-declaration__source {
    display: flex;
    flex-wrap: wrap;
    min-width: 0;
  }

  .ui-cascade-declaration--leading {
    border-inline-start-color: var(--deansu-color-primary);
  }

  .ui-cascade-declaration--leading .ui-cascade-declaration__reason {
    color: var(--deansu-color-primary-text);
  }

  .ui-cascade-declaration--lower .ui-cascade-declaration__code {
    text-decoration: line-through;
  }
}
</style>
