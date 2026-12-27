<script setup lang="ts">
import { UiHeadingAnchor } from '@deansu/ui'
import { computed } from 'vue'
import { RouterLink } from 'vue-router'
import MarkdownContent from '../components/MarkdownContent.vue'
import type { DocumentationArticle } from '../content/documentation/index.js'
import { createHeadingId } from '../content/markdown-sections.js'

const props = defineProps<{
  readonly article: DocumentationArticle
}>()

const titleId = computed(() => createHeadingId(props.article.title))
</script>

<template>
  <article class="documentation">
    <router-link
      v-slot="{ href, navigate }"
      :to="{ path: $route.path, query: $route.query, hash: '#' + titleId }"
      custom
    >
      <ui-heading-anchor
        :id="titleId"
        :level="1"
        :href="href"
        :label="'Link to ' + article.title"
        @click="navigate"
      >
        {{ article.title }}
      </ui-heading-anchor>
    </router-link>

    <markdown-content :source="article.source" :reserved-heading-ids="[titleId]" anchors />
  </article>
</template>

<style scoped>
.documentation {
  max-width: var(--deansu-layout-reading-width);
  min-width: 0;
}
</style>
