<script setup lang="ts">
import { UiDiagram } from '@deansu/ui'
import { ref, watch } from 'vue'
import type { UiDiagramStatus } from '@deansu/ui'
import type { MermaidImage } from '../content/mermaid.js'
import { useDiagramAppearance } from '../composables/use-diagram-appearance.js'

const props = defineProps<{
  readonly source: string
}>()

const appearance = useDiagramAppearance()
const status = ref<UiDiagramStatus>('loading')
const image = ref<MermaidImage>()

watch(
  [() => props.source, appearance],
  async ([source, currentAppearance], _previous, onCleanup) => {
    let active = true

    onCleanup(() => {
      active = false
    })

    status.value = 'loading'
    image.value = undefined

    if (!currentAppearance) {
      return
    }

    try {
      const { renderMermaid } = await import('../content/mermaid.js')

      if (!active) {
        return
      }

      const result = await renderMermaid(source, currentAppearance)

      if (active) {
        image.value = result
        status.value = 'ready'
      }
    } catch {
      if (active) {
        status.value = 'unavailable'
      }
    }
  },
  { immediate: true },
)
</script>

<template>
  <ui-diagram :status="status" :src="image?.src ?? ''" :alt="image?.alt ?? 'Mermaid diagram'">
    <template #source>
      <slot />
    </template>
  </ui-diagram>
</template>
