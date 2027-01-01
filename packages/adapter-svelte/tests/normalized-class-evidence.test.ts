import { describe, expect, it } from 'vitest'
import { createSvelteAdapter } from '../src/adapter.js'

async function analyzeElements(content: string) {
  const result = await createSvelteAdapter().analyze({
    uri: 'file:///Example.svelte',
    languageId: 'svelte',
    content,
  })

  expect(result.status).toBe('complete')
  expect(result.diagnostics).toEqual([])

  if (!result.elements) {
    throw new Error('Expected normalized elements')
  }

  return result.elements
}

describe('Svelte normalized class membership', () => {
  it.each([
    ['<div />', []],
    ['<div class />', []],
    ['<div class="card" />', ['card']],
    ['<div class="card active card" />', ['card', 'active']],
    ["<div class={['card', 'active']} />", ['card', 'active']],
    ['<div class={{ card: true, hidden: false }} />', ['card']],
    ['<div class="card" class:active={true} />', ['card', 'active']],
    ['<div class="card" class:card={false} />', []],
    ["<div class='old' {...{ class: 'card' }} />", ['card']],
    ["<div {...{ ...{ class: 'card' } }} />", ['card']],
    ['<div CLASS="card" />', ['card']],
    ['<div className="card" />', []],
    ['<div class={false} />', ['false']],
    ['<div class={0} />', ['0']],
  ])('exposes complete membership for %s', async (content, established) => {
    expect((await analyzeElements(content))[0]?.classEvidence).toEqual({
      established,
      possible: [],
      complete: true,
    })
  })

  it('preserves conditional membership', async () => {
    expect(
      (await analyzeElements('<div class="card" class:active={enabled} />'))[0]?.classEvidence,
    ).toEqual({
      established: ['card'],
      possible: ['active'],
      complete: true,
    })
  })

  it('preserves unresolved spread uncertainty', async () => {
    expect((await analyzeElements('<div class="card" {...props} />'))[0]?.classEvidence).toEqual({
      established: [],
      possible: ['card'],
      complete: false,
    })
  })

  it('preserves unresolved expression uncertainty', async () => {
    expect((await analyzeElements('<div class={classes} />'))[0]?.classEvidence).toEqual({
      established: [],
      possible: [],
      complete: false,
    })
  })

  it.each([
    '<Card class="card" />',
    '<my-element class="card" />',
    '<button is="custom-button" class="card" />',
    '<svelte:element this={tag} class="card" />',
    '<slot class="card" />',
  ])('does not establish native membership for %s', async (content) => {
    expect((await analyzeElements(content))[0]?.classEvidence).toEqual({
      established: [],
      possible: [],
      complete: false,
    })
  })

  it('propagates HTML context through nested native elements', async () => {
    const elements = await analyzeElements('<section class="outer"><div CLASS="inner" /></section>')

    expect(elements[0]?.classEvidence).toEqual({
      established: ['outer'],
      possible: [],
      complete: true,
    })

    expect(elements[0]?.children[0]?.classEvidence).toEqual({
      established: ['inner'],
      possible: [],
      complete: true,
    })
  })

  it('retains uncertainty across component boundaries', async () => {
    const elements = await analyzeElements('<Card><div CLASS="inner" /></Card>')

    expect(elements[0]?.children[0]?.classEvidence).toEqual({
      established: [],
      possible: [],
      complete: false,
    })
  })

  it('preserves exact class membership inside SVG', async () => {
    const elements = await analyzeElements('<svg><g class="group"><circle class="dot" /></g></svg>')

    expect(elements[0]?.children[0]?.classEvidence).toEqual({
      established: ['group'],
      possible: [],
      complete: true,
    })

    expect(elements[0]?.children[0]?.children[0]?.classEvidence).toEqual({
      established: ['dot'],
      possible: [],
      complete: true,
    })
  })

  it('restores HTML context inside foreignObject', async () => {
    const elements = await analyzeElements(
      '<svg><foreignObject><div CLASS="card" /></foreignObject></svg>',
    )

    expect(elements[0]?.children[0]?.children[0]?.classEvidence).toEqual({
      established: ['card'],
      possible: [],
      complete: true,
    })
  })

  it.each(['<svg><circle CLASS="card" /></svg>', '<math><mi CLASS="card">x</mi></math>'])(
    'retains competing foreign attribute uncertainty in %s',
    async (content) => {
      expect((await analyzeElements(content))[0]?.children[0]?.classEvidence).toEqual({
        established: [],
        possible: [],
        complete: false,
      })
    },
  )

  it.each([
    '<svelte:options namespace="svg" /><circle CLASS="card" />',
    '<svelte:options namespace="mathml" /><mi CLASS="card">x</mi>',
  ])('accounts for explicit namespace options in %s', async (content) => {
    expect((await analyzeElements(content))[0]?.classEvidence).toEqual({
      established: [],
      possible: [],
      complete: false,
    })
  })

  it('accounts for potential stylesheet scope hash normalization', async () => {
    expect(
      (await analyzeElements('<div class /><style>div { color: red; }</style>'))[0]?.classEvidence,
    ).toEqual({
      established: [],
      possible: ['true'],
      complete: true,
    })
  })

  it('propagates potential scope hash normalization to children', async () => {
    const elements = await analyzeElements(
      '<section><div class /></section><style>div { color: red; }</style>',
    )

    expect(elements[0]?.children[0]?.classEvidence).toEqual({
      established: [],
      possible: ['true'],
      complete: true,
    })
  })

  it('does not report generated scope hashes as authored classes', async () => {
    expect(
      (await analyzeElements('<div class="card" /><style>.card { color: red; }</style>'))[0]
        ?.classEvidence,
    ).toEqual({
      established: ['card'],
      possible: [],
      complete: true,
    })
  })
})
