import type { ExternalTemplateReference, SourceDocument } from '@deansu/contracts'
import { createSourceLocationResolver } from '@deansu/core'
import { describe, expect, it } from 'vitest'
import { createVueAdapter, vueAdapter } from '../src/index.js'

const component: SourceDocument = {
  uri: 'file:///project/Card.vue',
  languageId: 'vue',
  content: '<template src="./template.html" />',
}

const location = createSourceLocationResolver(component)

const reference: ExternalTemplateReference = {
  specifier: './template.html',
  location: location(10, 31),
  specifierLocation: location(15, 30),
  component: location(0, component.content.length),
}

function createDocument(content: string, languageId = 'html'): SourceDocument {
  return {
    uri: 'file:///project/template.html',
    languageId,
    content,
  }
}

function getAnalyzer() {
  const analyzer = vueAdapter.externalTemplates

  if (!analyzer) {
    throw new Error('Expected Vue external template capability')
  }

  return analyzer
}

describe('Vue external template analysis', () => {
  it('exposes independent external template capabilities', () => {
    expect(getAnalyzer().supportedLanguageIds).toEqual(['html'])
    expect(vueAdapter.supportedLanguageIds).toEqual(['vue'])
    expect(createVueAdapter().externalTemplates).not.toBe(createVueAdapter().externalTemplates)
  })

  it('analyzes external templates as Vue fragments', async () => {
    const document = createDocument(
      '<my-card class="card"><span class="label" /></my-card>' + '<footer class="footer" />',
    )

    const result = await getAnalyzer().analyze(document, reference)

    expect(result.documentUri).toBe(document.uri)
    expect(result.status).toBe('complete')
    expect(result.diagnostics).toEqual([])
    expect(result.elements).toMatchObject([
      {
        origin: 'authored',
        tagName: 'my-card',
        children: [{ tagName: 'span' }],
      },
      {
        origin: 'authored',
        tagName: 'footer',
      },
    ])
    expect(result.classReferences).toMatchObject([
      { kind: 'static', name: 'card' },
      { kind: 'static', name: 'label' },
      { kind: 'static', name: 'footer' },
    ])
  })

  it('preserves original template locations and component ownership', async () => {
    const document = createDocument('\n  <div class="card label" />')
    const source = createSourceLocationResolver(document)

    const result = await getAnalyzer().analyze(document, reference)

    expect(result.classReferences).toEqual([
      {
        kind: 'static',
        name: 'card',
        location: source(15, 19),
        component: reference.component,
      },
      {
        kind: 'static',
        name: 'label',
        location: source(20, 25),
        component: reference.component,
      },
    ])
    expect(result.elements?.[0]?.location).toEqual(source(3, document.content.length))
  })

  it('preserves Vue directive handling without evaluating expressions', async () => {
    const document = createDocument(
      '<div class="card" :class="dangerous()" ' +
        'v-if="dangerous()" @click="dangerous()">{{ dangerous() }}</div>',
    )

    const result = await getAnalyzer().analyze(document, reference)

    expect(result.status).toBe('complete')
    expect(result.classReferences).toMatchObject([
      { kind: 'static', name: 'card', component: reference.component },
      {
        kind: 'unresolved',
        expression: 'dangerous()',
        component: reference.component,
      },
    ])
    expect(result.elements?.[0]?.attributes).toMatchObject([{ name: 'class', value: 'card' }])
  })

  it('maps decoded class names to their authored source ranges', async () => {
    const document = createDocument('<div class="card&#45;active" />')

    const result = await getAnalyzer().analyze(document, reference)

    expect(result.status).toBe('complete')
    expect(result.classReferences).toMatchObject([
      {
        kind: 'static',
        name: 'card-active',
        component: reference.component,
      },
    ])

    const range = result.classReferences[0]?.location.range

    expect(document.content.slice(range?.start.offset, range?.end.offset)).toBe('card&#45;active')
  })

  it('preserves equivalent inline and external class membership evidence', async () => {
    const markup =
      '<div class="card&#45;base" :class="{ active: visible }">' +
      '<MyCard class="wrapper" />' +
      '<span class="label" v-bind="attributes" />' +
      '</div>'

    const document = createDocument(markup)
    const external = await getAnalyzer().analyze(document, reference)
    const inline = await vueAdapter.analyze({
      uri: component.uri,
      languageId: 'vue',
      content: `<template>${markup}</template>`,
    })

    expect(external.status).toBe('complete')
    expect(inline.status).toBe('complete')

    const externalElement = external.elements?.[0]
    const inlineElement = inline.elements?.[0]

    expect(externalElement?.classEvidence).toEqual({
      established: ['card-base'],
      possible: ['active'],
      complete: true,
    })
    expect(externalElement?.classEvidence).toEqual(inlineElement?.classEvidence)
    expect(externalElement?.structure).toBe('template')
    expect(inlineElement?.structure).toBe('template')

    expect(externalElement?.children).toHaveLength(2)
    expect(inlineElement?.children).toHaveLength(2)

    expect(externalElement?.children.map((element) => element.classEvidence)).toEqual(
      inlineElement?.children.map((element) => element.classEvidence),
    )

    expect(externalElement?.component).toEqual(reference.component)
    expect(externalElement?.location?.uri).toBe(document.uri)
    expect(inlineElement?.location?.uri).toBe(component.uri)

    const externalReference = external.classReferences.find(
      (candidate) => candidate.kind === 'static' && candidate.name === 'card-base',
    )

    expect(externalReference).toBeDefined()

    const range = externalReference?.location.range

    expect(markup.slice(range?.start.offset, range?.end.offset)).toBe('card&#45;base')
  })

  it('supports empty external templates', async () => {
    const document = createDocument('')

    const result = await getAnalyzer().analyze(document, reference)

    expect(result).toEqual({
      documentUri: document.uri,
      status: 'complete',
      diagnostics: [],
      elements: [],
      inlineStyles: [],
      classReferences: [],
    })
  })

  it('supports explicitly declared HTML template languages', async () => {
    const result = await getAnalyzer().analyze(createDocument('<div class="card" />'), {
      ...reference,
      languageId: 'html',
    })

    expect(result.status).toBe('complete')
    expect(result.classReferences).toHaveLength(1)
  })

  it('rejects unsupported external document languages', async () => {
    const document = createDocument('div.card', 'pug')

    const result = await getAnalyzer().analyze(document, reference)

    expect(result.status).toBe('failed')
    expect(result.classReferences).toEqual([])
    expect(result).not.toHaveProperty('elements')
    expect(result.diagnostics).toMatchObject([
      {
        code: 'vue-template-language-unsupported',
        severity: 'error',
        location: reference.location,
      },
    ])
  })

  it('rejects unsupported declared template languages', async () => {
    const result = await getAnalyzer().analyze(createDocument('<div class="card" />'), {
      ...reference,
      languageId: 'pug',
    })

    expect(result.status).toBe('failed')
    expect(result.classReferences).toEqual([])
    expect(result.diagnostics).toMatchObject([{ code: 'vue-template-language-unsupported' }])
  })

  it('preserves recoverable findings from malformed templates', async () => {
    const document = createDocument('<div class="card">')

    const result = await getAnalyzer().analyze(document, reference)

    expect(result.status).toBe('partial')
    expect(result.classReferences).toMatchObject([{ kind: 'static', name: 'card' }])
    expect(result.diagnostics).toMatchObject([
      {
        code: 'vue-parse-error',
        severity: 'error',
        location: { uri: document.uri },
      },
    ])
  })

  it('preserves independent ownership for shared external templates', async () => {
    const document = createDocument('<div class="card" />')
    const badge = {
      ...component,
      uri: 'file:///project/Badge.vue',
    }

    const owner = createSourceLocationResolver(badge)(0, badge.content.length)

    const first = await getAnalyzer().analyze(document, reference)
    const second = await getAnalyzer().analyze(document, {
      ...reference,
      component: owner,
    })

    expect(first.classReferences[0]?.component).toEqual(reference.component)
    expect(second.classReferences[0]?.component).toEqual(owner)
    expect(first.classReferences[0]?.location).toEqual(second.classReferences[0]?.location)
    expect(first.elements).toHaveLength(1)
    expect(second.elements).toHaveLength(1)
    expect(first.elements?.[0]?.component).toEqual(first.classReferences[0]?.component)
    expect(second.elements?.[0]?.component).toEqual(owner)
    expect(first.elements?.[0]?.component).not.toEqual(second.elements?.[0]?.component)

    expect(first.elements?.map((element) => ({ ...element, component: owner }))).toEqual(
      second.elements,
    )
  })

  it('produces consistent findings across repeated analysis', async () => {
    const document = createDocument('<div class="card" />')

    const first = await getAnalyzer().analyze(document, reference)
    const second = await getAnalyzer().analyze(document, reference)

    expect(first.status).toBe('complete')
    expect(second).toEqual(first)
  })
})
