import type { PlaygroundExampleFramework } from './examples.js'
import {
  addPlaygroundFile,
  addPlaygroundFolder,
  createPlaygroundWorkspace,
  type PlaygroundWorkspace,
} from './workspace.js'

const title = 'Hello world'

const tokens = `:root {
  --card-spacing: 1rem;
  --card-color: #222;
}`

const globalStyles = `@import './tokens.css';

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
}`

const cardStyles = `.card {
  color: var(--card-color);
}`

function cardMarkup(titleExpression: string, classAttribute = 'class'): string {
  return `<article ${classAttribute}="card">
  <h2 ${classAttribute}="card-title">${titleExpression}</h2>
</article>`
}

export function createCardExample(framework: PlaygroundExampleFramework): PlaygroundWorkspace {
  let workspace = createPlaygroundWorkspace()

  const sourceId = workspace.nextId
  workspace = addPlaygroundFolder(workspace, null, 'src')

  const stylesId = workspace.nextId
  workspace = addPlaygroundFolder(workspace, null, 'styles')

  function addSource(name: string, content: string): void {
    workspace = addPlaygroundFile(workspace, sourceId, name, content)
  }

  switch (framework) {
    case 'html':
      addSource(
        'index.html',
        `<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8">
  <title>${title}</title>
  <link rel="stylesheet" href="../styles/global.css">
  <link rel="stylesheet" href="./card.css">
</head>
<body>
${cardMarkup(title)}
</body>
</html>`,
      )
      addSource('card.css', cardStyles)
      break

    case 'vue':
      addSource(
        'App.vue',
        `<script setup lang="ts">
import Card from './Card.vue'
import '../styles/global.css'
</script>

<template>
  <Card title="${title}" />
</template>`,
      )
      addSource(
        'Card.vue',
        `<script setup lang="ts">
defineProps<{ title: string }>()
</script>

<template>
${cardMarkup('{{ title }}')}
</template>

<style scoped>
${cardStyles}
</style>`,
      )
      break

    case 'react':
      addSource(
        'App.tsx',
        `import Card from './Card'
import '../styles/global.css'

export default function App() {
  return <Card title="${title}" />
}`,
      )
      addSource(
        'Card.tsx',
        `import './card.css'

export default function Card({ title }: { title: string }) {
  return (
    ${cardMarkup('{title}', 'className')}
  )
}`,
      )
      addSource('card.css', cardStyles)
      break

    case 'angular':
      addSource(
        'app.component.ts',
        `import { Component } from '@angular/core'
import { CardComponent } from './card.component'
import '../styles/global.css'

@Component({
  selector: 'app-root',
  standalone: true,
  imports: [CardComponent],
  template: '<app-card title="${title}" />',
})
export class AppComponent {}`,
      )
      addSource(
        'card.component.ts',
        `import { Component, Input } from '@angular/core'

@Component({
  selector: 'app-card',
  standalone: true,
  templateUrl: './card.component.html',
  styleUrl: './card.css',
})
export class CardComponent {
  @Input() title = ''
}`,
      )
      addSource('card.component.html', cardMarkup('{{ title }}'))
      addSource('card.css', cardStyles)
      break

    case 'svelte':
      addSource(
        'App.svelte',
        `<script lang="ts">
  import Card from './Card.svelte'
  import '../styles/global.css'
</script>

<Card title="${title}" />`,
      )
      addSource(
        'Card.svelte',
        `<script lang="ts">
  let { title }: { title: string } = $props()
</script>

${cardMarkup('{title}')}

<style>
${cardStyles}
</style>`,
      )
      break
  }

  workspace = addPlaygroundFile(workspace, stylesId, 'tokens.css', tokens)
  workspace = addPlaygroundFile(workspace, stylesId, 'global.css', globalStyles)

  return workspace
}
