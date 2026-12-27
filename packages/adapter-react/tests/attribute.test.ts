import type { SourceDocument, SourceLocation } from '@deansu/contracts'
import { describe, expect, it } from 'vitest'
import { reactAdapter } from '../src/index.js'

async function analyzeAttributes(content: string) {
  const document: SourceDocument = {
    uri: 'file:///Example.jsx',
    languageId: 'javascriptreact',
    content,
  }

  const result = await reactAdapter.analyze(document)

  expect(result.status).toBe('complete')
  expect(result.diagnostics).toEqual([])

  const element = result.elements?.[0]

  if (!element) {
    throw new Error('Expected an authored JSX element')
  }

  return {
    attributes: element.attributes,
    dynamicAttributes: element.dynamicAttributes ?? [],
  }
}

function readText(content: string, location?: SourceLocation): string | undefined {
  return location
    ? content.slice(location.range.start.offset, location.range.end.offset)
    : undefined
}

describe('React static attributes', () => {
  it('preserves normalized values and authored source text', async () => {
    const content = 'const view = <div className="card&#32;active &amp;" />'
    const { attributes } = await analyzeAttributes(content)
    const [attribute] = attributes

    expect(attributes).toHaveLength(1)

    expect(attribute).toMatchObject({
      name: 'className',
      value: 'card active &',
    })

    expect(readText(content, attribute?.location)).toBe('className="card&#32;active &amp;"')
    expect(readText(content, attribute?.nameLocation)).toBe('className')
    expect(readText(content, attribute?.valueLocation)).toBe('card&#32;active &amp;')
  })

  it('preserves single-quoted and double-quoted attribute values', async () => {
    const content = `const view = <div title='hello world' data-id="7" />`
    const { attributes } = await analyzeAttributes(content)
    const [title, id] = attributes

    expect(attributes).toHaveLength(2)
    expect(title?.value).toBe('hello world')
    expect(id?.value).toBe('7')
    expect(readText(content, title?.valueLocation)).toBe('hello world')
    expect(readText(content, id?.valueLocation)).toBe('7')
  })

  it('distinguishes shorthand attributes from explicitly empty values', async () => {
    const content = 'const view = <input disabled title="" />'
    const { attributes } = await analyzeAttributes(content)
    const [disabled, title] = attributes

    expect(attributes).toHaveLength(2)

    expect(disabled).toMatchObject({
      name: 'disabled',
      value: 'true',
    })

    expect(disabled).not.toHaveProperty('valueLocation')
    expect(readText(content, disabled?.location)).toBe('disabled')
    expect(readText(content, disabled?.nameLocation)).toBe('disabled')

    expect(title?.value).toBe('')
    expect(title?.valueLocation).toBeDefined()
    expect(readText(content, title?.valueLocation)).toBe('')
  })

  it('preserves authored attribute names without HTML normalization', async () => {
    const { attributes } = await analyzeAttributes(
      'const view = <label className="card" htmlFor="field" DATA-ID="7" />',
    )

    expect(attributes.map(({ name }) => name)).toEqual(['className', 'htmlFor', 'DATA-ID'])
  })

  it('preserves namespaced attribute names without inferring namespace URIs', async () => {
    const content = 'const view = <svg viewBox="0 0 10 10" xlink:href="#shape" />'
    const { attributes } = await analyzeAttributes(content)
    const [viewBox, href] = attributes

    expect(attributes).toHaveLength(2)
    expect(viewBox?.name).toBe('viewBox')

    expect(href).toMatchObject({
      name: 'xlink:href',
      value: '#shape',
    })

    expect(href).not.toHaveProperty('namespace')
    expect(href).not.toHaveProperty('prefix')
    expect(readText(content, href?.nameLocation)).toBe('xlink:href')
    expect(readText(content, href?.valueLocation)).toBe('#shape')
  })

  it('preserves duplicate authored attributes without applying runtime precedence', async () => {
    const content = 'const view = <div title="first" title="second" />'
    const { attributes } = await analyzeAttributes(content)

    expect(attributes.map(({ name, value }) => ({ name, value }))).toEqual([
      { name: 'title', value: 'first' },
      { name: 'title', value: 'second' },
    ])

    expect(attributes.map(({ location }) => readText(content, location))).toEqual([
      'title="first"',
      'title="second"',
    ])
  })

  it('preserves literal backslashes in quoted JSX attributes', async () => {
    const content = String.raw`const view = <div title="a\u0020b" />`
    const { attributes } = await analyzeAttributes(content)

    expect(attributes[0]?.value).toBe(String.raw`a\u0020b`)
    expect(readText(content, attributes[0]?.valueLocation)).toBe(String.raw`a\u0020b`)
  })

  it('preserves astral characters and their original UTF-16 ranges', async () => {
    const content = 'const view = <div title="😀&#x1F680;" />'
    const { attributes } = await analyzeAttributes(content)
    const [attribute] = attributes
    const raw = '😀&#x1F680;'
    const start = content.indexOf(raw)
    const end = start + raw.length

    expect(attribute?.value).toBe('😀🚀')
    expect(readText(content, attribute?.valueLocation)).toBe(raw)

    expect(attribute?.valueLocation).toEqual({
      uri: 'file:///Example.jsx',
      range: {
        start: { line: 0, column: start, offset: start },
        end: { line: 0, column: end, offset: end },
      },
    })
  })

  it('returns empty collections for elements without attributes', async () => {
    expect(await analyzeAttributes('const view = <div />')).toEqual({
      attributes: [],
      dynamicAttributes: [],
    })
  })
})

describe('React dynamic attributes', () => {
  it('preserves authored expressions and their original source ranges', async () => {
    const content = 'const view = <div title={item.title} />'
    const { attributes, dynamicAttributes } = await analyzeAttributes(content)
    const [attribute] = dynamicAttributes

    expect(attributes).toEqual([])
    expect(dynamicAttributes).toHaveLength(1)

    expect(attribute).toMatchObject({
      kind: 'expression',
      name: 'title',
      expression: 'item.title',
    })

    expect(readText(content, attribute?.location)).toBe('title={item.title}')
    expect(readText(content, attribute?.expressionLocation)).toBe('item.title')

    if (attribute?.kind !== 'expression') {
      throw new Error('Expected an authored attribute expression')
    }

    expect(readText(content, attribute.nameLocation)).toBe('title')
  })

  it('preserves literal expressions as authored dynamic attributes', async () => {
    const content = `const view = <div title={'hello'} hidden={false} tabIndex={0} />`
    const { attributes, dynamicAttributes } = await analyzeAttributes(content)

    expect(attributes).toEqual([])

    expect(dynamicAttributes).toMatchObject([
      { kind: 'expression', name: 'title', expression: "'hello'" },
      { kind: 'expression', name: 'hidden', expression: 'false' },
      { kind: 'expression', name: 'tabIndex', expression: '0' },
    ])
  })

  it('preserves spread attributes without resolving their properties', async () => {
    const content = 'const view = <div {...props} />'
    const { attributes, dynamicAttributes } = await analyzeAttributes(content)
    const [attribute] = dynamicAttributes

    expect(attributes).toEqual([])
    expect(dynamicAttributes).toHaveLength(1)

    expect(attribute).toMatchObject({
      kind: 'spread',
      expression: 'props',
    })

    expect(attribute).not.toHaveProperty('name')
    expect(attribute).not.toHaveProperty('nameLocation')
    expect(readText(content, attribute?.location)).toBe('{...props}')
    expect(readText(content, attribute?.expressionLocation)).toBe('props')
  })

  it('preserves object spread expressions without evaluating them', async () => {
    const content = `const view = <div {...{ title: 'hello' }} />`
    const { attributes, dynamicAttributes } = await analyzeAttributes(content)

    expect(attributes).toEqual([])

    expect(dynamicAttributes).toMatchObject([
      {
        kind: 'spread',
        expression: "{ title: 'hello' }",
      },
    ])

    expect(readText(content, dynamicAttributes[0]?.expressionLocation)).toBe("{ title: 'hello' }")
  })

  it('preserves JSX-valued attribute expressions', async () => {
    const content = 'const view = <Card icon={<Icon />} />'
    const { attributes, dynamicAttributes } = await analyzeAttributes(content)

    expect(attributes).toEqual([])

    expect(dynamicAttributes).toMatchObject([
      {
        kind: 'expression',
        name: 'icon',
        expression: '<Icon />',
      },
    ])

    expect(readText(content, dynamicAttributes[0]?.expressionLocation)).toBe('<Icon />')
  })

  it('preserves fragment-valued attribute expressions', async () => {
    const content = 'const view = <Card footer={<><Icon /><span /></>} />'
    const { attributes, dynamicAttributes } = await analyzeAttributes(content)

    expect(attributes).toEqual([])

    expect(dynamicAttributes).toMatchObject([
      {
        kind: 'expression',
        name: 'footer',
        expression: '<><Icon /><span /></>',
      },
    ])

    expect(readText(content, dynamicAttributes[0]?.expressionLocation)).toBe(
      '<><Icon /><span /></>',
    )
  })

  it('preserves authored attribute ordering across static and dynamic collections', async () => {
    const content = 'const view = <div title="first" {...props} title={value} title="last" />'
    const { attributes, dynamicAttributes } = await analyzeAttributes(content)

    expect(attributes.map(({ value }) => value)).toEqual(['first', 'last'])

    expect(dynamicAttributes).toMatchObject([
      { kind: 'spread', expression: 'props' },
      { kind: 'expression', name: 'title', expression: 'value' },
    ])

    const ordered = [...attributes, ...dynamicAttributes].sort(
      (left, right) =>
        (left.location?.range.start.offset ?? 0) - (right.location?.range.start.offset ?? 0),
    )

    expect(ordered.map(({ location }) => readText(content, location))).toEqual([
      'title="first"',
      '{...props}',
      'title={value}',
      'title="last"',
    ])
  })
})
