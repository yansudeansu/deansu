import type { SourceDocument } from '@deansu/contracts'
import { describe, expect, it } from 'vitest'
import { vueAdapter } from '../src/index.js'

function createDocument(content: string): SourceDocument {
  return {
    uri: 'file:///Card.vue',
    languageId: 'vue',
    content,
  }
}

describe('Vue external template discovery', () => {
  it.each([
    '<template><div class="card" /></template>',
    '<template></template>',
    '<script setup>const value = true</script>',
  ])('reports no external references for %s', async (content) => {
    const result = await vueAdapter.analyze(createDocument(content))

    expect(result.status).toBe('complete')
    expect(result.externalTemplateReferences).toEqual([])
  })

  it('discovers external templates without interpreting their contents', async () => {
    const result = await vueAdapter.analyze(createDocument('<template src="./card.html" />'))

    expect(result.status).toBe('complete')
    expect(result.externalTemplateReferences).toMatchObject([
      {
        specifier: './card.html',
      },
    ])
    expect(result.externalTemplateReferences?.[0]).not.toHaveProperty('languageId')
    expect(result).not.toHaveProperty('elements')
    expect(result.classReferences).toEqual([])
    expect(result.diagnostics).toEqual([])
  })

  it.each(['html', 'pug', 'PUG'])('preserves explicit template language %s', async (language) => {
    const result = await vueAdapter.analyze(
      createDocument(`<template lang="${language}" src="./card.template" />`),
    )

    expect(result.status).toBe('complete')
    expect(result.diagnostics).toEqual([])
    expect(result.externalTemplateReferences).toMatchObject([
      {
        specifier: './card.template',
        languageId: language.toLowerCase(),
      },
    ])
  })

  it.each(['"', "'"])('preserves source locations with %s quotes', async (quote) => {
    const document = createDocument(
      `<template\n  src=${quote}./card.html${quote}\n/>\n<style scoped>.card {}</style>`,
    )

    const result = await vueAdapter.analyze(document)
    const reference = result.externalTemplateReferences?.[0]

    if (!reference) {
      throw new Error('Expected external template reference')
    }

    const { location, specifierLocation, component } = reference

    expect(location.uri).toBe(document.uri)
    expect(specifierLocation.uri).toBe(document.uri)
    expect(component.uri).toBe(document.uri)

    expect(document.content.slice(location.range.start.offset, location.range.end.offset)).toBe(
      `src=${quote}./card.html${quote}`,
    )

    expect(
      document.content.slice(
        specifierLocation.range.start.offset,
        specifierLocation.range.end.offset,
      ),
    ).toBe('./card.html')

    expect(component.range.start.offset).toBe(0)
    expect(component.range.end.offset).toBe(document.content.length)

    expect(result.styleBlocks[0]?.scopes).toEqual([{ kind: 'component', owner: component }])
  })

  it('supports unquoted source attributes', async () => {
    const result = await vueAdapter.analyze(createDocument('<template src=./card.html></template>'))

    expect(result.externalTemplateReferences).toMatchObject([{ specifier: './card.html' }])
  })

  it('preserves remote specifiers without resolving them', async () => {
    const result = await vueAdapter.analyze(
      createDocument('<template src="https://example.com/card.html" />'),
    )

    expect(result.externalTemplateReferences).toMatchObject([
      { specifier: 'https://example.com/card.html' },
    ])
    expect(result.status).toBe('complete')
    expect(result.diagnostics).toEqual([])
  })

  it.each(['src', 'src=""', 'src="   "'])(
    'reports invalid external template attributes: %s',
    async (attribute) => {
      const result = await vueAdapter.analyze(
        createDocument(`<template ${attribute}></template><style>.card {}</style>`),
      )

      expect(result.status).toBe('partial')
      expect(result.externalTemplateReferences).toEqual([])
      expect(result.styleBlocks).toHaveLength(1)
      expect(result.diagnostics).toContainEqual(
        expect.objectContaining({
          code: 'vue-template-source-unavailable',
          severity: 'warning',
          source: 'vue',
        }),
      )
    },
  )

  it('leaves discovery unavailable for failed analysis', async () => {
    const result = await vueAdapter.analyze(createDocument(''))

    expect(result.status).toBe('failed')
    expect(result).not.toHaveProperty('externalTemplateReferences')
  })
})
