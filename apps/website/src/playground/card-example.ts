import type { PlaygroundExampleFramework } from './examples.js'
import {
  addPlaygroundFile,
  addPlaygroundFolder,
  createPlaygroundWorkspace,
  setPlaygroundApplicationEntry,
  type PlaygroundWorkspace,
} from './workspace.js'

const title = 'Release status'

const tokens = `:root {
  --card-spacing: 1rem;
  --card-color: #2457a6;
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

const cardStyles = `article.card {
  color: #2457a6;
}

.card-status {
  color: var(--card-color);
  font-weight: 600;
}`

function cardMarkup(titleExpression: string, classAttribute = 'class'): string {
  return `<article ${classAttribute}="card">
  <h2 ${classAttribute}="card-title">${titleExpression}</h2>
  <p ${classAttribute}="card-description">
    Ready for review. The next release is progressing as planned.
  </p>
  <span ${classAttribute}="card-status">On track</span>
</article>`
}

export function createCardExample(framework: PlaygroundExampleFramework): PlaygroundWorkspace {
  let workspace = createPlaygroundWorkspace()

  const sourceId = workspace.nextId
  workspace = addPlaygroundFolder(workspace, null, 'src')

  const stylesId = workspace.nextId
  workspace = addPlaygroundFolder(workspace, null, 'styles')

  const componentsId = workspace.nextId
  workspace = addPlaygroundFolder(workspace, sourceId, 'components')

  function addSource(name: string, content: string): void {
    const entryId = workspace.nextId
    workspace = addPlaygroundFile(workspace, sourceId, name, content)
    workspace = setPlaygroundApplicationEntry(workspace, entryId)
  }

  function addComponent(name: string, content: string): void {
    workspace = addPlaygroundFile(workspace, componentsId, name, content)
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
  <link rel="stylesheet" href="./components/card.css">
</head>
<body>
${cardMarkup(title)}
</body>
</html>`,
      )
      addComponent('card.css', cardStyles)
      break

    case 'vue':
      addSource(
        'App.vue',
        `<script setup lang="ts">
import Card from './components/Card.vue'
import '../styles/global.css'
</script>

<template>
  <Card title="${title}" />
</template>`,
      )
      addComponent(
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
        `import { createRoot } from 'react-dom/client'
import Card from './components/Card'
import '../styles/global.css'

export default function App() {
  return <Card title="${title}" />
}

createRoot(document.getElementById('root')!).render(<App />)`,
      )
      addComponent(
        'Card.tsx',
        `import './card.css'

export default function Card({ title }: { title: string }) {
  return (
    ${cardMarkup('{title}', 'className')}
  )
}`,
      )
      addComponent('card.css', cardStyles)
      break

    case 'angular':
      addSource(
        'app.component.ts',
        `import { Component } from '@angular/core'
import { CardComponent } from './components/card.component'
import '../styles/global.css'

@Component({
  selector: 'app-root',
  standalone: true,
  imports: [CardComponent],
  template: '<app-card title="${title}" />',
})
export class AppComponent {}`,
      )
      addComponent(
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
      addComponent('card.component.html', cardMarkup('{{ title }}'))
      addComponent('card.css', cardStyles)
      break

    case 'svelte':
      addSource(
        'App.svelte',
        `<script lang="ts">
  import Card from './components/Card.svelte'
  import '../styles/global.css'
</script>

<Card title="${title}" />`,
      )
      addComponent(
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
