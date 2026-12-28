import { parse } from 'svelte/compiler'
import { describe, expect, it } from 'vitest'
import { collectTemplateElements } from '../src/template.js'

function collectNames(content: string): readonly string[] {
  const root = parse(content, { modern: true })

  return collectTemplateElements(root.fragment).map((element) => element.name)
}

describe('collectTemplateElements', () => {
  it('discovers authored elements in source order', () => {
    expect(collectNames('<div /><Card /><span />')).toEqual(['div', 'Card', 'span'])
  })

  it('preserves element boundaries', () => {
    const root = parse('<section><div /><Card /></section>', {
      modern: true,
    })
    const elements = collectTemplateElements(root.fragment)

    expect(elements.map((element) => element.name)).toEqual(['section'])

    const section = elements[0]

    if (!section) {
      throw new Error('Expected a section element')
    }

    expect(collectTemplateElements(section.fragment).map((element) => element.name)).toEqual([
      'div',
      'Card',
    ])
  })

  it('discovers all conditional branches', () => {
    expect(
      collectNames('{#if active}<div />{:else if pending}<span />{:else}<Card />{/if}'),
    ).toEqual(['div', 'span', 'Card'])
  })

  it('discovers conditional blocks without an alternate branch', () => {
    expect(collectNames('{#if active}<div />{/if}')).toEqual(['div'])
  })

  it('discovers each block bodies and fallbacks', () => {
    expect(collectNames('{#each items as item}<Card />{:else}<p />{/each}')).toEqual(['Card', 'p'])
  })

  it('discovers each blocks without a fallback', () => {
    expect(collectNames('{#each items as item}<Card />{/each}')).toEqual(['Card'])
  })

  it('discovers all await block branches', () => {
    expect(
      collectNames('{#await promise}<p />{:then value}<Card />{:catch error}<span />{/await}'),
    ).toEqual(['p', 'Card', 'span'])
  })

  it('discovers await blocks with omitted branches', () => {
    expect(collectNames('{#await promise then value}<Card />{/await}')).toEqual(['Card'])
  })

  it('discovers key block contents', () => {
    expect(collectNames('{#key value}<Card />{/key}')).toEqual(['Card'])
  })

  it('discovers authored snippet contents', () => {
    expect(collectNames('{#snippet card()}<Card />{/snippet}{@render card()}')).toEqual(['Card'])
  })

  it('traverses nested control-flow blocks', () => {
    expect(
      collectNames('{#if active}{#each items as item}{#key item}<Card />{/key}{/each}{/if}'),
    ).toEqual(['Card'])
  })

  it('discovers dynamic and special elements', () => {
    expect(
      collectNames(
        '<svelte:element this={tag} />' +
          '<svelte:component this={Current} />' +
          '<svelte:head><title>Example</title></svelte:head>' +
          '<svelte:window />' +
          '<svelte:body />' +
          '<svelte:document />' +
          '<slot />',
      ),
    ).toEqual([
      'svelte:element',
      'svelte:component',
      'svelte:head',
      'svelte:window',
      'svelte:body',
      'svelte:document',
      'slot',
    ])
  })

  it('does not interpret expressions or comments as authored elements', () => {
    expect(
      collectNames(
        '<!-- <Fake /> -->' +
          '{"<Fake />"}' +
          '{@html markup}' +
          '{@const value = "<Fake />"}' +
          '<Card />',
      ),
    ).toEqual(['Card'])
  })

  it('does not traverse component scripts or embedded stylesheets', () => {
    expect(
      collectNames('<script>const text = "<Fake />"</script>' + '<style>.card {}</style><Card />'),
    ).toEqual(['Card'])
  })

  it('returns no elements for an empty fragment', () => {
    expect(collectNames('')).toEqual([])
  })
})
