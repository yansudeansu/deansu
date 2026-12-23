<script setup lang="ts">
import type { UiHeadingProps } from './types.js'

withDefaults(defineProps<UiHeadingProps>(), {
  variant: 'default',
})
</script>

<template>
  <component
    :is="`h${level}`"
    class="ui-heading"
    :class="[`ui-heading--${level}`, { 'ui-heading--display': variant === 'display' }]"
  >
    <slot />
  </component>
</template>

<style scoped>
@layer deansu.components {
  .ui-heading {
    margin-block: 0 var(--deansu-space-16);
    font-family: var(--deansu-font-family-heading);
    font-weight: var(--deansu-font-weight-semibold);
    line-height: var(--deansu-line-height-compact);
  }

  .ui-heading--1 {
    font-size: var(--deansu-font-size-h1);
    font-weight: var(--deansu-font-weight-bold);
    line-height: var(--deansu-line-height-tight);
    letter-spacing: var(--deansu-letter-spacing-tight);
  }

  .ui-heading--2 {
    font-size: var(--deansu-font-size-h2);
    letter-spacing: var(--deansu-letter-spacing-snug);
  }

  .ui-heading--3 {
    font-size: var(--deansu-font-size-h3);
  }

  .ui-heading--4 {
    font-size: var(--deansu-font-size-h4);
  }

  .ui-heading--5 {
    font-size: var(--deansu-font-size-h5);
  }

  .ui-heading--6 {
    font-size: var(--deansu-font-size-h6);
  }

  .ui-heading--display {
    font-size: clamp(var(--deansu-font-size-h1), 5vw, var(--deansu-font-size-display));
  }
}
</style>
