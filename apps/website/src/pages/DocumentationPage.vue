<script setup lang="ts">
import { UiHeading } from '@deansu/ui'
import MarkdownContent from '../components/MarkdownContent.vue'
import type { DocumentationArticle } from '../content/documentation/index.js'

defineProps<{
  readonly article: DocumentationArticle
}>()
</script>

<template>
  <article class="documentation">
    <ui-heading :level="1">{{ article.title }}</ui-heading>

    <markdown-content :source="article.source" />
  </article>
</template>

<style scoped>
.documentation {
  max-width: var(--deansu-layout-reading-width);
  min-width: 0;
}
</style>
