import { describe, expect, it } from 'vitest'
import { createSvelteAdapter } from '../src/adapter.js'

const uri = 'file:///Context.svelte'

async function analyze(content: string) {
  const result = await createSvelteAdapter().analyze({
    uri,
    languageId: 'svelte',
    content,
  })

  expect(result.status).toBe('complete')
  expect(result.diagnostics).toEqual([])

  return result
}

describe('Svelte contextual class membership', () => {
  it('distinguishes authored references from final membership', async () => {
    const result = await analyze('<div class="card" class:card={false} />')

    expect(result.elements?.[0]?.classEvidence).toEqual({
      established: [],
      possible: [],
      complete: true,
    })

    expect(result.classReferences).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          kind: 'static',
          name: 'card',
        }),
      ]),
    )
  })

  it('preserves independent membership for sibling elements', async () => {
    const result = await analyze('<div class="card" /><div class="active" />')

    expect(result.elements?.map((element) => element.classEvidence)).toEqual([
      { established: ['card'], possible: [], complete: true },
      { established: ['active'], possible: [], complete: true },
    ])
  })

  it('preserves membership within conditional branches', async () => {
    const result = await analyze(
      '{#if enabled}<div class="active" />{:else}<div class="inactive" />{/if}',
    )

    expect(result.elements?.map((element) => element.classEvidence)).toEqual([
      { established: ['active'], possible: [], complete: true },
      { established: ['inactive'], possible: [], complete: true },
    ])
  })

  it('preserves membership within repeated template content', async () => {
    const result = await analyze(
      '{#each items as item}<div class="item" class:active={item.active} />{/each}',
    )

    expect(result.elements?.[0]?.classEvidence).toEqual({
      established: ['item'],
      possible: ['active'],
      complete: true,
    })
  })

  it('preserves component ownership alongside membership', async () => {
    const result = await analyze('<section class="outer"><div class="inner" /></section>')

    const owner = result.componentDeclarations?.[0]?.location
    const outer = result.elements?.[0]
    const inner = outer?.children[0]

    expect(owner).toBeDefined()
    expect(outer?.component).toEqual(owner)
    expect(inner?.component).toEqual(owner)
    expect(inner?.classEvidence?.established).toEqual(['inner'])

    for (const reference of result.classReferences) {
      expect(reference.component).toEqual(owner)
    }
  })

  it('preserves source ranges alongside normalized membership', async () => {
    const content = '<section class="outer"><div class="inner" /></section>'
    const result = await analyze(content)
    const inner = result.elements?.[0]?.children[0]

    expect(inner?.classEvidence?.established).toEqual(['inner'])
    expect(inner?.location).toMatchObject({
      uri,
      range: {
        start: { offset: content.indexOf('<div') },
        end: { offset: content.indexOf('/>') + 2 },
      },
    })

    const reference = result.classReferences.find(
      (candidate) => candidate.kind === 'static' && candidate.name === 'inner',
    )

    expect(reference?.location).toMatchObject({
      uri,
      range: {
        start: { offset: content.indexOf('inner') },
        end: { offset: content.indexOf('inner') + 'inner'.length },
      },
    })
  })

  it('preserves authored UTF-16 offsets after a byte order mark', async () => {
    const content = '\uFEFF<p>😀</p><div class="card" />'
    const result = await analyze(content)
    const element = result.elements?.[1]

    expect(element?.classEvidence?.established).toEqual(['card'])
    expect(element?.location).toMatchObject({
      uri,
      range: {
        start: { offset: content.indexOf('<div') },
        end: { offset: content.length },
      },
    })

    const reference = result.classReferences.find(
      (candidate) => candidate.kind === 'static' && candidate.name === 'card',
    )

    expect(reference?.location).toMatchObject({
      uri,
      range: {
        start: { offset: content.indexOf('card') },
        end: { offset: content.indexOf('card') + 'card'.length },
      },
    })
  })

  it('keeps component invocation references without establishing native membership', async () => {
    const result = await analyze('<Card class="card" />')

    expect(result.elements?.[0]?.classEvidence).toEqual({
      established: [],
      possible: [],
      complete: false,
    })

    expect(result.classReferences).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          kind: 'static',
          name: 'card',
        }),
      ]),
    )
  })
})
