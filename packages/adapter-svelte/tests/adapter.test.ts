import type { SourceDocument } from '@deansu/contracts'
import { describe, expect, it } from 'vitest'
import { createSvelteAdapter, svelteAdapter } from '../src/index.js'

function createDocument(content: string): SourceDocument {
  return {
    uri: 'file:///Example.svelte',
    languageId: 'svelte',
    content,
  }
}

describe('Svelte adapter', () => {
  it('exposes consistent adapter metadata', () => {
    expect(svelteAdapter).toMatchObject({
      id: 'svelte',
      kind: 'framework',
      supportedLanguageIds: ['svelte'],
    })
  })

  it('creates independent adapter instances', () => {
    expect(createSvelteAdapter()).not.toBe(createSvelteAdapter())
    expect(createSvelteAdapter()).not.toBe(svelteAdapter)
  })

  it('normalizes markup, classes, components and embedded styles', async () => {
    const document = createDocument(
      [
        '<script lang="ts">',
        '  let active = true',
        '</script>',
        '<section class="layout">',
        '  <Card class="card" />',
        '  <button class:active>Toggle</button>',
        '</section>',
        '<style>',
        '  .layout { display: grid; }',
        '  .active { color: red; }',
        '</style>',
      ].join('\n'),
    )

    const result = await svelteAdapter.analyze(document)

    expect(result).toMatchObject({
      documentUri: document.uri,
      status: 'complete',
      diagnostics: [],
      elements: [
        {
          tagName: 'section',
          origin: 'authored',
          structure: 'template',
          attributes: [{ name: 'class', value: 'layout' }],
          children: [{ tagName: 'Card' }, { tagName: 'button' }],
        },
      ],
      classReferences: [
        { kind: 'static', name: 'layout' },
        { kind: 'static', name: 'card' },
        { kind: 'possible', name: 'active' },
      ],
      componentReferences: [{ name: 'Card' }],
      styleBlocks: [
        {
          languageId: 'css',
          scopes: [{ kind: 'component' }],
        },
      ],
    })

    expect(result.componentDeclarations).toHaveLength(1)

    const component = result.componentDeclarations?.[0]

    expect(component?.location).toMatchObject({
      uri: document.uri,
      range: {
        start: { offset: 0 },
        end: { offset: document.content.length },
      },
    })

    expect(component?.evidence).toMatchObject({
      kind: 'source',
      locations: [component?.location],
    })

    for (const reference of result.classReferences) {
      expect(reference.component).toEqual(component?.location)
    }

    for (const reference of result.componentReferences ?? []) {
      expect(reference.component).toEqual(component?.location)
    }

    for (const block of result.styleBlocks) {
      expect(block.component).toEqual(component?.location)
      expect(block.scopes).toEqual([{ kind: 'component', owner: component?.location }])
    }

    const block = result.styleBlocks[0]

    expect(block).toBeDefined()

    if (!block) {
      throw new Error('Expected an embedded stylesheet')
    }

    expect(
      document.content.slice(block.location.range.start.offset, block.location.range.end.offset),
    ).toBe('\n  .layout { display: grid; }\n  .active { color: red; }\n')
  })

  it('supports components without styles', async () => {
    const result = await svelteAdapter.analyze(createDocument('<div class="card" />'))

    expect(result).toMatchObject({
      status: 'complete',
      diagnostics: [],
      classReferences: [{ kind: 'static', name: 'card' }],
      styleBlocks: [],
    })
  })

  it('supports empty components', async () => {
    const result = await svelteAdapter.analyze(createDocument(''))

    expect(result).toMatchObject({
      status: 'complete',
      diagnostics: [],
      elements: [],
      classReferences: [],
      componentReferences: [],
      styleBlocks: [],
    })

    expect(result.componentDeclarations).toHaveLength(1)
  })

  it('supports stylesheet-only components', async () => {
    const result = await svelteAdapter.analyze(
      createDocument('<style>.card { color: red; }</style>'),
    )

    expect(result).toMatchObject({
      status: 'complete',
      diagnostics: [],
      elements: [],
      classReferences: [],
      styleBlocks: [{ languageId: 'css' }],
    })
  })

  it('does not execute application code', async () => {
    const result = await svelteAdapter.analyze(
      createDocument('<script>throw new Error("Must not execute")</script><div class="card" />'),
    )

    expect(result).toMatchObject({
      status: 'complete',
      diagnostics: [],
      classReferences: [{ kind: 'static', name: 'card' }],
    })
  })

  it('preserves embedded preprocessor source and markup findings', async () => {
    const stylesheet = '$color: red; .card { color: $color; }'
    const document = createDocument(`<div class="card" /><style lang="scss">${stylesheet}</style>`)

    const result = await svelteAdapter.analyze(document)

    expect(result).toMatchObject({
      status: 'complete',
      diagnostics: [],
      classReferences: [{ kind: 'static', name: 'card' }],
      styleBlocks: [{ languageId: 'scss' }],
    })

    const block = result.styleBlocks[0]

    if (!block) {
      throw new Error('Expected an embedded stylesheet')
    }

    expect(
      document.content.slice(block.location.range.start.offset, block.location.range.end.offset),
    ).toBe(stylesheet)
  })

  it('preserves unresolved class expressions', async () => {
    const result = await svelteAdapter.analyze(createDocument('<div class={getClasses()} />'))

    expect(result).toMatchObject({
      status: 'complete',
      diagnostics: [],
      classReferences: [{ kind: 'unresolved', expression: 'getClasses()' }],
    })
  })

  it('reports malformed components as failed analysis', async () => {
    const result = await svelteAdapter.analyze(createDocument('<div class="card">'))

    expect(result).toMatchObject({
      status: 'failed',
      diagnostics: [
        {
          code: 'svelte-parse-error',
          severity: 'error',
          source: 'svelte',
        },
      ],
      classReferences: [],
      styleBlocks: [],
    })

    expect(result.elements).toBeUndefined()
    expect(result.componentDeclarations).toBeUndefined()
  })

  it('rejects unsupported document languages', async () => {
    const result = await svelteAdapter.analyze({
      uri: 'file:///Example.html',
      languageId: 'html',
      content: '<div />',
    })

    expect(result).toEqual({
      documentUri: 'file:///Example.html',
      status: 'failed',
      diagnostics: [
        {
          code: 'svelte-unsupported-language',
          severity: 'error',
          message: 'Unsupported language: html',
          source: 'svelte',
        },
      ],
      classReferences: [],
      styleBlocks: [],
    })
  })

  it('produces consistent findings across repeated analysis', async () => {
    const document = createDocument('<Card class="card" /><style>.card { color: red; }</style>')

    const first = await svelteAdapter.analyze(document)
    const second = await svelteAdapter.analyze(document)
    const independent = await createSvelteAdapter().analyze(document)

    expect(second).toEqual(first)
    expect(independent).toEqual(first)
  })
})
