import type { SourceDocument, SourceLocation } from '@deansu/contracts'
import { describe, expect, it } from 'vitest'
import { reactAdapter } from '../src/index.js'

async function analyzeElements(
  content: string,
  languageId: 'javascriptreact' | 'typescriptreact' = 'javascriptreact',
) {
  const document: SourceDocument = {
    uri: languageId === 'typescriptreact' ? 'file:///Example.tsx' : 'file:///Example.jsx',
    languageId,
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

  it('preserves explicit SVG namespaces without fabricating document elements', async () => {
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

    expect(elements[0]?.namespace).toBe('http://www.w3.org/2000/svg')
    expect(elements[0]?.children[0]?.namespace).toBe('http://www.w3.org/2000/svg')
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

describe('React element class membership', () => {
  it.each([
    ['', [], [], true],
    ['className="card"', ['card'], [], true],
    ['className="card active card"', ['card', 'active'], [], true],
    ['className="card&#32;active"', ['card', 'active'], [], true],
    ['className=""', [], [], true],
    ['className', [], [], true],
    ["className={'card'}", ['card'], [], true],
    ['className={null}', [], [], true],
    ['className={false}', [], [], true],
    ['className={classes}', [], [], false],
    ['className="a" className="b"', ['b'], [], true],
    ['className="a" className={classes}', [], [], false],
    ['className={classes} className="b"', ['b'], [], true],
    ['className="card" {...props}', [], ['card'], false],
    ['{...props} className="card"', [], ['card'], false],
    ['{...props}', [], [], false],
    ['className="card" id={id}', ['card'], [], true],
    ['class="card"', [], ['card'], false],
    ['class="other" className="card"', [], ['card', 'other'], false],
    ['class="a" class="b"', [], ['b'], false],
    ['class="card" class={null}', [], [], false],
    ['class={"card"}', [], ['card'], false],
    ['class={classes}', [], [], false],
    ['class="card" {...props}', [], ['card'], false],
    ['class="card" {...{ class: "other" }}', [], ['other'], false],
    [
      "className={active ? 'card active' : 'card inactive'}",
      ['card'],
      ['active', 'inactive'],
      true,
    ],
    ['className={`card ${variant}`}', ['card'], [], false],
  ] as const)(
    'preserves class membership evidence for %s',
    async (attributes, established, possible, complete) => {
      const [element] = await analyzeElements(`const view = <div ${attributes} />`)

      expect(element?.classEvidence).toEqual({
        established,
        possible,
        complete,
      })
    },
  )

  it.each(['Card', 'UI.Card', 'custom-element'])(
    'does not establish rendered membership for %s',
    async (name) => {
      const [element] = await analyzeElements(`const view = <${name} className="card" />`)

      expect(element?.classEvidence).toEqual({
        established: [],
        possible: [],
        complete: false,
      })
    },
  )

  it('preserves independent membership for nested elements', async () => {
    const [parent] = await analyzeElements(
      'const view = <div className="parent"><span className="child" /></div>',
    )

    expect(parent?.classEvidence).toEqual({
      established: ['parent'],
      possible: [],
      complete: true,
    })

    expect(parent?.children[0]?.classEvidence).toEqual({
      established: ['child'],
      possible: [],
      complete: true,
    })
  })
})

describe('React static spread membership', () => {
  it.each([
    ['className="card" {...{ id: "x" }}', ['card'], [], true],
    ['{...{ className: "card" }}', ['card'], [], true],
    ['className="a" {...{ className: "b" }}', ['b'], [], true],
    ['{...{ className: "a" }} className="b"', ['b'], [], true],
    ['{...{ "className": "card" }}', ['card'], [], true],
    ['{...{ className: "a", className: "b" }}', ['b'], [], true],
    ['className="card" {...{ className: null }}', [], [], true],
    ['className="card" {...{ className: false }}', [], [], true],
    ['className="card" {...{ className: classes }}', [], [], false],
    ['{...{ ...{ className: "card" } }}', ['card'], [], true],
    ['{...{ className: "a", ...{ className: "b" } }}', ['b'], [], true],
    ['{...{ className: "card", ...props }}', [], ['card'], false],
    ['{...{ ...props, className: "card" }}', [], ['card'], false],
    ['{...{ className: "card", [key]: value }}', [], ['card'], false],
    ['{...{ className: "card", class: "other" }}', [], ['card', 'other'], false],
    ['{...{ class: "card" }}', [], ['card'], false],
    ['{...{ class: "a", class: "b" }}', [], ['b'], false],
    ['{...{ ["className"]: "card" }}', ['card'], [], true],
    ['{...{ ["class"]: "card" }}', [], ['card'], false],
    ['className="card" {...{ ["id"]: "x" }}', ['card'], [], true],
    ['className="a" {...{ ["className"]: "b" }}', ['b'], [], true],
    ['{...{ ["className"]: "a", className: "b" }}', ['b'], [], true],
    ['{...{ ["className"]: "card", [key]: value }}', [], ['card'], false],
    ['className="card" {...null}', ['card'], [], true],
    ['className="card" {...false}', ['card'], [], true],
    ['className="card" {...42}', ['card'], [], true],
    ['className="card" {..."text"}', ['card'], [], true],
    ['{...{ get className() { return classes } }}', [], [], false],
    ['{...{ className() {} }}', [], [], false],
  ] as const)(
    'resolves supported spread membership for %s',
    async (attributes, established, possible, complete) => {
      const [element] = await analyzeElements(`const view = <div ${attributes} />`)

      expect(element?.classEvidence).toEqual({
        established,
        possible,
        complete,
      })
    },
  )
})

describe('TSX element class membership', () => {
  it.each([
    'className={"card" as const}',
    'className={"card" satisfies string}',
    'className={("card")!}',
    '{...{ className: "card" } as const}',
    '{...({ className: "card" } satisfies object)}',
    '{...({ className: "card" })!}',
  ])('preserves membership through %s', async (attributes) => {
    const [element] = await analyzeElements(`const view = <div ${attributes} />`, 'typescriptreact')

    expect(element?.classEvidence).toEqual({
      established: ['card'],
      possible: [],
      complete: true,
    })
  })

  it('does not infer membership from asserted types', async () => {
    const [element] = await analyzeElements(
      'const view = <div className={classes as "card"} />',
      'typescriptreact',
    )

    expect(element?.classEvidence).toEqual({
      established: [],
      possible: [],
      complete: false,
    })
  })
})

describe('normalized element identity', () => {
  it.each([
    ['<div />', 'native'],
    ['<Card />', 'component'],
    ['<UI.Card />', 'component'],
    ['<app-card />', 'unknown'],
  ] as const)('classifies %s as %s', async (markup, identity) => {
    const [target] = await analyzeElements('const view = ' + markup)

    expect(target?.identity).toBe(identity)
  })
})

describe('React namespace transitions', () => {
  const html = 'http://www.w3.org/1999/xhtml'
  const svg = 'http://www.w3.org/2000/svg'
  const mathml = 'http://www.w3.org/1998/Math/MathML'

  it('does not assume an HTML namespace for ordinary JSX roots', async () => {
    const [root] = await analyzeElements('const view = <div><span /></div>')

    expect(root?.namespace).toBeUndefined()
    expect(root?.children[0]?.namespace).toBeUndefined()
  })

  it('preserves MathML descendants', async () => {
    const [root] = await analyzeElements('const view = <math><mi /></math>')

    expect(root?.namespace).toBe(mathml)
    expect(root?.children[0]?.namespace).toBe(mathml)
  })

  it('preserves SVG context across nested foreign names', async () => {
    const [root] = await analyzeElements('const view = <svg><math><mi /></math></svg>')

    expect(root?.children[0]?.namespace).toBe(svg)
    expect(root?.children[0]?.children[0]?.namespace).toBe(svg)
  })

  it('preserves MathML context across nested SVG names', async () => {
    const [root] = await analyzeElements('const view = <math><svg><circle /></svg></math>')

    expect(root?.children[0]?.namespace).toBe(mathml)
    expect(root?.children[0]?.children[0]?.namespace).toBe(mathml)
  })

  it('transitions through SVG foreignObject into HTML', async () => {
    const [root] = await analyzeElements(
      'const view = <svg><foreignObject><div><math><mi /></math></div></foreignObject></svg>',
    )

    const foreignObject = root?.children[0]
    const div = foreignObject?.children[0]
    const math = div?.children[0]

    expect(foreignObject?.namespace).toBe(svg)
    expect(div?.namespace).toBe(html)
    expect(math?.namespace).toBe(mathml)
    expect(math?.children[0]?.namespace).toBe(mathml)
  })

  it('does not propagate namespace evidence through component boundaries', async () => {
    const [root] = await analyzeElements('const view = <svg><Card><circle /></Card></svg>')

    expect(root?.children[0]?.namespace).toBeUndefined()
    expect(root?.children[0]?.children[0]?.namespace).toBeUndefined()
  })
})
