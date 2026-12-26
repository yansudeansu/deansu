<script setup lang="ts">
import { UiText } from '@deansu/ui'
import { onMounted, ref, shallowRef } from 'vue'
import type { PlaygroundAnalysisResult } from '../playground/analysis.js'
import PlaygroundCascade from './PlaygroundCascade.vue'

const result = shallowRef<PlaygroundAnalysisResult | null>(null)
const failed = ref(false)

async function analyzeExample(): Promise<void> {
  try {
    const [{ createPlaygroundAnalysis }, { notificationExample }] = await Promise.all([
      import('../playground/analysis.js'),
      import('../playground/examples.js'),
    ])

    const update = await createPlaygroundAnalysis().analyze(notificationExample.workspace)

    if (update.kind === 'completed') {
      result.value = update.result
    } else {
      failed.value = true
    }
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
      <ui-text as="span" variant="caption" tone="secondary">Alerts - Static analysis</ui-text>
    </div>

    <playground-cascade
      v-if="result"
      :result="result"
      :preview="{ target: 'div.notification.success', property: 'color' }"
    />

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
