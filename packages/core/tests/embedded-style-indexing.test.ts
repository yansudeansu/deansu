import type { FrameworkAdapter, SourceDocument, StylingAdapter } from '@deansu/contracts'
import { describe, expect, it, vi } from 'vitest'
import {
  collectAnalysisFindings,
  createAdapterRegistry,
  createDocumentAnalysisIndex,
  createSourceLocationResolver,
} from '../src/index.js'
import { createFrameworkResult, createStylingResult } from './fixtures/document-analysis.js'

const component = {
  uri: 'file:///Card.vue',
  languageId: 'vue',
  content: 'card\ncard\nlabel',
} satisfies SourceDocument

function createFixture() {
  const styling = {
    id: 'test-css',
    kind: 'styling',
    supportedLanguageIds: ['css'],
    analyze: vi.fn<StylingAdapter['analyze']>(createStylingResult),
  } satisfies StylingAdapter

  const framework = {
    id: 'test-vue',
    kind: 'framework',
    supportedLanguageIds: ['vue'],
    analyze: vi.fn<FrameworkAdapter['analyze']>((document) => {
      const resolve = createSourceLocationResolver(document)
      const owner = resolve(0, document.content.length)
      const [reference = '', ...styles] = document.content.split('\n')
      let offset = reference.length + 1

      return {
        ...createFrameworkResult(document),
        classReferences: [
          {
            kind: 'static',
            name: reference,
            location: resolve(0, reference.length),
            component: owner,
          },
        ],
        styleBlocks: styles.map((content) => {
          const location = resolve(offset, offset + content.length)

          offset += content.length + 1

          return {
            languageId: 'css',
            location,
            scopes: [{ kind: 'component', owner }],
          }
        }),
      }
    }),
  } satisfies FrameworkAdapter

  const index = createDocumentAnalysisIndex({
    embeddedStyles: {
      registry: createAdapterRegistry([framework, styling]),
    },
  })

  return { index, framework, styling }
}

describe('Embedded stylesheet indexing', () => {
  it('aggregates framework and styling findings under one document identity', async () => {
    const { index, framework } = createFixture()

    await index.update(component, framework)

    expect(index.size).toBe(1)
    expect(index.classIndex.size).toBe(1)
    expect(index.customPropertyIndex.size).toBe(1)
    expect(index.listEmbeddedStyles(component.uri)).toHaveLength(2)
    expect(index.listEmbeddedStyles()).toHaveLength(2)
    expect(index.listStyleRules()).toHaveLength(2)

    expect(index.classIndex.get(component.uri)).toMatchObject({
      documentUri: component.uri,
      classDefinitions: [{ name: 'card' }, { name: 'label' }],
      classReferences: [{ name: 'card' }],
    })

    expect(index.customPropertyIndex.get(component.uri)).toMatchObject({
      documentUri: component.uri,
      definitions: [{ name: '--card' }, { name: '--label' }],
      references: [{ name: '--card-dependency' }, { name: '--label-dependency' }],
    })

    const resolve = createSourceLocationResolver(component)

    expect(index.classIndex.findDefinitions('card')[0]?.location).toEqual(resolve(5, 9))

    expect(index.classIndex.findDefinitions('label')[0]?.location).toEqual(resolve(10, 15))
  })

  it('includes embedded findings in shared analysis collection', async () => {
    const { index, framework } = createFixture()

    await index.update(component, framework)

    const findings = collectAnalysisFindings(index)

    expect(findings.styleRules).toHaveLength(2)
    expect(findings.embeddedStyleBlocks).toHaveLength(2)
    expect(findings.classes.definitions).toHaveLength(2)
    expect(findings.classes.references).toHaveLength(1)
    expect(findings.classes.relationships).toHaveLength(1)
    expect(findings.customProperties.definitions).toHaveLength(2)
    expect(findings.customProperties.references).toHaveLength(2)
  })

  it('keeps embedded analysis optional', async () => {
    const { framework, styling } = createFixture()
    const index = createDocumentAnalysisIndex()

    await index.update(component, framework)

    expect(index.listEmbeddedStyles()).toEqual([])
    expect(index.listStyleRules()).toEqual([])
    expect(index.classIndex.findReferences('card')).toHaveLength(1)
    expect(index.classIndex.findDefinitions('card')).toEqual([])
    expect(styling.analyze).not.toHaveBeenCalled()
  })

  it('reuses unchanged component and embedded analyses', async () => {
    const { index, framework, styling } = createFixture()

    await index.update(component, framework)

    const previous = index.get(component.uri)
    const embedded = index.listEmbeddedStyles(component.uri)
    const classes = index.classIndex.get(component.uri)
    const properties = index.customPropertyIndex.get(component.uri)

    expect(await index.update({ ...component }, framework)).toEqual({
      kind: 'unchanged',
      analysis: previous,
    })

    expect(framework.analyze).toHaveBeenCalledTimes(1)
    expect(styling.analyze).toHaveBeenCalledTimes(2)
    expect(index.listEmbeddedStyles(component.uri)).toBe(embedded)
    expect(index.classIndex.get(component.uri)).toBe(classes)
    expect(index.customPropertyIndex.get(component.uri)).toBe(properties)
  })

  it('replaces stale embedded findings when a component changes', async () => {
    const { index, framework } = createFixture()

    await index.update(component, framework)

    await index.update({ ...component, content: 'button\nbutton' }, framework)

    expect(index.size).toBe(1)
    expect(index.listEmbeddedStyles(component.uri)).toHaveLength(1)
    expect(index.listStyleRules()).toHaveLength(1)

    expect(index.classIndex.findDefinitions('card')).toEqual([])
    expect(index.classIndex.findDefinitions('label')).toEqual([])
    expect(index.classIndex.findReferences('card')).toEqual([])
    expect(index.classIndex.findDefinitions('button')).toHaveLength(1)
    expect(index.classIndex.findReferences('button')).toHaveLength(1)

    expect(index.customPropertyIndex.findDefinitions('--card')).toEqual([])
    expect(index.customPropertyIndex.findDefinitions('--label')).toEqual([])
    expect(index.customPropertyIndex.findDefinitions('--button')).toHaveLength(1)
  })

  it('removes styling findings when all embedded blocks disappear', async () => {
    const { index, framework } = createFixture()

    await index.update(component, framework)
    await index.update({ ...component, content: 'card' }, framework)

    expect(index.listEmbeddedStyles(component.uri)).toEqual([])
    expect(index.listStyleRules()).toEqual([])
    expect(index.classIndex.findDefinitions('card')).toEqual([])
    expect(index.classIndex.findReferences('card')).toHaveLength(1)
    expect(index.customPropertyIndex.has(component.uri)).toBe(false)
  })

  it('removes embedded findings when a component is removed', async () => {
    const { index, framework } = createFixture()

    await index.update(component, framework)

    expect(index.remove(component.uri)).toBe(true)
    expect(index.size).toBe(0)
    expect(index.listEmbeddedStyles(component.uri)).toEqual([])
    expect(index.listEmbeddedStyles()).toEqual([])
    expect(index.listStyleRules()).toEqual([])
    expect(index.classIndex.size).toBe(0)
    expect(index.customPropertyIndex.size).toBe(0)
  })

  it('retains successful siblings and retries failed embedded analyses', async () => {
    const { index, framework, styling } = createFixture()

    styling.analyze.mockImplementationOnce((document) => createStylingResult(document, 'failed'))

    await index.update(component, framework)

    expect(index.listEmbeddedStyles().map(({ result }) => result.status)).toEqual([
      'failed',
      'complete',
    ])

    expect(index.classIndex.findDefinitions('card')).toEqual([])
    expect(index.classIndex.findDefinitions('label')).toHaveLength(1)
    expect(index.classIndex.findReferences('card')).toHaveLength(1)
    expect(index.listStyleRules()).toHaveLength(1)
    expect(index.customPropertyIndex.findDefinitions('--card')).toEqual([])
    expect(index.customPropertyIndex.findDefinitions('--label')).toHaveLength(1)

    expect(await index.update(component, framework)).toMatchObject({
      kind: 'updated',
    })

    expect(index.classIndex.findDefinitions('card')).toHaveLength(1)
    expect(index.listStyleRules()).toHaveLength(2)
  })

  it('removes embedded findings after framework analysis fails', async () => {
    const { index, framework } = createFixture()

    await index.update(component, framework)

    framework.analyze.mockImplementationOnce((document) =>
      createFrameworkResult(document, 'failed'),
    )

    await index.update({ ...component, content: 'modified' }, framework)

    expect(index.get(component.uri)?.result.status).toBe('failed')
    expect(index.listEmbeddedStyles()).toEqual([])
    expect(index.listStyleRules()).toEqual([])
    expect(index.classIndex.size).toBe(0)
    expect(index.customPropertyIndex.size).toBe(0)
  })

  it('prevents superseded embedded analysis from publishing stale findings', async () => {
    const { index, framework, styling } = createFixture()
    const started = Promise.withResolvers<undefined>()
    const deferred = Promise.withResolvers<undefined>()

    styling.analyze.mockImplementationOnce((document) => {
      started.resolve(undefined)

      return deferred.promise.then(() => createStylingResult(document))
    })

    const older = index.update(component, framework)

    await started.promise

    expect(index.size).toBe(0)
    expect(index.classIndex.size).toBe(0)
    expect(index.listEmbeddedStyles()).toEqual([])

    const newer = await index.update({ ...component, content: 'button\nbutton' }, framework)

    expect(newer.kind).toBe('updated')

    const committed = index.get(component.uri)

    deferred.resolve(undefined)

    expect(await older).toEqual({ kind: 'superseded' })
    expect(index.get(component.uri)).toBe(committed)
    expect(index.classIndex.findDefinitions('card')).toEqual([])
    expect(index.classIndex.findDefinitions('label')).toEqual([])
    expect(index.classIndex.findDefinitions('button')).toHaveLength(1)
    expect(index.listEmbeddedStyles()).toHaveLength(1)
  })

  it('cancels pending embedded analysis when its component is removed', async () => {
    const { index, framework, styling } = createFixture()
    const started = Promise.withResolvers<undefined>()
    const deferred = Promise.withResolvers<undefined>()

    await index.update(component, framework)

    styling.analyze.mockImplementationOnce((document) => {
      started.resolve(undefined)

      return deferred.promise.then(() => createStylingResult(document))
    })

    const update = index.update({ ...component, content: 'button\nbutton' }, framework)

    await started.promise

    expect(index.classIndex.findDefinitions('card')).toHaveLength(1)
    expect(index.classIndex.findDefinitions('button')).toEqual([])
    expect(index.remove(component.uri)).toBe(true)

    deferred.resolve(undefined)

    expect(await update).toEqual({ kind: 'superseded' })
    expect(index.size).toBe(0)
    expect(index.listEmbeddedStyles()).toEqual([])
    expect(index.listStyleRules()).toEqual([])
    expect(index.classIndex.size).toBe(0)
    expect(index.customPropertyIndex.size).toBe(0)
  })
})
