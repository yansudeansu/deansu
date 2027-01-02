import type {
  FrameworkAnalysisResult,
  MarkupElement,
  SourceDocument,
  SourceLocation,
} from '@deansu/contracts'
import { describe, expect, it } from 'vitest'
import { collectContextualInlineStyles } from '../src/contextual-inline-styles.js'
import type { InlineStyleAnalysis } from '../src/inline-style-analysis.js'
import { createExplanationTargetEvidence } from '../src/contextual-explanation-evidence.js'
import type { DocumentAnalysis } from '../src/document-analysis.js'
import type { ExternalTemplateAnalysis } from '../src/external-template-analysis.js'
import { collectMarkupContexts, collectMarkupTargets } from '../src/markup-context.js'
import { getMarkupContextKey, getMarkupTargetKey } from '../src/markup-context-identity.js'
import { createSourceLocationResolver } from '../src/source.js'
import { createFrameworkResult, createStylingResult } from './fixtures/document-analysis.js'

const document: SourceDocument = {
  uri: 'file:///project/components.ts',
  languageId: 'typescript',
  content: 'Card Badge',
}

const template: SourceDocument = {
  uri: 'file:///project/shared.html',
  languageId: 'html',
  content: '<p>Saved</p>',
}

const stylesheet: SourceDocument = {
  uri: 'file:///project/shared.css',
  languageId: 'css',
  content: 'card',
}

const resolve = createSourceLocationResolver(document)
const card = resolve(0, 4)
const badge = resolve(5, 10)
const templateLocation = createSourceLocationResolver(template)(0, template.content.length)

const element: MarkupElement = {
  origin: 'authored',
  tagName: 'p',
  structure: 'template',
  location: templateLocation,
  attributes: [],
  children: [],
}

function createDocument(
  result: FrameworkAnalysisResult = createFrameworkResult(document),
): Extract<DocumentAnalysis, { kind: 'framework' }> {
  return {
    kind: 'framework',
    document,
    adapterId: 'test-framework',
    result,
  }
}

function createTemplate(component: SourceLocation): ExternalTemplateAnalysis {
  return {
    importerUri: document.uri,
    targetUri: template.uri,
    adapterId: 'test-framework',
    reference: {
      specifier: './shared.html',
      location: component,
      specifierLocation: component,
      component,
    },
    result: {
      documentUri: template.uri,
      status: 'complete',
      diagnostics: [],
      classReferences: [],
      elements: [{ ...element, component }],
    },
  }
}

describe('Markup context collection', () => {
  it('returns no contexts for an empty project', () => {
    expect(collectMarkupContexts([], [])).toEqual([])
  })

  it('ignores standalone styling analyses', () => {
    const analysis: DocumentAnalysis = {
      kind: 'styling',
      document: stylesheet,
      adapterId: 'test-css',
      result: createStylingResult(stylesheet),
    }

    expect(collectMarkupContexts([analysis], [])).toEqual([])
  })

  it('preserves framework analysis and authored element identities', () => {
    const authored: MarkupElement = {
      ...element,
      location: card,
      component: card,
    }
    const elements = [authored]
    const analysis = createDocument({
      ...createFrameworkResult(document),
      elements,
    })

    const contexts = collectMarkupContexts([analysis], [])

    expect(contexts).toEqual([
      {
        kind: 'document',
        documentUri: document.uri,
        ownerUri: document.uri,
        status: 'complete',
        elements,
        analysis,
      },
    ])
    expect(contexts[0]?.analysis).toBe(analysis)
    expect(contexts[0]?.elements).toBe(elements)
    expect(contexts[0]?.elements[0]).toBe(authored)
  })

  it('distinguishes unavailable markup from complete empty markup', () => {
    const unavailable = createDocument()
    const empty = createDocument({
      ...createFrameworkResult(document),
      elements: [],
    })

    const contexts = collectMarkupContexts([unavailable, empty], [])

    expect(contexts.map(({ status }) => status)).toEqual(['unavailable', 'complete'])
    expect(contexts.map(({ elements }) => elements)).toEqual([[], []])
  })

  it('preserves available elements from partial analyses', () => {
    const elements = [element]
    const analysis = createDocument({
      ...createFrameworkResult(document, 'partial'),
      elements,
    })

    const contexts = collectMarkupContexts([analysis], [])

    expect(contexts[0]?.status).toBe('incomplete')
    expect(contexts[0]?.elements).toBe(elements)
  })

  it('does not expose elements from failed analyses', () => {
    const analysis = createDocument({
      ...createFrameworkResult(document, 'failed'),
      elements: [element],
    })

    const contexts = collectMarkupContexts([analysis], [])

    expect(contexts[0]?.status).toBe('unavailable')
    expect(contexts[0]?.elements).toEqual([])
    expect(contexts[0]?.analysis).toBe(analysis)
  })

  it('preserves independent interpretations of a shared external template', () => {
    const first = createTemplate(card)
    const second = createTemplate(badge)

    const contexts = collectMarkupContexts([], [first, second])

    expect(contexts).toHaveLength(2)
    expect(contexts.map(({ kind }) => kind)).toEqual(['external-template', 'external-template'])
    expect(contexts.map(({ documentUri }) => documentUri)).toEqual([template.uri, template.uri])
    expect(contexts.map(({ ownerUri }) => ownerUri)).toEqual([document.uri, document.uri])
    expect(contexts[0]?.analysis).toBe(first)
    expect(contexts[1]?.analysis).toBe(second)
    expect(contexts[0]?.elements[0]?.component).toBe(card)
    expect(contexts[1]?.elements[0]?.component).toBe(badge)
  })

  it('preserves successful template interpretations alongside failed ones', () => {
    const successful = createTemplate(card)
    const failed: ExternalTemplateAnalysis = {
      ...createTemplate(badge),
      result: {
        documentUri: template.uri,
        status: 'failed',
        diagnostics: [],
        classReferences: [],
      },
    }

    const contexts = collectMarkupContexts([], [successful, failed])

    expect(contexts.map(({ status }) => status)).toEqual(['complete', 'unavailable'])
    expect(contexts[0]?.elements).toBe(successful.result.elements)
    expect(contexts[1]?.elements).toEqual([])
    expect(contexts[1]?.analysis).toBe(failed)
  })

  it('returns immutable context collections and descriptors', () => {
    const contexts = collectMarkupContexts([createDocument()], [createTemplate(card)])

    expect(Object.isFrozen(contexts)).toBe(true)
    expect(Object.isFrozen(contexts[0])).toBe(true)
    expect(Object.isFrozen(contexts[1])).toBe(true)
    expect(Object.isFrozen(contexts[0]?.elements)).toBe(true)
  })
})

describe('Markup target traversal', () => {
  function createContext(elements: readonly MarkupElement[]) {
    const context = collectMarkupContexts(
      [
        createDocument({
          ...createFrameworkResult(document),
          elements,
        }),
      ],
      [],
    )[0]

    if (!context) {
      throw new Error('Expected markup context')
    }

    return context
  }

  it('returns no targets for empty markup', () => {
    expect(collectMarkupTargets(createContext([]))).toEqual([])
  })

  it('preserves document order and root-to-element paths', () => {
    const first = { ...element }
    const second = { ...element }
    const section: MarkupElement = {
      ...element,
      tagName: 'section',
      children: [first],
    }
    const article: MarkupElement = {
      ...element,
      tagName: 'article',
      children: [section, second],
    }
    const context = createContext([article])
    const targets = collectMarkupTargets(context)

    expect(targets.map(({ element }) => element)).toEqual([article, section, first, second])
    expect(targets.map(({ path }) => path)).toEqual([
      [article],
      [article, section],
      [article, section, first],
      [article, second],
    ])
    expect(targets.every((target) => target.context === context)).toBe(true)
    expect(targets[2]?.element).toBe(first)
    expect(targets[3]?.element).toBe(second)
  })

  it('keeps independent roots separate', () => {
    const first = { ...element }
    const second = { ...element }
    const targets = collectMarkupTargets(createContext([first, second]))

    expect(targets.map(({ path }) => path)).toEqual([[first], [second]])
    expect(targets[0]?.element).toBe(first)
    expect(targets[1]?.element).toBe(second)
  })

  it('preserves implicit elements without inventing source locations', () => {
    const implicit: MarkupElement = {
      origin: 'implicit',
      tagName: 'body',
      attributes: [],
      children: [element],
    }
    const targets = collectMarkupTargets(createContext([implicit]))

    expect(targets[0]?.element).toBe(implicit)
    expect(targets[0]?.element).not.toHaveProperty('location')
    expect(targets[1]?.path).toEqual([implicit, element])
  })

  it('preserves foreign namespace elements as markup evidence', () => {
    const foreign: MarkupElement = {
      ...element,
      tagName: 'svg',
      namespace: 'http://www.w3.org/2000/svg',
      children: [element],
    }
    const targets = collectMarkupTargets(createContext([foreign]))

    expect(targets[0]?.element).toBe(foreign)
    expect(targets[1]?.path).toEqual([foreign, element])
  })

  it('does not traverse inert template content as document descendants', () => {
    const container: MarkupElement = {
      ...element,
      tagName: 'template',
      templateContent: [element],
    }

    const targets = collectMarkupTargets(createContext([container]))

    expect(targets).toHaveLength(1)
    expect(targets[0]?.element).toBe(container)
  })

  it('returns immutable targets and ancestor paths', () => {
    const targets = collectMarkupTargets(createContext([element]))

    expect(Object.isFrozen(targets)).toBe(true)
    expect(Object.isFrozen(targets[0])).toBe(true)
    expect(Object.isFrozen(targets[0]?.path)).toBe(true)
  })
})

describe('Contextual markup identity', () => {
  it('distinguishes framework interpretations of the same external template reference', () => {
    const template = createTemplate(card)

    function attributed(frameworkId: string): ExternalTemplateAnalysis {
      return {
        ...template,
        adapterId: 'script',
        reference: { ...template.reference, frameworkId },
      }
    }

    const contexts = collectMarkupContexts(
      [],
      [attributed('angular'), attributed('other'), attributed('angular')],
    )

    const contextKeys = contexts.map(getMarkupContextKey)
    const targetKeys = contexts.flatMap(collectMarkupTargets).map(getMarkupTargetKey)

    expect(contextKeys).toHaveLength(3)
    expect(targetKeys).toHaveLength(3)
    expect(new Set(contextKeys).size).toBe(2)
    expect(new Set(targetKeys).size).toBe(2)
    expect(contextKeys[0]).toBe(contextKeys[2])
    expect(targetKeys[0]).toBe(targetKeys[2])
  })

  it('preserves independent framework targets sharing an authored location', () => {
    const elements = [
      { ...element, frameworkId: 'angular' },
      { ...element, frameworkId: 'react' },
    ]

    const analysis = {
      ...createDocument({
        ...createFrameworkResult(document),
        elements,
      }),
      adapterId: 'script',
    }

    const targets = collectMarkupContexts([analysis], []).flatMap(collectMarkupTargets)

    expect(targets.map(({ element }) => element.frameworkId)).toEqual(['angular', 'react'])
    expect(new Set(targets.map(getMarkupTargetKey)).size).toBe(2)
    expect(targets.every(({ context }) => context.analysis.adapterId === 'script')).toBe(true)
  })

  it('preserves document identities across equivalent analyses', () => {
    const contexts = collectMarkupContexts([createDocument(), createDocument()], [])

    expect(contexts).toHaveLength(2)
    expect(new Set(contexts.map(getMarkupContextKey)).size).toBe(1)
  })

  it('distinguishes independent document URIs', () => {
    const first = createDocument()
    const other = { ...document, uri: 'file:///project/other.ts' }
    const second = {
      ...first,
      document: other,
      result: createFrameworkResult(other),
    }

    const contexts = collectMarkupContexts([first, second], [])

    expect(new Set(contexts.map(getMarkupContextKey)).size).toBe(2)
  })

  it('distinguishes owners of a shared external template', () => {
    const contexts = collectMarkupContexts([], [createTemplate(card), createTemplate(badge)])

    expect(new Set(contexts.map(getMarkupContextKey)).size).toBe(2)
  })

  it('preserves equivalent external template identities', () => {
    const contexts = collectMarkupContexts([], [createTemplate(card), createTemplate(card)])

    expect(new Set(contexts.map(getMarkupContextKey)).size).toBe(1)
  })

  it('distinguishes separate references from the same component', () => {
    const first = createTemplate(card)
    const second = {
      ...first,
      reference: {
        ...first.reference,
        location: badge,
        specifierLocation: badge,
      },
    }

    const contexts = collectMarkupContexts([], [first, second])

    expect(new Set(contexts.map(getMarkupContextKey)).size).toBe(2)
  })

  it('distinguishes standalone and contextual template interpretations', () => {
    const analysis: DocumentAnalysis = {
      kind: 'framework',
      document: template,
      adapterId: 'test-framework',
      result: createFrameworkResult(template),
    }

    const contexts = collectMarkupContexts([analysis], [createTemplate(card)])

    expect(new Set(contexts.map(getMarkupContextKey)).size).toBe(2)
  })

  it('preserves equivalent target identities across snapshots', () => {
    const contexts = collectMarkupContexts([], [createTemplate(card), createTemplate(card)])

    const keys = contexts.flatMap((context) =>
      collectMarkupTargets(context).map(getMarkupTargetKey),
    )

    expect(keys).toHaveLength(2)
    expect(new Set(keys).size).toBe(1)
  })

  it('distinguishes the same element under different component owners', () => {
    const contexts = collectMarkupContexts([], [createTemplate(card), createTemplate(badge)])

    const keys = contexts.flatMap((context) =>
      collectMarkupTargets(context).map(getMarkupTargetKey),
    )

    expect(keys).toHaveLength(2)
    expect(new Set(keys).size).toBe(2)
  })

  it('distinguishes elements sharing an authored source location', () => {
    const contexts = collectMarkupContexts(
      [
        createDocument({
          ...createFrameworkResult(document),
          elements: [{ ...element }, { ...element }],
        }),
      ],
      [],
    )

    const keys = contexts.flatMap((context) =>
      collectMarkupTargets(context).map(getMarkupTargetKey),
    )

    expect(keys).toHaveLength(2)
    expect(new Set(keys).size).toBe(2)
  })

  it('distinguishes implicit elements without source locations', () => {
    const implicit: MarkupElement = {
      origin: 'implicit',
      tagName: 'body',
      attributes: [],
      children: [],
    }

    const contexts = collectMarkupContexts(
      [
        createDocument({
          ...createFrameworkResult(document),
          elements: [{ ...implicit }, { ...implicit }],
        }),
      ],
      [],
    )

    const targets = contexts.flatMap(collectMarkupTargets)

    expect(new Set(targets.map(getMarkupTargetKey)).size).toBe(2)
    expect(targets.every(({ element }) => !('location' in element))).toBe(true)
  })

  it('preserves target identities when context ordering changes', () => {
    const first = createTemplate(card)
    const second = createTemplate(badge)

    function keys(templates: readonly ExternalTemplateAnalysis[]) {
      return collectMarkupContexts([], templates)
        .flatMap(collectMarkupTargets)
        .map(getMarkupTargetKey)
        .sort()
    }

    expect(keys([first, second])).toEqual(keys([second, first]))
  })
})

describe('Contextual explanation framework provenance', () => {
  it.each(['angular', 'react'])(
    'preserves %s semantics independently of adapter registration',
    (frameworkId) => {
      const analysis = {
        ...createDocument({
          ...createFrameworkResult(document),
          elements: [{ ...element, frameworkId }],
        }),
        adapterId: 'script',
      }

      const [target] = collectMarkupContexts([analysis], []).flatMap(collectMarkupTargets)

      if (!target) {
        throw new Error('Expected markup target')
      }

      const evidence = createExplanationTargetEvidence(target)

      expect(evidence.markup).toMatchObject({
        adapterId: 'script',
        frameworkId,
      })
      expect(Object.isFrozen(evidence.markup)).toBe(true)
    },
  )

  it('retains external template provenance when element attribution is absent', () => {
    const template = createTemplate(card)
    const analysis: ExternalTemplateAnalysis = {
      ...template,
      adapterId: 'script',
      reference: { ...template.reference, frameworkId: 'angular' },
    }

    const [target] = collectMarkupContexts([], [analysis]).flatMap(collectMarkupTargets)

    if (!target) {
      throw new Error('Expected markup target')
    }

    expect(createExplanationTargetEvidence(target).markup).toMatchObject({
      adapterId: 'script',
      frameworkId: 'angular',
    })
  })

  it('preserves standalone evidence without inventing provenance', () => {
    const analysis = createDocument({
      ...createFrameworkResult(document),
      elements: [element],
    })

    const [target] = collectMarkupContexts([analysis], []).flatMap(collectMarkupTargets)

    if (!target) {
      throw new Error('Expected markup target')
    }

    const evidence = createExplanationTargetEvidence(target)

    expect(evidence.markup).toMatchObject({ adapterId: 'test-framework' })
    expect(evidence.markup).not.toHaveProperty('frameworkId')
  })
})

describe('Contextual inline style framework provenance', () => {
  function createInlineStyle(frameworkId?: string): InlineStyleAnalysis {
    if (element.origin !== 'authored' || element.location === undefined) {
      throw new Error('Expected authored markup element location')
    }

    const location = {
      ...element.location,
      uri: document.uri,
    }

    return {
      finding: {
        location,
        element: location,
        entries: [],
        ...(frameworkId === undefined ? {} : { frameworkId }),
      },
      adapterId: 'test-css',
      status: 'complete',
      declarations: [],
    }
  }

  function createInlineTargets(
    styles: readonly InlineStyleAnalysis[],
    frameworkIds: readonly (string | undefined)[],
  ) {
    if (element.origin !== 'authored' || element.location === undefined) {
      throw new Error('Expected authored markup element location')
    }

    const authoredElement = {
      ...element,
      location: {
        ...element.location,
        uri: document.uri,
      },
    }

    const analysis = {
      ...createDocument({
        ...createFrameworkResult(document),
        elements: frameworkIds.map((frameworkId) => ({
          ...authoredElement,
          ...(frameworkId === undefined ? {} : { frameworkId }),
        })),
        inlineStyles: styles.map(({ finding }) => finding),
      }),
      adapterId: 'script',
    }

    return collectMarkupContexts([analysis], []).flatMap(collectMarkupTargets)
  }

  it('associates identical authored locations independently by framework', () => {
    const angular = createInlineStyle('angular')
    const react = createInlineStyle('react')
    const neutral = createInlineStyle()
    const styles = [angular, react, neutral]

    const targets = createInlineTargets(styles, ['angular', 'react', undefined])

    expect(targets).toHaveLength(3)

    for (const [index, target] of targets.entries()) {
      const associations = collectContextualInlineStyles({ inlineStyles: styles }, target)

      expect(associations).toHaveLength(1)
      expect(associations[0]?.analysis).toBe(styles[index])
      expect(Object.isFrozen(associations)).toBe(true)
      expect(Object.isFrozen(associations[0])).toBe(true)
    }
  })

  it('does not substitute another framework interpretation when one is missing', () => {
    const angular = createInlineStyle('angular')
    const react = createInlineStyle('react')

    const [target] = createInlineTargets([angular], ['angular'])

    if (!target) {
      throw new Error('Expected markup target')
    }

    const associations = collectContextualInlineStyles({ inlineStyles: [react] }, target)

    expect(associations).toHaveLength(1)
    expect(associations[0]?.analysis).toMatchObject({
      finding: angular.finding,
      adapterId: null,
      status: 'unsupported',
      declarations: [],
    })
  })

  it('does not associate another framework authored finding with the target', () => {
    const react = createInlineStyle('react')
    const [target] = createInlineTargets([react], ['angular'])

    if (!target) {
      throw new Error('Expected markup target')
    }

    expect(collectContextualInlineStyles({ inlineStyles: [react] }, target)).toEqual([])
  })

  it('preserves uncertainty for duplicate interpretations within one framework', () => {
    const angular = createInlineStyle('angular')
    const duplicate = createInlineStyle('angular')
    const [target] = createInlineTargets([angular], ['angular'])

    if (!target) {
      throw new Error('Expected markup target')
    }

    const associations = collectContextualInlineStyles(
      { inlineStyles: [angular, duplicate] },
      target,
    )

    expect(associations).toHaveLength(1)
    expect(associations[0]?.analysis.status).toBe('unsupported')
    expect(associations[0]?.analysis.adapterId).toBeNull()
  })
})
