<script setup lang="ts">
import { UiFeatureGrid, UiHero, UiLink, type UiFeatureGridItem } from '@deansu/ui'
import AnalysisPreview from '../components/AnalysisPreview.vue'

const features: readonly UiFeatureGridItem[] = [
  {
    title: 'Class relationships',
    description: 'Discover class definitions and their references across source documents.',
  },
  {
    title: 'Custom properties',
    description: 'Trace variable references, dependencies and potential unresolved values.',
  },
  {
    title: 'Style conflicts',
    description: 'Identify potentially conflicting declarations and examine their source evidence.',
  },
]
</script>

<template>
  <ui-hero
    title="Understand your CSS."
    description="Cross-framework CSS intelligence for developers. Trace declarations to their source, understand style relationships and investigate potential conflicts across your project."
  >
    <template #actions>
      <ui-link href="/playground" variant="primary">Open playground</ui-link>
      <ui-link href="https://github.com/yansudeansu/deansu" variant="text">
        View on GitHub
      </ui-link>
    </template>

    <template #preview>
      <analysis-preview />
    </template>
  </ui-hero>

  <ui-feature-grid title="See how styles connect." :features="features" />
</template>
