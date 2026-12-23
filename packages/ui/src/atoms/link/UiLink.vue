<script setup lang="ts">
import type { UiLinkProps } from './types.js'

withDefaults(defineProps<UiLinkProps>(), {
  variant: 'text',
})
</script>

<template>
  <a class="ui-link" :class="`ui-link--${variant}`" :href="href">
    <slot />
  </a>
</template>

<style scoped>
@layer deansu.components {
  .ui-link {
    color: var(--deansu-color-link);
    text-decoration: underline;
  }

  .ui-link:hover {
    color: var(--deansu-color-link-hover);
  }

  .ui-link:focus-visible {
    outline: var(--deansu-focus-outline-width) solid var(--deansu-color-focus);
    outline-offset: var(--deansu-focus-outline-offset);
  }

  .ui-link--primary {
    box-sizing: border-box;
    display: inline-flex;
    align-items: center;
    justify-content: center;
    gap: var(--deansu-space-8);
    min-height: var(--deansu-control-height-lg);
    padding: var(--deansu-space-12) var(--deansu-space-24);
    border-radius: var(--deansu-radius-md);
    background-color: var(--deansu-color-primary);
    color: var(--deansu-color-on-primary);
    font-family: var(--deansu-font-family-body);
    font-size: var(--deansu-font-size-label);
    font-weight: var(--deansu-font-weight-semibold);
    line-height: var(--deansu-line-height-compact);
    text-align: center;
    text-decoration: none;
    transition: background-color var(--deansu-duration-fast) var(--deansu-easing-standard);
  }

  .ui-link--primary:hover {
    background-color: var(--deansu-color-primary-hover);
    color: var(--deansu-color-on-primary);
  }

  .ui-link--primary:active {
    background-color: var(--deansu-color-primary-active);
  }
}
</style>
