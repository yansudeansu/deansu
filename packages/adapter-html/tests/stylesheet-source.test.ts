import type {
  MarkupAttribute,
  MarkupElement,
  SourceDocument,
  SourceLocation,
} from '@deansu/contracts'
import { describe, expect, it } from 'vitest'
import { normalizeElements } from '../src/element.js'
import { extractExternalStyleReferences } from '../src/external-style.js'
import { createHtmlAdapter } from '../src/index.js'
import { parseHtmlDocument } from '../src/parser.js'
import { createHtmlSourceReader } from '../src/source.js'
import { extractStylesheetApplicability } from '../src/stylesheet-applicability.js'
import { extractDocumentBaseResolutionLimitation } from '../src/stylesheet-resolution.js'

async function analyze(content: string) {
  const document: SourceDocument = {
    uri: 'file:///index.html',
    languageId: 'html',
    content,
  }

  return createHtmlAdapter({ mode: 'fragment' }).analyze(document)
}

function readText(content: string, location?: SourceLocation) {
  return location
    ? content.slice(location.range.start.offset, location.range.end.offset)
    : undefined
}

describe('HTML stylesheet source verification', () => {
  it('reports stylesheet links without an href attribute', async () => {
    const content = '<link rel="stylesheet">'
    const result = await analyze(content)

    expect(result.status).toBe('partial')
    expect(result.externalStyleReferences).toEqual([])

    const diagnostic = result.diagnostics.find(
      (entry) => entry.code === 'html-stylesheet-href-missing',
    )

    expect(diagnostic).toMatchObject({
      severity: 'warning',
      source: 'html',
    })
    expect(readText(content, diagnostic?.location)).toBe(content)
  })

  it('reports stylesheet href attributes without authored value ranges', async () => {
    const content = '<link rel="stylesheet" href>'
    const result = await analyze(content)

    expect(result.status).toBe('partial')
    expect(result.externalStyleReferences).toEqual([])

    const diagnostic = result.diagnostics.find(
      (entry) => entry.code === 'html-stylesheet-location-unavailable',
    )

    expect(diagnostic).toMatchObject({
      severity: 'warning',
      source: 'html',
    })
    expect(readText(content, diagnostic?.location)).toBe('href')
  })

  it('preserves explicitly empty href values and their source ranges', async () => {
    const content = '<link rel="stylesheet" href="">'
    const result = await analyze(content)

    expect(result.externalStyleReferences).toHaveLength(1)

    const reference = result.externalStyleReferences?.[0]

    expect(reference?.specifier).toBe('')
    expect(reference?.specifierLocation).toBeDefined()
    expect(readText(content, reference?.specifierLocation)).toBe('')
    expect(reference?.resolutionLimitation).toBeDefined()
  })

  it('preserves the first authored href attribute and its source location', async () => {
    const content = '<link rel="stylesheet" href="./first.css" href="./second.css">'
    const result = await analyze(content)

    expect(result.status).toBe('partial')
    expect(result.externalStyleReferences).toHaveLength(1)

    const reference = result.externalStyleReferences?.[0]

    expect(reference?.specifier).toBe('./first.css')
    expect(readText(content, reference?.specifierLocation)).toBe('./first.css')
  })

  it('preserves an unsupported first href despite a supported duplicate', async () => {
    const content = '<link rel="stylesheet" href="https://example.com/a.css" href="./local.css">'
    const result = await analyze(content)

    expect(result.externalStyleReferences).toHaveLength(1)

    const reference = result.externalStyleReferences?.[0]

    expect(reference?.specifier).toBe('https://example.com/a.css')
    expect(reference?.resolutionLimitation).toBeDefined()
    expect(readText(content, reference?.resolutionLimitation?.location)).toBe(
      'https://example.com/a.css',
    )
  })

  it('recognizes the first authored stylesheet relationship', async () => {
    const result = await analyze('<link rel="stylesheet" rel="preload" href="./card.css">')

    expect(result.status).toBe('partial')
    expect(result.externalStyleReferences).toMatchObject([{ specifier: './card.css' }])
  })

  it('does not promote a duplicate rel attribute into a stylesheet relationship', async () => {
    const result = await analyze('<link rel="preload" rel="stylesheet" href="./card.css">')

    expect(result.status).toBe('partial')
    expect(result.externalStyleReferences).toEqual([])
  })

  it('preserves decoded relationship tokens and authored URL evidence', async () => {
    const content = '<link rel="style&#115;heet" href="./a&amp;b.css">'
    const result = await analyze(content)

    expect(result.diagnostics).toEqual([])
    expect(result.externalStyleReferences).toHaveLength(1)

    const reference = result.externalStyleReferences?.[0]

    expect(reference?.specifier).toBe('./a&b.css')
    expect(readText(content, reference?.specifierLocation)).toBe('./a&amp;b.css')
  })

  it.each(['<link rel="preload">', '<link rel="icon" href>', '<link>'])(
    'does not report stylesheet diagnostics for unrelated links: %s',
    async (content) => {
      const result = await analyze(content)

      expect(result.externalStyleReferences).toEqual([])
      expect(result.diagnostics).toEqual([])
    },
  )

  it('continues discovering valid references after malformed stylesheet links', async () => {
    const result = await analyze(
      '<link rel="stylesheet">' + '<link rel="stylesheet" href="./card.css">',
    )

    expect(result.status).toBe('partial')
    expect(result.diagnostics).toMatchObject([{ code: 'html-stylesheet-href-missing' }])
    expect(result.externalStyleReferences).toMatchObject([{ specifier: './card.css' }])
  })
})

describe('extractExternalStyleReferences source verification', () => {
  function createFixture(content = '<link rel="stylesheet" href="./card.css">') {
    const document: SourceDocument = {
      uri: 'file:///index.html',
      languageId: 'html',
      content,
    }

    const { root } = parseHtmlDocument(document, 'fragment')

    if (!root) {
      throw new Error('Expected a parsed HTML tree')
    }

    const source = createHtmlSourceReader(document)
    const elements = normalizeElements(root, source)
    const [element] = elements

    if (!element || element.origin !== 'authored') {
      throw new Error('Expected an authored stylesheet element')
    }

    return { source, elements, element }
  }

  function replaceAttribute(
    element: MarkupElement,
    name: string,
    replace: (attribute: MarkupAttribute) => MarkupAttribute,
  ): MarkupElement {
    return {
      ...element,
      attributes: element.attributes.map((attribute) =>
        attribute.name === name ? replace(attribute) : attribute,
      ),
    }
  }

  it.each([
    {
      name: 'rel',
      value: 'alternate stylesheet',
    },
    {
      name: 'href',
      value: './different.css',
    },
  ])('rejects inconsistent normalized $name values', ({ name, value }) => {
    const { source, element } = createFixture()

    const attribute = element.attributes.find((candidate) => candidate.name === name)

    expect(attribute?.valueLocation).toBeDefined()

    const modified = replaceAttribute(element, name, (original) => ({
      ...original,
      value,
    }))

    const result = extractExternalStyleReferences([modified], source)

    expect(result.externalStyleReferences).toEqual([])
    expect(result.diagnostics).toEqual([
      {
        code: 'html-stylesheet-source-mismatch',
        severity: 'warning',
        message: `Unable to map the normalized stylesheet ${name} value to its original source`,
        source: 'html',
        location: attribute?.valueLocation,
      },
    ])
  })

  it.each(['rel', 'href'])('reports unavailable %s value locations', (name) => {
    const { source, element } = createFixture()

    const attribute = element.attributes.find((candidate) => candidate.name === name)

    expect(attribute?.location).toBeDefined()

    const modified = replaceAttribute(element, name, (original) => ({
      name: original.name,
      value: original.value,
      ...(original.location ? { location: original.location } : {}),
    }))

    const result = extractExternalStyleReferences([modified], source)

    expect(result.externalStyleReferences).toEqual([])
    expect(result.diagnostics).toEqual([
      {
        code: 'html-stylesheet-location-unavailable',
        severity: 'warning',
        message: `Unable to locate the original stylesheet ${name} attribute value`,
        source: 'html',
        location: attribute?.location,
      },
    ])
  })

  it.each(['rel', 'href'])(
    'falls back to the element location when %s source evidence is unavailable',
    (name) => {
      const { source, element } = createFixture()

      const modified = replaceAttribute(element, name, (original) => ({
        name: original.name,
        value: original.value,
      }))

      const result = extractExternalStyleReferences([modified], source)

      expect(result.externalStyleReferences).toEqual([])
      expect(result.diagnostics).toEqual([
        {
          code: 'html-stylesheet-location-unavailable',
          severity: 'warning',
          message: `Unable to locate the original stylesheet ${name} attribute value`,
          source: 'html',
          location: element.location,
        },
      ])
    },
  )

  it('continues discovery after rejecting inconsistent source evidence', () => {
    const { source, elements, element } = createFixture(
      '<link rel="stylesheet" href="./first.css">' + '<link rel="stylesheet" href="./second.css">',
    )

    const modified = replaceAttribute(element, 'href', (attribute) => ({
      ...attribute,
      value: './different.css',
    }))

    const result = extractExternalStyleReferences([modified, ...elements.slice(1)], source)

    expect(result.diagnostics).toMatchObject([{ code: 'html-stylesheet-source-mismatch' }])
    expect(result.externalStyleReferences).toMatchObject([{ specifier: './second.css' }])
  })

  it('accepts correctly mapped encoded relationship and specifier values', () => {
    const content = '<link rel="style&#115;heet" href="./a&amp;b.css">'
    const { source, elements } = createFixture(content)

    const result = extractExternalStyleReferences(elements, source)

    expect(result.diagnostics).toEqual([])
    expect(result.externalStyleReferences).toHaveLength(1)

    const reference = result.externalStyleReferences[0]

    expect(reference?.specifier).toBe('./a&b.css')
    expect(readText(content, reference?.specifierLocation)).toBe('./a&amp;b.css')
  })

  it('ignores implicit stylesheet elements without authored locations', () => {
    const { source, element } = createFixture()

    const implicit: MarkupElement = {
      tagName: element.tagName,
      namespace: 'http://www.w3.org/1999/xhtml',
      origin: 'implicit',
      attributes: element.attributes,
      children: [],
    }

    const result = extractExternalStyleReferences([implicit], source)

    expect(result.externalStyleReferences).toEqual([])
    expect(result.diagnostics).toEqual([])
  })
})

describe('stylesheet limitation source fallbacks', () => {
  function createFixture(content: string) {
    const document: SourceDocument = {
      uri: 'file:///index.html',
      languageId: 'html',
      content,
    }

    const { root } = parseHtmlDocument(document, 'fragment')

    if (!root) {
      throw new Error('Expected a parsed HTML tree')
    }

    const source = createHtmlSourceReader(document)
    const [element] = normalizeElements(root, source)

    if (!element || element.origin !== 'authored') {
      throw new Error('Expected an authored HTML element')
    }

    return { source, element }
  }

  function withoutAttributeLocations(element: MarkupElement, name: string): MarkupElement {
    return {
      ...element,
      attributes: element.attributes.map((attribute) =>
        attribute.name === name ? { name: attribute.name, value: attribute.value } : attribute,
      ),
    }
  }

  it('preserves inert template evidence without an opening tag location', () => {
    const { element } = createFixture('<template><style>.card { color: red; }</style></template>')

    const stylesheet = element.templateContent?.[0]

    if (!stylesheet) {
      throw new Error('Expected an embedded stylesheet')
    }

    const { startTagLocation, ...template } = element

    expect(startTagLocation).toBeDefined()

    const result = extractStylesheetApplicability(stylesheet, [template])

    expect(result.limitations).toEqual([
      {
        kind: 'inert',
        reason: 'The stylesheet is authored within inert HTML template content.',
        location: element.location,
      },
    ])
  })

  it.each(['', ' shadowrootmode="open"'])(
    'does not fabricate source evidence for implicit template ancestry: %s',
    (attributes) => {
      const { element } = createFixture(
        `<template${attributes}><style media="print">.card { color: red; }</style></template>`,
      )

      const stylesheet = element.templateContent?.[0]

      if (!stylesheet) {
        throw new Error('Expected an embedded stylesheet')
      }

      const template: MarkupElement = {
        origin: 'implicit',
        tagName: element.tagName,
        ...(element.namespace !== undefined ? { namespace: element.namespace } : {}),
        attributes: element.attributes.map((attribute) => ({
          name: attribute.name,
          value: attribute.value,
        })),
        children: element.children,
        templateContent: element.templateContent,
      }

      const result = extractStylesheetApplicability(stylesheet, [template])

      expect(result.limitations).toEqual([])

      expect(result.conditions).toEqual([
        {
          kind: 'media',
          text: 'print',
          mediaType: 'print',
          location: expect.any(Object),
        },
      ])
    },
  )

  it('preserves base URL limitations without an attribute location', () => {
    const { element } = createFixture('<base href="./assets/">')

    const modified = withoutAttributeLocations(element, 'href')

    expect(extractDocumentBaseResolutionLimitation([modified])).toEqual({
      reason: 'Resource resolution with an authored HTML base URL is unsupported.',
      location: element.location,
    })
  })

  it.each(['open', 'closed'])(
    'preserves unsupported declarative shadow DOM evidence for %s mode without attribute locations',
    (mode) => {
      const { element } = createFixture(
        `<template shadowrootmode="${mode}"><style>.card { color: red; }</style></template>`,
      )

      const stylesheet = element.templateContent?.[0]

      if (!stylesheet) {
        throw new Error('Expected an embedded stylesheet')
      }

      const template = withoutAttributeLocations(element, 'shadowrootmode')

      const result = extractStylesheetApplicability(stylesheet, [template])

      expect(result.limitations).toEqual([
        {
          kind: 'unsupported',
          reason: 'Stylesheet applicability within declarative shadow DOM is not established.',
          location: element.startTagLocation,
        },
      ])
    },
  )

  it('preserves declarative shadow DOM evidence using the full template location', () => {
    const { element } = createFixture(
      '<template shadowrootmode="open"><style>.card { color: red; }</style></template>',
    )

    const stylesheet = element.templateContent?.[0]

    if (!stylesheet) {
      throw new Error('Expected an embedded stylesheet')
    }

    const { startTagLocation, ...template } = element

    expect(startTagLocation).toBeDefined()

    const modified = withoutAttributeLocations(template, 'shadowrootmode')

    const result = extractStylesheetApplicability(stylesheet, [modified])

    expect(result.limitations).toEqual([
      {
        kind: 'unsupported',
        reason: 'Stylesheet applicability within declarative shadow DOM is not established.',
        location: element.location,
      },
    ])
  })

  it('preserves unsupported stylesheet type limitations without attribute locations', () => {
    const { source, element } = createFixture(
      '<link rel="stylesheet" href="./card.css" type="text/plain">',
    )

    const modified = withoutAttributeLocations(element, 'type')

    const result = extractExternalStyleReferences([modified], source)

    expect(result.diagnostics).toEqual([])
    expect(result.externalStyleReferences).toHaveLength(1)

    expect(result.externalStyleReferences[0]?.resolutionLimitation).toEqual({
      reason: 'The authored stylesheet type is unsupported.',
      location: element.startTagLocation,
    })
  })

  it('preserves unsupported stylesheet type limitations using the full element location', () => {
    const { source, element } = createFixture(
      '<link rel="stylesheet" href="./card.css" type="text/plain">',
    )

    const { startTagLocation, ...link } = element

    expect(startTagLocation).toBeDefined()

    const modified = withoutAttributeLocations(link, 'type')

    const result = extractExternalStyleReferences([modified], source)

    expect(result.diagnostics).toEqual([])
    expect(result.externalStyleReferences).toHaveLength(1)

    expect(result.externalStyleReferences[0]?.resolutionLimitation).toEqual({
      reason: 'The authored stylesheet type is unsupported.',
      location: element.location,
    })
  })
})
