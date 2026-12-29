import type { UiFileTreeNode } from '@deansu/ui'
import type { UiSourceEditorFile } from '@deansu/ui/editor'

export const exampleNodes: readonly UiFileTreeNode[] = [
  {
    id: 'src',
    label: 'src',
    kind: 'folder',
    children: [
      { id: '1', label: 'App.vue', kind: 'file' },
      { id: '2', label: 'Card.vue', kind: 'file' },
    ],
  },
  {
    id: 'styles',
    label: 'styles',
    kind: 'folder',
    children: [
      { id: '3', label: 'tokens.css', kind: 'file' },
      { id: '4', label: 'global.css', kind: 'file' },
    ],
  },
]

export const exampleFiles: readonly UiSourceEditorFile[] = [
  {
    id: 1,
    label: 'App.vue',
    language: 'vue',
    content: `<script setup lang="ts">
import Card from './Card.vue'
import '../styles/global.css'
</script>

<template>
  <Card title="Hello world" />
</template>
`,
  },
  {
    id: 2,
    label: 'Card.vue',
    language: 'vue',
    content: `<script setup lang="ts">
defineProps<{ title: string }>()
</script>

<template>
  <article class="card">
    <h2 class="card-title">{{ title }}</h2>
  </article>
</template>

<style scoped>
.card {
  color: var(--card-color);
}
</style>
`,
  },
  {
    id: 3,
    label: 'tokens.css',
    language: 'css',
    content: `:root {
  --card-spacing: 1rem;
}
`,
  },
  {
    id: 4,
    label: 'global.css',
    language: 'css',
    content: `@import './tokens.css';

article {
  padding: 0;
}

.card {
  padding: var(--card-spacing);
  background-color: white;
  color: #222;
}

.card-title {
  font-weight: 600;
}

@media (min-width: 768px) {
  .card {
    background-color: #f5f5f5;
  }
}
`,
  },
]
