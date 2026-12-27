import type { SourceDocument, SourceLocation } from '@deansu/contracts'
import { describe, expect, it } from 'vitest'
import { reactAdapter } from '../src/index.js'

async function analyze(content: string) {
  const document: SourceDocument = {
    uri: 'file:///Example.jsx',
    languageId: 'javascriptreact',
    content,
  }

  const result = await reactAdapter.analyze(document)

  expect(result.status).toBe('complete')
  expect(result.diagnostics).toEqual([])

  return result
}

function readText(content: string, location?: SourceLocation): string | undefined {
  return location
    ? content.slice(location.range.start.offset, location.range.end.offset)
    : undefined
}

describe('React authored component references', () => {
  it('recognizes capitalized JSX component names', async () => {
    const result = await analyze('const view = <><Card /><StatusBadge /><App /></>')

    expect(result.componentReferences?.map(({ name }) => name)).toEqual([
      'Card',
      'StatusBadge',
      'App',
    ])
  })

  it('preserves qualified component names', async () => {
    const result = await analyze(
      'const view = <><UI.Card /><UI.Card.Header /><components.badge /></>',
    )

    expect(result.componentReferences?.map(({ name }) => name)).toEqual([
      'UI.Card',
      'UI.Card.Header',
      'components.badge',
    ])
  })

  it('does not classify intrinsic or namespaced elements as component references', async () => {
    const result = await analyze(`
const view = <>
  <main />
  <svg />
  <custom-element />
  <Custom-element />
  <svg:path />
  <UI:Card />
</>
`)

    expect(result.elements).toHaveLength(6)
    expect(result.componentReferences).toEqual([])
  })

  it('preserves authored reference and name source ranges', async () => {
    const content = 'const view = <UI.Card title="Status"><span /></UI.Card>'
    const result = await analyze(content)
    const [reference] = result.componentReferences ?? []

    expect(result.componentReferences).toHaveLength(1)

    expect(reference).toMatchObject({
      name: 'UI.Card',
      evidence: {
        kind: 'source',
        reason: 'Authored JSX reference using a potential component name',
      },
    })

    expect(readText(content, reference?.location)).toBe(
      '<UI.Card title="Status"><span /></UI.Card>',
    )

    expect(readText(content, reference?.nameLocation)).toBe('UI.Card')
    expect(reference?.evidence.locations).toEqual([reference?.nameLocation])
    expect(reference?.location.uri).toBe('file:///Example.jsx')
  })

  it('preserves self-closing component reference ranges', async () => {
    const content = 'const view = <Card active={true} />'
    const result = await analyze(content)
    const [reference] = result.componentReferences ?? []

    expect(result.componentReferences).toHaveLength(1)
    expect(readText(content, reference?.location)).toBe('<Card active={true} />')
    expect(readText(content, reference?.nameLocation)).toBe('Card')
  })

  it('preserves UTF-16 name locations after astral characters', async () => {
    const content = 'const view = <main>😀<UI.Card /></main>'
    const result = await analyze(content)
    const [reference] = result.componentReferences ?? []
    const start = content.indexOf('UI.Card')
    const end = start + 'UI.Card'.length

    expect(reference?.nameLocation).toEqual({
      uri: 'file:///Example.jsx',
      range: {
        start: { line: 0, column: start, offset: start },
        end: { line: 0, column: end, offset: end },
      },
    })
  })

  it('preserves separate authored occurrences of the same component name', async () => {
    const content = 'const view = <><Card /><Card active /></>'
    const result = await analyze(content)
    const references = result.componentReferences ?? []

    expect(references.map(({ name }) => name)).toEqual(['Card', 'Card'])

    expect(references.map(({ location }) => readText(content, location))).toEqual([
      '<Card />',
      '<Card active />',
    ])

    expect(references[0]?.location).not.toEqual(references[1]?.location)
  })

  it('preserves nested component references in authored order', async () => {
    const result = await analyze('const view = <Layout><Card><Badge /></Card><Footer /></Layout>')

    expect(result.componentReferences?.map(({ name }) => name)).toEqual([
      'Layout',
      'Card',
      'Badge',
      'Footer',
    ])
  })

  it('discovers component references within conditional expressions', async () => {
    const result = await analyze('const view = active ? <ActiveCard /> : <InactiveCard />')

    expect(result.componentReferences?.map(({ name }) => name)).toEqual([
      'ActiveCard',
      'InactiveCard',
    ])
  })

  it('discovers component references without requiring local declarations', async () => {
    const result = await analyze(`
import Card from './Card.js'

const view = <><Card /><UnknownComponent /></>
`)

    expect(result.componentDeclarations).toEqual([])

    expect(result.componentReferences?.map(({ name }) => name)).toEqual([
      'Card',
      'UnknownComponent',
    ])

    for (const reference of result.componentReferences ?? []) {
      expect(reference.evidence.kind).toBe('source')
      expect(reference).not.toHaveProperty('component')
    }
  })

  it('distinguishes authored references from inferred declarations', async () => {
    const content = `
const Card = () => <section />
const App = () => <Card />
`

    const result = await analyze(content)
    const [card, app] = result.componentDeclarations ?? []
    const [reference] = result.componentReferences ?? []

    expect(result.componentDeclarations).toHaveLength(2)
    expect(result.componentReferences).toHaveLength(1)

    expect(card?.name).toBe('Card')
    expect(card?.evidence.kind).toBe('inferred')
    expect(app?.name).toBe('App')
    expect(app?.location).toBeDefined()

    expect(reference?.name).toBe('Card')
    expect(reference?.evidence.kind).toBe('source')
    expect(reference?.component).toEqual(app?.location)
    expect(reference?.component).not.toEqual(card?.location)
    expect(reference?.location).not.toEqual(card?.location)

    expect(readText(content, reference?.location)).toBe('<Card />')
    expect(readText(content, card?.location)).toBe('Card = () => <section />')
  })
})
