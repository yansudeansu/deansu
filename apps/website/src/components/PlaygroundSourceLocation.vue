<script setup lang="ts">
import type { SourceLocation } from '@deansu/contracts'
import { formatPlaygroundLocation } from '../playground/findings.js'

defineProps<{
  readonly location: SourceLocation
  readonly disabled: boolean
  readonly readOnly?: boolean
}>()

const emit = defineEmits<{
  navigate: [location: SourceLocation]
}>()
</script>

<template>
  <span v-if="readOnly" class="source-location source-location--read-only">
    {{ formatPlaygroundLocation(location) }}
  </span>

  <button
    v-else
    type="button"
    class="source-location"
    :disabled="disabled"
    :aria-label="'Go to ' + formatPlaygroundLocation(location)"
    @click="emit('navigate', location)"
  >
    {{ formatPlaygroundLocation(location) }}
  </button>
</template>

<style scoped>
.source-location {
  min-height: var(--deansu-space-24);
  padding: 0;
  border: 0;
  background: transparent;
  color: var(--deansu-color-primary-text);
  font-family: var(--deansu-font-family-code);
  font-size: var(--deansu-font-size-caption);
  text-decoration: underline;
  text-underline-offset: 0.2em;
  overflow-wrap: anywhere;
  cursor: pointer;
}

.source-location:hover:enabled {
  text-decoration-thickness: 2px;
}

.source-location:focus-visible {
  outline: var(--deansu-focus-outline-width) solid var(--deansu-color-focus);
  outline-offset: var(--deansu-focus-outline-offset);
}

.source-location:disabled,
.source-location--read-only {
  color: var(--deansu-color-text-secondary);
  text-decoration: none;
  cursor: default;
}
.source-location--read-only {
  min-height: 0;
}
</style>
