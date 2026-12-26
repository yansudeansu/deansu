<script setup lang="ts">
import { computed } from 'vue'
import { createPreviewDocument, type PlaygroundPreviewSources } from '../playground/preview.js'

const props = defineProps<{
  readonly sources: PlaygroundPreviewSources
}>()

const source = computed(() => createPreviewDocument(props.sources))
</script>

<template>
  <iframe
    class="playground-preview"
    title="Rendered playground preview"
    sandbox=""
    referrerpolicy="no-referrer"
    :srcdoc="source"
  ></iframe>
</template>

<style scoped>
.playground-preview {
  display: block;
  width: 100%;
  height: 100%;
  min-height: 0;
  border: 0;
  color-scheme: inherit;
  background-color: var(--deansu-color-background);
}
</style>
