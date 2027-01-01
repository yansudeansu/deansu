import { describe, expect, it } from 'vitest'
import { createPlaygroundAnalyzer } from '../src/playground/analysis.js'
import { collectPlaygroundContextualTargets } from '../src/playground/contextual-cascade.js'
import {
  addPlaygroundFile,
  createPlaygroundWorkspace,
  type PlaygroundWorkspace,
} from '../src/playground/workspace.js'

const styling = `@property --card-spacing {
  syntax: "<length>";
  inherits: false;
  initial-value: 16px;
}

.card {
  padding: var(--card-spacing);
}`

const markup = '<article class="card">Release status</article>'

async function expectRegistration(
  workspace: PlaygroundWorkspace,
  name: string,
  content: string,
): Promise<void> {
  const update = await createPlaygroundAnalyzer().analyze(workspace)

  if (update.kind !== 'updated') {
    throw new Error('Expected completed project analysis')
  }

  const entry = collectPlaygroundContextualTargets(update.result).find(
    ({ target }) => target.element.tagName === 'article',
  )

  if (!entry) {
    throw new Error('Expected authored article')
  }

  const findings = entry.association.occurrences
    .map(({ occurrence }) => occurrence.analysis.result.customPropertyRegistrations)
    .find((result) =>
      result?.registrations.some((registration) => registration.name === '--card-spacing'),
    )

  const registration = findings?.registrations.find((item) => item.name === '--card-spacing')

  if (!findings || !registration) {
    throw new Error('Expected contextual registration evidence')
  }

  expect(findings.complete).toBe(true)

  expect(registration.location.uri).toBe(`playground:///${name}`)
  expect(registration.location.range.start.offset).toBe(content.indexOf('@property --card-spacing'))

  expect(
    content
      .slice(registration.location.range.start.offset, registration.location.range.end.offset)
      .trim(),
  ).toBe(styling.slice(0, styling.indexOf('\n\n.card')))

  const inherits = registration.descriptors.find((descriptor) => descriptor.name === 'inherits')

  if (!inherits) {
    throw new Error('Expected authored inheritance descriptor')
  }

  expect(inherits.value.trim()).toBe('false')
  expect(inherits.location.uri).toBe(`playground:///${name}`)
  expect(inherits.location.range.start.offset).toBe(content.indexOf('inherits: false'))

  expect(Object.isFrozen(findings)).toBe(true)
  expect(Object.isFrozen(findings.registrations)).toBe(true)
  expect(Object.isFrozen(registration)).toBe(true)
  expect(Object.isFrozen(registration.location)).toBe(true)
  expect(Object.isFrozen(registration.descriptors)).toBe(true)
  expect(Object.isFrozen(inherits)).toBe(true)
  expect(Object.isFrozen(inherits.location)).toBe(true)
}

describe('Contextual custom property registration source mapping', () => {
  it.each([
    [
      'index.html',
      `<!doctype html>
<html>
<head><style>
${styling}
</style></head>
<body>${markup}</body>
</html>`,
    ],
    [
      'Card.vue',
      `<template>
${markup}
</template>
<style scoped>
${styling}
</style>`,
    ],
    [
      'Card.svelte',
      `${markup}
<style>
${styling}
</style>`,
    ],
    [
      'card.component.ts',
      [
        "import { Component } from '@angular/core'",
        '@Component({',
        "  selector: 'app-card',",
        '  standalone: true,',
        `  template: '${markup}',`,
        '  styles: [`',
        styling,
        '`],',
        '})',
        'export class CardComponent {}',
      ].join('\n'),
    ],
  ] as const)('preserves embedded registration locations in %s', async (name, content) => {
    const workspace = addPlaygroundFile(createPlaygroundWorkspace(), null, name, content)

    await expectRegistration(workspace, name, content)
  })

  it('preserves React stylesheet registration evidence', async () => {
    let workspace = createPlaygroundWorkspace()

    workspace = addPlaygroundFile(
      workspace,
      null,
      'Card.tsx',
      `import './card.css'

export default function Card() {
  return <article className="card">Release status</article>
}`,
    )

    workspace = addPlaygroundFile(workspace, null, 'card.css', styling)

    await expectRegistration(workspace, 'card.css', styling)
  })

  it('preserves registration evidence through CSS imports', async () => {
    let workspace = createPlaygroundWorkspace()

    workspace = addPlaygroundFile(
      workspace,
      null,
      'index.html',
      `<link rel="stylesheet" href="./global.css">${markup}`,
    )

    workspace = addPlaygroundFile(workspace, null, 'global.css', '@import "./tokens.css";')

    workspace = addPlaygroundFile(workspace, null, 'tokens.css', styling)

    await expectRegistration(workspace, 'tokens.css', styling)
  })
})
