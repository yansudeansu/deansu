<script setup lang="ts">
import { UiCascadeInspector, UiText, type UiCascadeInspectorTarget } from '@deansu/ui'
import { onMounted, ref, shallowRef } from 'vue'

const targets = shallowRef<readonly UiCascadeInspectorTarget[]>([])
const selected = ref<string | null>(null)
const failed = ref(false)

async function analyzeExample(): Promise<void> {
  try {
    const [{ createPlaygroundAnalyzer }, { loadPlaygroundExample }, { presentPlaygroundCascade }] =
      await Promise.all([
        import('../playground/analysis.js'),
        import('../playground/examples.js'),
        import('../playground/cascade-presentation.js'),
      ])

    const workspace = await loadPlaygroundExample('html')
    const update = await createPlaygroundAnalyzer().analyze(workspace)

    if (update.kind !== 'updated') {
      failed.value = true
      return
    }

    targets.value = presentPlaygroundCascade(update.result)

    const target = targets.value.find(({ label }) => label === 'article.card')

    selected.value = target?.id ?? null
    failed.value = selected.value === null
  } catch {
    failed.value = true
  }
}

onMounted(() => {
  void analyzeExample()
})
</script>

<template>
  <div class="analysis-preview">
    <div class="analysis-preview__header">
      <ui-text as="span" variant="label">Cascade example</ui-text>
      <ui-text as="span" variant="caption" tone="secondary">Card - Static analysis</ui-text>
    </div>

    <ui-cascade-inspector v-if="selected" :targets="targets" :model-value="selected" read-only />

    <ui-text v-else variant="label" tone="secondary">
      {{ failed ? 'Cascade example unavailable.' : 'Analyzing example…' }}
    </ui-text>
  </div>
</template>

<style scoped>
.analysis-preview {
  display: grid;
  min-width: 0;
  gap: var(--deansu-space-16);
  padding: var(--deansu-space-16);
  background-color: var(--deansu-color-surface);
  border: var(--deansu-border-width-thin) solid var(--deansu-color-border-subtle);
  border-radius: var(--deansu-radius-md);
}

.analysis-preview__header {
  display: flex;
  flex-wrap: wrap;
  justify-content: space-between;
  align-items: baseline;
  gap: var(--deansu-space-8);
}
</style>
