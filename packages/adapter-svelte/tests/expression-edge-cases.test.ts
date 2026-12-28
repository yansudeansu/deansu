import type { SourceDocument } from '@deansu/contracts'
import { describe, expect, it } from 'vitest'
import { unresolvedClassExpression } from '../src/class-expression.js'
import { discoverComponentReferences } from '../src/component-reference.js'
import { unwrapExpression } from '../src/expression.js'
import { svelteAdapter } from '../src/index.js'
import { parseSvelteDocument } from '../src/parser.js'
import { createSvelteSource } from '../src/source.js'
import { recoverSvelteStylesheet } from '../src/style-recovery.js'

function createDocument(content: string): SourceDocument {
  return {
    uri: 'file:///Example.svelte',
    languageId: 'svelte',
    content,
  }
}

async function analyzeClasses(expression: string) {
  const result = await svelteAdapter.analyze(createDocument(`<div class={${expression}} />`))

  expect(result.diagnostics).toEqual([])
  expect(result.status).toBe('complete')

  return result.classReferences
}

describe('Additional Svelte class expression cases', () => {
  it.each(['null', 'false', 'true', '0'])(
    'does not invent class names for %s',
    async (expression) => {
      expect(await analyzeClasses(expression)).toEqual([])
    },
  )

  it('preserves unsupported numeric expressions', async () => {
    expect(await analyzeClasses('42')).toMatchObject([{ kind: 'unresolved', expression: '42' }])
  })

  it('preserves known array entries alongside holes and spreads', async () => {
    expect(await analyzeClasses("['card', , ...classes, 'label']")).toMatchObject([
      { kind: 'static', name: 'card' },
      { kind: 'unresolved', expression: '...classes' },
      { kind: 'static', name: 'label' },
    ])
  })

  it.each([
    '42: true',
    '__proto__: null',
    'get active() { return true }',
    'active() { return true }',
  ])('preserves uncertainty from unsupported object properties: %s', async (property) => {
    expect(await analyzeClasses(`{ card: true, ${property} }`)).toMatchObject([
      { kind: 'possible', name: 'card' },
      { kind: 'unresolved', expression: property },
    ])
  })

  it('bounds recursive class expression analysis', async () => {
    const expression = '['.repeat(65) + "'card'" + ']'.repeat(65)

    expect(await analyzeClasses(expression)).toMatchObject([
      { kind: 'unresolved', expression: "['card']" },
    ])
  })

  it('does not execute class getters in attribute spreads', async () => {
    const result = await svelteAdapter.analyze(
      createDocument(
        `<div class="card" {...{ get class() { throw new Error('not executed') } }} />`,
      ),
    )

    expect(result.status).toBe('complete')
    expect(result.diagnostics).toEqual([])
    expect(result.classReferences).toEqual([])
  })
})

describe('Defensive Svelte expression handling', () => {
  it.each([undefined, null, {}, { start: 0, end: 999 }])(
    'does not fabricate unresolved source ranges: %o',
    (node) => {
      const source = createSvelteSource(createDocument('card'))

      expect(unresolvedClassExpression(node, source)).toEqual([])
    },
  )

  it.each([
    null,
    {},
    { type: 'UnknownExpression', expression: { type: 'Identifier' } },
    { type: 'TSAsExpression', expression: null },
    { type: 'TSAsExpression', expression: 'card' },
    { type: 'TSAsExpression', expression: {} },
    { type: 'TSAsExpression', expression: { type: 123 } },
  ])('does not unwrap unsupported expression structures: %o', (node) => {
    expect(unwrapExpression(node)).toBeUndefined()
  })

  it('does not fabricate component names from inconsistent source text', () => {
    const parsed = parseSvelteDocument(createDocument('<Card />'))

    if (!parsed.root) {
      throw new Error('Expected parsed Svelte component')
    }

    const source = createSvelteSource(createDocument('<View />'))

    expect(discoverComponentReferences(parsed.root.fragment, source)).toEqual([])
  })

  it('does not fabricate dynamic component names from inconsistent source text', () => {
    const parsed = parseSvelteDocument(createDocument('<svelte:component this={Card} />'))

    if (!parsed.root) {
      throw new Error('Expected parsed Svelte component')
    }

    const source = createSvelteSource(createDocument('<svelte:component this={View} />'))

    expect(discoverComponentReferences(parsed.root.fragment, source)).toEqual([])
  })
})

describe('Defensive Svelte stylesheet recovery', () => {
  it('does not recover empty stylesheet candidates', () => {
    expect(recoverSvelteStylesheet('<style></style>')).toBeUndefined()
  })

  it('does not recover stylesheet candidates inside comments', () => {
    expect(recoverSvelteStylesheet('<!-- <style>.card {}</style> -->')).toBeUndefined()
  })
})

describe('Svelte class uncertainty across attribute spreads', () => {
  it('preserves possible class references across opaque spreads', async () => {
    const result = await svelteAdapter.analyze(
      createDocument(`<div class={active ? 'ready' : 'pending'} {...attributes} />`),
    )

    expect(result.status).toBe('complete')
    expect(result.diagnostics).toEqual([])
    expect(result.classReferences).toMatchObject([
      { kind: 'possible', name: 'ready' },
      { kind: 'possible', name: 'pending' },
    ])
  })

  it('preserves unresolved class expressions across opaque spreads', async () => {
    const result = await svelteAdapter.analyze(
      createDocument(`<div class={dynamicClasses} {...attributes} />`),
    )

    expect(result.status).toBe('complete')
    expect(result.diagnostics).toEqual([])
    expect(result.classReferences).toMatchObject([
      { kind: 'unresolved', expression: 'dynamicClasses' },
    ])
  })
})
