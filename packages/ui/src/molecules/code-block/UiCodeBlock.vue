<script setup lang="ts">
import { computed } from 'vue'
import UiText from '../../atoms/text/UiText.vue'
import type { UiCodeBlockProps, UiCodeToken } from './types.js'

const props = withDefaults(defineProps<UiCodeBlockProps>(), {
  embedded: false,
})

const tokens = computed<readonly UiCodeToken[]>(() =>
  typeof props.source === 'string' ? [{ text: props.source }] : props.source,
)

defineSlots<{
  footer?: () => unknown
}>()
</script>

<template>
  <figure class="ui-code-block" :class="{ 'ui-code-block--embedded': embedded }">
    <figcaption v-if="filename" class="ui-code-block__header">
      <ui-text as="span" variant="code" tone="muted">{{ filename }}</ui-text>
    </figcaption>

    <pre
      class="ui-code-block__source"
    ><code><span v-for="(token, index) in tokens" :key="index" :class="`ui-code-block__token--${token.kind ?? 'plain'}`" v-text="token.text"></span></code></pre>

    <div v-if="$slots.footer" class="ui-code-block__footer">
      <slot name="footer" />
    </div>
  </figure>
</template>

<style scoped>
@layer deansu.components {
  .ui-code-block {
    min-width: 0;
    margin: 0;
    overflow: hidden;
    border: var(--deansu-border-width-thin) solid var(--deansu-color-border-subtle);
    border-radius: var(--deansu-radius-lg);
    background-color: var(--deansu-color-surface);
  }

  .ui-code-block__header {
    padding: var(--deansu-space-12) var(--deansu-space-20);
    border-bottom: var(--deansu-border-width-thin) solid var(--deansu-color-border-subtle);
  }

  .ui-code-block__source {
    margin: 0;
    padding: var(--deansu-space-24);
    overflow-x: auto;
    background-color: var(--deansu-color-code-background);
    color: var(--deansu-color-syntax-plain);
    font-family: var(--deansu-font-family-code);
    font-size: var(--deansu-font-size-code);
    line-height: var(--deansu-line-height-relaxed);
  }

  .ui-code-block__source code {
    font-family: inherit;
  }

  .ui-code-block__token--comment {
    color: var(--deansu-color-syntax-comment);
  }

  .ui-code-block__token--punctuation {
    color: var(--deansu-color-syntax-punctuation);
  }

  .ui-code-block__token--operator {
    color: var(--deansu-color-syntax-operator);
  }

  .ui-code-block__token--keyword {
    color: var(--deansu-color-syntax-keyword);
  }

  .ui-code-block__token--selector {
    color: var(--deansu-color-syntax-selector);
  }

  .ui-code-block__token--property {
    color: var(--deansu-color-syntax-property);
  }

  .ui-code-block__token--function {
    color: var(--deansu-color-syntax-function);
  }

  .ui-code-block__token--variable {
    color: var(--deansu-color-syntax-variable);
  }

  .ui-code-block__token--string {
    color: var(--deansu-color-syntax-string);
  }

  .ui-code-block__token--number {
    color: var(--deansu-color-syntax-number);
  }

  .ui-code-block__footer {
    padding: var(--deansu-space-20);
    border-top: var(--deansu-border-width-thin) solid var(--deansu-color-border-subtle);
  }

  .ui-code-block--embedded {
    border: 0;
    border-radius: 0;
  }

  .ui-code-block--embedded .ui-code-block__header {
    padding-block: var(--deansu-space-8);
  }

  .ui-code-block--embedded .ui-code-block__source {
    padding: var(--deansu-space-12) var(--deansu-space-20);
  }
}
</style>
