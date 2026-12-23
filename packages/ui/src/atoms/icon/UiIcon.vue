<script setup lang="ts">
import { iconPaths } from './paths.js'
import type { UiIconProps } from './types.js'

withDefaults(defineProps<UiIconProps>(), {
  size: 'md',
})
</script>

<template>
  <svg
    class="ui-icon"
    :class="`ui-icon--${size}`"
    xmlns="http://www.w3.org/2000/svg"
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    stroke-width="1.75"
    stroke-linecap="round"
    stroke-linejoin="round"
    aria-hidden="true"
    focusable="false"
  >
    <path v-for="path in iconPaths[name]" :key="path" :d="path" />
  </svg>
</template>

<style scoped>
@layer deansu.components {
  .ui-icon {
    display: inline-block;
    flex-shrink: 0;
    width: var(--deansu-icon-size-md);
    height: var(--deansu-icon-size-md);
    vertical-align: middle;
  }

  .ui-icon--sm {
    width: var(--deansu-icon-size-sm);
    height: var(--deansu-icon-size-sm);
  }

  .ui-icon--lg {
    width: var(--deansu-icon-size-lg);
    height: var(--deansu-icon-size-lg);
  }
}
</style>
