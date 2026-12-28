import type { SourceDocument } from '../../packages/contracts/src/index.js'
import { describe, expect, it, vi } from 'vitest'
import { angularAdapter } from '../../packages/adapter-angular/src/index.js'
import { cssAdapter } from '../../packages/adapter-css/src/index.js'
import { reactAdapter } from '../../packages/adapter-react/src/index.js'
import { svelteAdapter } from '../../packages/adapter-svelte/src/index.js'
import { vueAdapter } from '../../packages/adapter-vue/src/index.js'
import { createDocumentAnalysisIndex } from '../../packages/core/src/index.js'

const frameworks = [
  {
    name: 'React',
    adapter: reactAdapter,
    document: (expressions: readonly string[]): SourceDocument => ({
      uri: 'file:///Card.tsx',
      languageId: 'typescriptreact',
      content: `export function Card() {
        return <section>
          <div className="baseline" />
          ${expressions.map((expression) => `<div className={${expression}} />`).join('\n')}
        </section>
      }`,
    }),
  },
  {
    name: 'Vue',
    adapter: vueAdapter,
    document: (expressions: readonly string[]): SourceDocument => ({
      uri: 'file:///Card.vue',
      languageId: 'vue',
      content: `<template>
        <section>
          <div class="baseline"></div>
          ${expressions.map((expression) => `<div :class="${expression}"></div>`).join('\n')}
        </section>
      </template>`,
    }),
  },
  {
    name: 'Angular',
    adapter: angularAdapter,
    document: (expressions: readonly string[]): SourceDocument => ({
      uri: 'file:///Card.ts',
      languageId: 'typescript',
      content: `import { Component } from '@angular/core'
        @Component({
          template: ${JSON.stringify(
            `<section>
              <div class="baseline"></div>
              ${expressions.map((expression) => `<div [class]="${expression}"></div>`).join('\n')}
            </section>`,
          )}
        })
        class CardComponent {}`,
    }),
  },
  {
    name: 'Svelte',
    adapter: svelteAdapter,
    document: (expressions: readonly string[]): SourceDocument => ({
      uri: 'file:///Card.svelte',
      languageId: 'svelte',
      content: `<section>
        <div class="baseline"></div>
        ${expressions.map((expression) => `<div class={${expression}}></div>`).join('\n')}
      </section>`,
    }),
  },
]

const styles: SourceDocument = {
  uri: 'file:///styles.css',
  languageId: 'css',
  content: `
    .baseline, .card-active, .surface, .ready, .pending,
    .card, .active, .escaped, .replacement, .variant,
    .hidden, .card-prefix {
      color: red;
    }
  `,
}

describe.each(frameworks)('$name dynamic class discovery', ({ adapter, document, name }) => {
  it('indexes equivalent static, possible and unresolved evidence', async () => {
    const index = createDocumentAnalysisIndex()
    const markup = document([
      "'card-' + 'active'",
      "`${'surface'}`",
      "enabled ? 'ready' : 'pending'",
      '`card ${variant} active`',
      "'card-' + prefix",
      String.raw`'esc\u0061' + 'ped'`,
      "clsx('hidden')",
    ])

    await index.update(styles, cssAdapter)
    await index.update(markup, adapter)

    const analysis = index.get(markup.uri)

    if (analysis?.kind !== 'framework') {
      throw new Error('Expected framework analysis')
    }

    expect(analysis.result.status).toBe('complete')
    expect(analysis.result.diagnostics).toEqual([])

    const references = analysis.result.classReferences

    expect(
      references.map((reference) => [
        reference.kind,
        reference.kind === 'unresolved' ? reference.expression : reference.name,
      ]),
    ).toEqual([
      ['static', 'baseline'],
      ['static', 'card-active'],
      ['static', 'surface'],
      ['possible', 'ready'],
      ['possible', 'pending'],
      ['static', 'card'],
      ['unresolved', 'variant'],
      ['static', 'active'],
      ['unresolved', 'prefix'],
      ['static', 'escaped'],
      ['unresolved', "clsx('hidden')"],
    ])

    const declarations = analysis.result.componentDeclarations ?? []

    expect(declarations).toHaveLength(1)

    const [component] = declarations

    if (!component) {
      throw new Error('Expected component declaration')
    }

    for (const reference of references) {
      expect(reference.component).toEqual(component.location)
      expect(reference.location.uri).toBe(markup.uri)
    }

    const authoredEscape =
      name === 'Angular' ? String.raw`esc\\u0061' + 'ped` : String.raw`esc\u0061' + 'ped`

    expect(
      references.map(({ location }) =>
        markup.content.slice(location.range.start.offset, location.range.end.offset),
      ),
    ).toEqual([
      'baseline',
      "card-' + 'active",
      'surface',
      'ready',
      'pending',
      'card',
      'variant',
      'active',
      'prefix',
      authoredEscape,
      "clsx('hidden')",
    ])

    for (const reference of references) {
      if (reference.kind === 'unresolved') {
        continue
      }

      expect(index.classIndex.findReferences(reference.name)).toEqual([reference])

      expect(index.classIndex.findRelationshipsForReference(reference)).toMatchObject([
        {
          definition: { name: reference.name },
          reference,
          evidence: {
            kind: reference.kind === 'static' ? 'source' : 'inferred',
          },
        },
      ])
    }

    for (const unresolvedName of ['variant', 'prefix', 'hidden', 'card-prefix']) {
      expect(index.classIndex.findReferences(unresolvedName)).toEqual([])
    }
  })

  it('replaces dynamic findings without reanalyzing unchanged documents', async () => {
    const index = createDocumentAnalysisIndex()
    const framework = { ...adapter, analyze: vi.fn(adapter.analyze) }
    const styling = { ...cssAdapter, analyze: vi.fn(cssAdapter.analyze) }

    const original = document([
      "'card-' + 'active'",
      "enabled ? 'ready' : 'pending'",
      '`card ${variant} active`',
    ])

    await index.update(styles, styling)
    await index.update(original, framework)

    const originalStyles = index.get(styles.uri)
    const originalMarkup = index.get(original.uri)
    const [definition] = index.classIndex.findDefinitions('card-active')

    if (!definition) {
      throw new Error('Expected original class definition')
    }

    expect(index.classIndex.findRelationshipsForDefinition(definition)).toHaveLength(1)

    const replacement = document(["'replace' + 'ment'", 'runtimeClasses'])

    await index.update(replacement, framework)

    expect(framework.analyze).toHaveBeenCalledTimes(2)
    expect(styling.analyze).toHaveBeenCalledTimes(1)
    expect(index.get(styles.uri)).toBe(originalStyles)
    expect(index.get(original.uri)).not.toBe(originalMarkup)

    for (const staleName of ['card-active', 'ready', 'pending', 'card', 'active']) {
      expect(index.classIndex.findReferences(staleName)).toEqual([])
    }

    expect(index.classIndex.findRelationshipsForDefinition(definition)).toEqual([])
    expect(index.classIndex.findReferences('baseline')).toHaveLength(1)
    expect(index.classIndex.findReferences('replacement')).toHaveLength(1)

    const analysis = index.get(replacement.uri)

    if (analysis?.kind !== 'framework') {
      throw new Error('Expected replacement framework analysis')
    }

    expect(analysis.result.classReferences).toMatchObject([
      { kind: 'static', name: 'baseline' },
      { kind: 'static', name: 'replacement' },
      { kind: 'unresolved', expression: 'runtimeClasses' },
    ])

    const unchanged = await index.update({ ...replacement }, framework)

    expect(unchanged.kind).toBe('unchanged')
    expect(framework.analyze).toHaveBeenCalledTimes(2)
    expect(index.get(replacement.uri)).toBe(analysis)

    const full = createDocumentAnalysisIndex()

    await full.update(styles, cssAdapter)
    await full.update(replacement, adapter)

    expect(index.list()).toEqual(full.list())
    expect(index.classIndex.list()).toEqual(full.classIndex.list())

    expect(index.remove(replacement.uri)).toBe(true)

    expect(index.classIndex.findReferences('baseline')).toEqual([])
    expect(index.classIndex.findReferences('replacement')).toEqual([])
    expect(index.classIndex.findDefinitions('replacement')).toHaveLength(1)
    expect(index.get(styles.uri)).toBe(originalStyles)
    expect(index.size).toBe(1)

    full.remove(replacement.uri)

    expect(index.list()).toEqual(full.list())
    expect(index.classIndex.list()).toEqual(full.classIndex.list())
  })
})
