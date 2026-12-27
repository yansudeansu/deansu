import type { SourceDocument } from '@deansu/contracts'
import { describe, expect, it } from 'vitest'
import { createVueAdapter, vueAdapter } from '../src/index.js'

function createDocument(content: string, languageId = 'vue'): SourceDocument {
  return {
    uri: 'file:///Example.vue',
    languageId,
    content,
  }
}

describe('Vue adapter', () => {
  it('exposes consistent adapter metadata', () => {
    expect(vueAdapter).toMatchObject({
      id: 'vue',
      kind: 'framework',
      supportedLanguageIds: ['vue'],
    })
  })

  it('creates independent adapter instances', () => {
    expect(createVueAdapter()).not.toBe(createVueAdapter())
  })

  it('normalizes markup, class references and stylesheet discovery', async () => {
    const document = createDocument(`
<template>
  <MyCard class="card">
    <span class="label" :class="{ active: selected }" />
  </MyCard>
</template>
<script setup>
const selected = true
</script>
<style scoped>
.card { color: red; }
</style>
<style lang="scss" src="./theme.scss" />
`)

    const result = await vueAdapter.analyze(document)

    expect(result.documentUri).toBe(document.uri)
    expect(result.status).toBe('complete')
    expect(result.diagnostics).toEqual([])
    expect(result.elements).toMatchObject([
      {
        origin: 'authored',
        tagName: 'MyCard',
        children: [{ tagName: 'span' }],
      },
    ])
    expect(result.classReferences).toMatchObject([
      { kind: 'static', name: 'card' },
      { kind: 'static', name: 'label' },
      { kind: 'possible', name: 'active' },
    ])
    expect(result.styleBlocks).toMatchObject([
      {
        languageId: 'css',
        scopes: [{ kind: 'component' }],
      },
    ])
    expect(result.externalStyleReferences).toMatchObject([
      {
        specifier: './theme.scss',
        languageId: 'scss',
        scopes: [{ kind: 'global' }],
      },
    ])
  })

  it('supports components without styles', async () => {
    const result = await vueAdapter.analyze(
      createDocument('<template><div class="card" /></template>'),
    )

    expect(result.status).toBe('complete')
    expect(result.styleBlocks).toEqual([])
    expect(result.externalStyleReferences).toEqual([])
  })

  it('supports empty templates', async () => {
    const result = await vueAdapter.analyze(createDocument('<template></template>'))

    expect(result.status).toBe('complete')
    expect(result.elements).toEqual([])
    expect(result.classReferences).toEqual([])
  })

  it('supports script-only components without executing application code', async () => {
    const result = await vueAdapter.analyze(
      createDocument('<script setup>throw new Error("Do not execute")</script>'),
    )

    expect(result.status).toBe('complete')
    expect(result.diagnostics).toEqual([])
    expect(result.elements).toEqual([])
    expect(result.classReferences).toEqual([])
  })

  it('retains stylesheet discovery for external templates', async () => {
    const result = await vueAdapter.analyze(
      createDocument('<template src="./template.html" />' + '<style>.card {}</style>'),
    )

    expect(result.status).toBe('complete')
    expect(result).not.toHaveProperty('elements')
    expect(result.classReferences).toEqual([])
    expect(result.styleBlocks).toHaveLength(1)
    expect(result.externalTemplateReferences).toMatchObject([{ specifier: './template.html' }])
    expect(result.diagnostics).toEqual([])
  })

  it('retains stylesheet discovery for unsupported template languages', async () => {
    const result = await vueAdapter.analyze(
      createDocument('<template lang="pug">div.card</template>' + '<style>.card {}</style>'),
    )

    expect(result.status).toBe('partial')
    expect(result).not.toHaveProperty('elements')
    expect(result.classReferences).toEqual([])
    expect(result.styleBlocks).toHaveLength(1)
    expect(result.diagnostics).toContainEqual(
      expect.objectContaining({
        code: 'vue-template-language-unsupported',
        severity: 'warning',
      }),
    )
  })

  it('retains reliable findings from recoverable malformed components', async () => {
    const result = await vueAdapter.analyze(
      createDocument('<template><div class="card"></template>'),
    )

    expect(result.status).toBe('partial')
    expect(result.classReferences).toMatchObject([{ kind: 'static', name: 'card' }])
    expect(result.diagnostics).toContainEqual(
      expect.objectContaining({
        code: 'vue-parse-error',
        severity: 'error',
      }),
    )
  })

  it('reports invalid external stylesheet references as partial analysis', async () => {
    const result = await vueAdapter.analyze(
      createDocument('<template><div class="card" /></template><style src="" />'),
    )

    expect(result.status).toBe('partial')
    expect(result.classReferences).toMatchObject([{ kind: 'static', name: 'card' }])
    expect(result.externalStyleReferences).toEqual([])
    expect(result.diagnostics).toContainEqual(
      expect.objectContaining({
        code: 'vue-style-source-unavailable',
      }),
    )
  })

  it('reports invalid empty components as failed analysis', async () => {
    const result = await vueAdapter.analyze(createDocument(''))

    expect(result.status).toBe('failed')
    expect(result.classReferences).toEqual([])
    expect(result.styleBlocks).toEqual([])
    expect(result).not.toHaveProperty('elements')
    expect(result.diagnostics).not.toHaveLength(0)
  })

  it('rejects unsupported document languages', async () => {
    const result = await vueAdapter.analyze(createDocument('<div class="card" />', 'html'))

    expect(result.status).toBe('failed')
    expect(result.classReferences).toEqual([])
    expect(result.styleBlocks).toEqual([])
    expect(result.diagnostics).toContainEqual(
      expect.objectContaining({
        code: 'vue-unsupported-language',
        severity: 'error',
        source: 'vue',
      }),
    )
  })

  it('produces consistent findings across repeated analysis', async () => {
    const document = createDocument(
      '<template><div class="card" /></template>' +
        '<style scoped>.card {}</style>' +
        '<style src="./theme.css" />',
    )

    const first = await vueAdapter.analyze(document)
    const second = await vueAdapter.analyze(document)

    expect(first.status).toBe('complete')
    expect(second).toEqual(first)
  })
})
