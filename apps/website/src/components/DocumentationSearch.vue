<script setup lang="ts">
import { UiSearch, type UiSearchResult } from '@deansu/ui'
import { computed, ref } from 'vue'
import { useRouter } from 'vue-router'
import { searchDocumentation } from '../content/documentation/search.js'

const router = useRouter()
const query = ref('')

const results = computed<readonly UiSearchResult[]>(() =>
  searchDocumentation(query.value).map((result) => ({
    id: result.href,
    title: result.title,
    description: result.description,
    group: result.group,
  })),
)

async function navigateToResult(result: UiSearchResult): Promise<void> {
  await router.push(result.id)
}
</script>

<template>
  <ui-search
    v-model="query"
    :results="results"
    label="Search documentation"
    placeholder="Search docs..."
    empty-message="No matching documentation found."
    shortcut
    @select="navigateToResult"
  />
</template>
