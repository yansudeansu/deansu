import type { SourceDocument, SourceLocation } from '@deansu/contracts'
import { describe, expect, it } from 'vitest'
import { reactAdapter } from '../src/index.js'

async function analyzeElements(content: string) {
  const document: SourceDocument = {
    uri: 'file:///Example.jsx',
    languageId: 'javascriptreact',
    content,
  }

  const result = await reactAdapter.analyze(document)

  expect(result.status).toBe('complete')
  expect(result.diagnostics).toEqual([])

  return result.elements ?? []
}

function readText(content: string, location?: SourceLocation): string | undefined {
  return location
    ? content.slice(location.range.start.offset, location.range.end.offset)
    : undefined
}

describe('React element normalization', () => {
  it('preserves authored parent-child relationships', async () => {
    const elements = await analyzeElements(
      'const view = <main><section><article /></section><footer /></main>',
    )

    expect(elements).toMatchObject([
      {
        tagName: 'main',
        origin: 'authored',
        structure: 'template',
        children: [
          {
            tagName: 'section',
            origin: 'authored',
            structure: 'template',
            children: [
              {
                tagName: 'article',
                origin: 'authored',
                structure: 'template',
                children: [],
              },
            ],
          },
          {
            tagName: 'footer',
            origin: 'authored',
            structure: 'template',
            children: [],
          },
        ],
      },
    ])
  })

  it('preserves authored order across separate JSX expressions', async () => {
    const elements = await analyzeElements(`
const header = <header />
const main = <main />
const footer = <footer />
`)

    expect(elements.map(({ tagName }) => tagName)).toEqual(['header', 'main', 'footer'])
  })

  it('preserves authored element and tag locations', async () => {
    const content = 'const view = <section className="card">🎨</section>'
    const [element] = await analyzeElements(content)

    expect(element).toMatchObject({
      tagName: 'section',
      origin: 'authored',
      structure: 'template',
      attributes: [{ name: 'className', value: 'card' }],
    })

    expect(readText(content, element?.location)).toBe('<section className="card">🎨</section>')

    expect(readText(content, element?.startTagLocation)).toBe('<section className="card">')

    expect(readText(content, element?.endTagLocation)).toBe('</section>')
  })

  it('preserves self-closing elements without fabricating closing tags', async () => {
    const content = 'const view = <Card title="Status" />'
    const [element] = await analyzeElements(content)

    expect(element).toMatchObject({
      tagName: 'Card',
      origin: 'authored',
      structure: 'template',
      children: [],
    })

    expect(readText(content, element?.location)).toBe('<Card title="Status" />')
    expect(readText(content, element?.startTagLocation)).toBe('<Card title="Status" />')
    expect(element).not.toHaveProperty('endTagLocation')
  })

  it('preserves authored names without HTML case normalization', async () => {
    const elements = await analyzeElements(`
const view = <>
  <StatusCard />
  <UI.Card.Header />
  <custom-element />
  <svg:path />
</>
`)

    expect(elements.map(({ tagName }) => tagName)).toEqual([
      'StatusCard',
      'UI.Card.Header',
      'custom-element',
      'svg:path',
    ])
  })

  it('does not fabricate document elements or namespace information', async () => {
    const elements = await analyzeElements('const view = <svg><circle /></svg>')

    expect(elements).toMatchObject([
      {
        tagName: 'svg',
        origin: 'authored',
        structure: 'template',
        children: [
          {
            tagName: 'circle',
            origin: 'authored',
            structure: 'template',
            children: [],
          },
        ],
      },
    ])

    expect(elements[0]).not.toHaveProperty('namespace')
    expect(elements[0]?.children[0]).not.toHaveProperty('namespace')
  })

  it('preserves root fragment children without creating a synthetic element', async () => {
    const elements = await analyzeElements('const view = <><header /><main /><footer /></>')

    expect(elements.map(({ tagName }) => tagName)).toEqual(['header', 'main', 'footer'])
  })

  it('preserves nested fragment children in authored order', async () => {
    const elements = await analyzeElements(
      'const view = <main><header /><><section /><><article /></></><footer /></main>',
    )

    expect(elements).toHaveLength(1)
    expect(elements[0]?.children.map(({ tagName }) => tagName)).toEqual([
      'header',
      'section',
      'article',
      'footer',
    ])
  })

  it('preserves direct JSX children inside expression containers', async () => {
    const elements = await analyzeElements(
      'const view = <main>{<aside />}{<><section /><footer /></>}</main>',
    )

    expect(elements).toHaveLength(1)
    expect(elements[0]?.children.map(({ tagName }) => tagName)).toEqual([
      'aside',
      'section',
      'footer',
    ])
  })

  it('does not establish direct children across conditional expressions', async () => {
    const elements = await analyzeElements(
      'const view = <main>{active ? <section /> : <aside />}{visible && <footer />}</main>',
    )

    expect(elements).toMatchObject([
      { tagName: 'main', children: [] },
      { tagName: 'section', children: [] },
      { tagName: 'aside', children: [] },
      { tagName: 'footer', children: [] },
    ])
  })

  it('does not establish direct children across callback boundaries', async () => {
    const elements = await analyzeElements(
      'const view = <ul>{items.map(item => <li>{item.name}</li>)}</ul>',
    )

    expect(elements).toMatchObject([
      { tagName: 'ul', children: [] },
      { tagName: 'li', children: [] },
    ])
  })

  it('does not treat JSX-valued attributes as direct children', async () => {
    const elements = await analyzeElements('const view = <Card icon={<Icon />}><section /></Card>')

    expect(elements).toMatchObject([
      {
        tagName: 'Card',
        children: [{ tagName: 'section', children: [] }],
      },
      {
        tagName: 'Icon',
        children: [],
      },
    ])
  })

  it('excludes text, comments and non-JSX expressions from element children', async () => {
    const elements = await analyzeElements(
      'const view = <main>Hello{/* comment */}{title}<span />world</main>',
    )

    expect(elements).toHaveLength(1)
    expect(elements[0]?.children.map(({ tagName }) => tagName)).toEqual(['span'])
  })

  it('returns no elements for an empty fragment', async () => {
    expect(await analyzeElements('const view = <></>')).toEqual([])
  })

  it('returns no elements for a document without JSX', async () => {
    expect(await analyzeElements('export const value = 42')).toEqual([])
  })
})
