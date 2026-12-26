<script setup lang="ts">
import type { StyleConflictCandidate } from '@deansu/contracts'

defineProps<{
  readonly candidate: StyleConflictCandidate
}>()
</script>

<template>
  <code class="playground-declaration">
    <span class="playground-declaration__selector">{{ candidate.selector.text }}</span>
    {
    <span class="playground-declaration__property">{{ candidate.declaration.property }}</span>:
    {{ candidate.declaration.value.trim()
    }}<span v-if="candidate.declaration.important" class="playground-declaration__important">
      !important</span
    >; }
  </code>
</template>

<style scoped>
.playground-declaration {
  min-width: 0;
  color: var(--deansu-color-syntax-plain);
  font-family: var(--deansu-font-family-code);
  font-size: var(--deansu-font-size-code);
  overflow-wrap: anywhere;
}

.playground-declaration__selector {
  color: var(--deansu-color-syntax-selector);
}

.playground-declaration__property {
  color: var(--deansu-color-syntax-property);
}

.playground-declaration__important {
  color: var(--deansu-color-syntax-keyword);
}
</style>
