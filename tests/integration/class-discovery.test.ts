import { describe, expect, it } from 'vitest'

import { cssAdapter } from '../../packages/adapter-css/src/index.js'
import { htmlAdapter } from '../../packages/adapter-html/src/index.js'
import { createClassIndex, type ClassIndex } from '../../packages/core/src/index.js'

async function registerCss(index: ClassIndex, uri: string, content: string) {
  const result = await cssAdapter.analyze({
    uri,
    languageId: 'css',
    content,
  })

  expect(result.status).toBe('complete')
  expect(result.diagnostics).toEqual([])

  index.register({
    documentUri: result.documentUri,
    classDefinitions: result.classDefinitions,
    classReferences: [],
  })
}

async function registerHtml(index: ClassIndex, uri: string, body: string) {
  const content = `<!doctype html><html><head><title>Test</title></head><body>${body}</body></html>`

  const result = await htmlAdapter.analyze({
    uri,
    languageId: 'html',
    content,
  })

  expect(result.status).toBe('complete')
  expect(result.diagnostics).toEqual([])

  index.register({
    documentUri: result.documentUri,
    classDefinitions: [],
    classReferences: result.classReferences,
  })

  return content
}

describe('Cross-document class discovery', () => {
  it('connects class definitions and references across CSS and HTML documents', async () => {
    const index = createClassIndex()

    const stylesUri = 'file:///styles.css'
    const themeUri = 'file:///theme.css'
    const htmlUri = 'file:///index.html'
    const aboutUri = 'file:///about.html'

    const styles = '.button, .card { color: red; }'
    const theme = '.button { color: blue; }'

    await registerCss(index, stylesUri, styles)
    await registerCss(index, themeUri, theme)

    const html = await registerHtml(
      index,
      htmlUri,
      '<button class="button card missing">Hello</button>',
    )

    const about = await registerHtml(index, aboutUri, '<button class="button">About</button>')

    const definitions = index.findDefinitions('button')
    const references = index.findReferences('button')

    expect(index.size).toBe(4)

    expect(
      definitions.map(({ location }) => ({
        uri: location.uri,
        text: (location.uri === stylesUri ? styles : theme).slice(
          location.range.start.offset,
          location.range.end.offset,
        ),
      })),
    ).toEqual([
      { uri: stylesUri, text: '.button' },
      { uri: themeUri, text: '.button' },
    ])

    expect(
      references.map(({ location }) => ({
        uri: location.uri,
        text: (location.uri === htmlUri ? html : about).slice(
          location.range.start.offset,
          location.range.end.offset,
        ),
      })),
    ).toEqual([
      { uri: htmlUri, text: 'button' },
      { uri: aboutUri, text: 'button' },
    ])

    const [definition] = definitions
    const [reference] = references

    if (!definition || !reference) {
      throw new Error('Expected class definition and reference')
    }

    expect(index.findRelationshipsForDefinition(definition)).toHaveLength(2)
    expect(index.findRelationshipsForReference(reference)).toHaveLength(2)

    expect(
      index.findRelationshipsForReference(reference).map(({ evidence }) => evidence.kind),
    ).toEqual(['source', 'source'])

    expect(index.findDefinitions('card')).toHaveLength(1)
    expect(index.findReferences('missing')).toHaveLength(1)
    expect(index.findDefinitions('missing')).toEqual([])
  })

  it('connects decoded CSS class names with decoded HTML class references', async () => {
    const index = createClassIndex()

    const css = String.raw`.foo\:bar, .\31 23, .caf\e9, .\1f3a8 { color: red; }`

    await registerCss(index, 'file:///styles.css', css)

    await registerHtml(
      index,
      'file:///index.html',
      '<div class="foo&#58;bar 123 caf&#233; &#x1F3A8; Foo:bar"></div>',
    )

    const names = ['foo:bar', '123', 'café', '🎨']

    expect(
      names.map((name) => ({
        name,
        definitions: index.findDefinitions(name).length,
        references: index.findReferences(name).length,
      })),
    ).toEqual(
      names.map((name) => ({
        name,
        definitions: 1,
        references: 1,
      })),
    )

    expect(index.findReferences('Foo:bar')).toHaveLength(1)
    expect(index.findDefinitions('Foo:bar')).toEqual([])
  })

  it('preserves class relationships without claiming complete selector matches', async () => {
    const index = createClassIndex()
    const content = '.button.disabled { color: red; }'

    await registerCss(index, 'file:///styles.css', content)

    await registerHtml(index, 'file:///index.html', '<button class="button">Hello</button>')

    const [reference] = index.findReferences('button')

    if (!reference) {
      throw new Error('Expected a class reference')
    }

    const relationships = index.findRelationshipsForReference(reference)

    expect(relationships).toHaveLength(1)

    expect(
      relationships.map(({ definition, reference, evidence }) => ({
        name: definition.name,
        reference: reference.name,
        selector: content.slice(
          definition.selectorLocation.range.start.offset,
          definition.selectorLocation.range.end.offset,
        ),
        evidence: evidence.kind,
      })),
    ).toEqual([
      {
        name: 'button',
        reference: 'button',
        selector: '.button.disabled',
        evidence: 'source',
      },
    ])

    expect(index.findReferences('disabled')).toEqual([])
  })

  it('updates cross-document relationships when source documents change', async () => {
    const index = createClassIndex()

    const stylesUri = 'file:///styles.css'
    const htmlUri = 'file:///index.html'

    await registerCss(index, stylesUri, '.button { color: red; }')
    await registerHtml(index, htmlUri, '<button class="button">Hello</button>')

    const [original] = index.findReferences('button')

    if (!original) {
      throw new Error('Expected an original class reference')
    }

    expect(index.findRelationshipsForReference(original)).toHaveLength(1)

    await registerCss(index, stylesUri, '.card { color: blue; }')

    expect(index.findRelationshipsForReference(original)).toEqual([])
    expect(index.findDefinitions('button')).toEqual([])

    await registerHtml(index, htmlUri, '<button class="card">Hello</button>')

    const [replacement] = index.findReferences('card')

    if (!replacement) {
      throw new Error('Expected a replacement class reference')
    }

    expect(index.findReferences('button')).toEqual([])
    expect(index.findRelationshipsForReference(replacement)).toHaveLength(1)
    expect(index.size).toBe(2)

    index.remove(stylesUri)

    expect(index.findRelationshipsForReference(replacement)).toEqual([])
    expect(index.size).toBe(1)
  })
})
