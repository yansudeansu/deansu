import type { SourceDocument } from '@deansu/contracts'
import { describe, expect, it } from 'vitest'
import { discoverComponentReferences } from '../src/component-reference.js'
import { parseSvelteDocument } from '../src/parser.js'
import { createSvelteSource } from '../src/source.js'

function analyzeComponents(content: string) {
  const document: SourceDocument = {
    uri: 'file:///Example.svelte',
    languageId: 'svelte',
    content,
  }

  const parsed = parseSvelteDocument(document)

  expect(parsed.diagnostics).toEqual([])

  if (!parsed.root) {
    throw new Error('Expected a parsed Svelte component')
  }

  const source = createSvelteSource(document)
  const references = discoverComponentReferences(parsed.root.fragment, source)

  return references.map((reference) => {
    expect(reference.component).toEqual(source.component)
    expect(reference.evidence.kind).toBe('source')
    expect(reference.evidence.locations).toEqual([reference.nameLocation])

    return {
      name: reference.name,
      authored: content.slice(
        reference.nameLocation.range.start.offset,
        reference.nameLocation.range.end.offset,
      ),
      element: content.slice(
        reference.location.range.start.offset,
        reference.location.range.end.offset,
      ),
    }
  })
}

describe('discoverComponentReferences', () => {
  it('discovers authored component tags', () => {
    expect(analyzeComponents('<Card />')).toEqual([
      { name: 'Card', authored: 'Card', element: '<Card />' },
    ])
  })

  it('discovers qualified component names', () => {
    expect(analyzeComponents('<UI.Card />')).toEqual([
      { name: 'UI.Card', authored: 'UI.Card', element: '<UI.Card />' },
    ])
  })

  it('preserves the complete component element location', () => {
    const content = '<Card class="card"><span /></Card>'

    expect(analyzeComponents(content)).toEqual([
      { name: 'Card', authored: 'Card', element: content },
    ])
  })

  it('discovers nested component references in source order', () => {
    expect(analyzeComponents('<Layout><section><Card /><Icon /></section></Layout>')).toMatchObject(
      [{ name: 'Layout' }, { name: 'Card' }, { name: 'Icon' }],
    )
  })

  it('preserves repeated authored component references', () => {
    expect(analyzeComponents('<Card /><Card />')).toMatchObject([
      { name: 'Card' },
      { name: 'Card' },
    ])
  })

  it('discovers component references in conditional branches', () => {
    expect(analyzeComponents('{#if visible}<Card />{:else}<Fallback />{/if}')).toMatchObject([
      { name: 'Card' },
      { name: 'Fallback' },
    ])
  })

  it('discovers component references in loops and fallbacks', () => {
    expect(analyzeComponents('{#each items as item}<Card />{:else}<Empty />{/each}')).toMatchObject(
      [{ name: 'Card' }, { name: 'Empty' }],
    )
  })

  it('discovers component references in snippets', () => {
    expect(analyzeComponents('{#snippet content()}<Card />{/snippet}')).toMatchObject([
      { name: 'Card' },
    ])
  })

  it('discovers authored dynamic component identifiers', () => {
    const content = '<svelte:component this={Current} />'

    expect(analyzeComponents(content)).toEqual([
      { name: 'Current', authored: 'Current', element: content },
    ])
  })

  it('discovers recursive component references', () => {
    expect(analyzeComponents('{#if recursive}<svelte:self />{/if}')).toEqual([
      {
        name: 'svelte:self',
        authored: 'svelte:self',
        element: '<svelte:self />',
      },
    ])
  })

  it.each([
    '',
    '<div><span /></div>',
    '<my-widget />',
    '<svelte:element this={tag} />',
    '<svelte:head><title>Example</title></svelte:head>',
    '<svelte:component this={components[current]} />',
    '<svelte:component this={active ? First : Second} />',
    '<!-- <Card /> -->',
    '{@html markup}',
    '<script>const markup = "<Card />"</script>',
  ])('does not invent component references in %s', (content) => {
    expect(analyzeComponents(content)).toEqual([])
  })

  it('preserves original locations with BOM, Unicode and CRLF', () => {
    expect(analyzeComponents('\uFEFF<p>日本語 😀</p>\r\n<UI.Card />')).toEqual([
      {
        name: 'UI.Card',
        authored: 'UI.Card',
        element: '<UI.Card />',
      },
    ])
  })
})
