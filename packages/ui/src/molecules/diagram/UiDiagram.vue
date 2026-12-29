<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import UiText from '../../atoms/text/UiText.vue'
import UiDetails from '../details/UiDetails.vue'
import type { UiDiagramProps } from './types.js'

const props = defineProps<UiDiagramProps>()
const imageFailed = ref(false)

watch([() => props.src, () => props.status], () => {
  imageFailed.value = false
})

const ready = computed(() => props.status === 'ready' && Boolean(props.src) && !imageFailed.value)

defineSlots<{
  source: () => unknown
}>()
</script>

<template>
  <div class="ui-diagram" :aria-busy="status === 'loading'">
    <div v-if="ready" class="ui-diagram__viewport">
      <img class="ui-diagram__image" :src="src" :alt="alt" @error="imageFailed = true" />
    </div>

    <div v-else class="ui-diagram__message" role="status">
      <ui-text tone="secondary">
        {{ status === 'loading' ? 'Loading diagram…' : 'Diagram unavailable.' }}
      </ui-text>
    </div>

    <ui-details v-if="ready" class="ui-diagram__details" summary="Diagram source">
      <slot name="source" />
    </ui-details>

    <div v-else class="ui-diagram__fallback">
      <slot name="source" />
    </div>
  </div>
</template>

<style scoped>
@layer deansu.components {
  .ui-diagram {
    min-width: 0;
    overflow: hidden;
    border: var(--deansu-border-width-thin) solid var(--deansu-color-border-subtle);
    border-radius: var(--deansu-radius-lg);
    background-color: var(--deansu-color-surface);
  }

  .ui-diagram__viewport {
    display: flex;
    padding: var(--deansu-space-24);
    overflow: auto;
  }

  .ui-diagram__image {
    display: block;
    max-width: 100%;
    height: auto;
    margin-inline: auto;
  }

  .ui-diagram__message {
    padding: var(--deansu-space-16) var(--deansu-space-20);
  }

  .ui-diagram__details,
  .ui-diagram__fallback {
    min-width: 0;
    border-top: var(--deansu-border-width-thin) solid var(--deansu-color-border-subtle);
  }
}
</style>
