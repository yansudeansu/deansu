import type { FrameworkAdapter, StylingAdapter } from '@deansu/contracts'
import { describe, expect, expectTypeOf, it, vi } from 'vitest'
import { createAdapterRegistry } from '../src/index.js'
import { createFrameworkResult, createStylingResult } from './fixtures/document-analysis.js'

function createFrameworkAdapter(
  id = 'test-framework',
  supportedLanguageIds: readonly string[] = ['html', 'vue'],
): FrameworkAdapter {
  return {
    id,
    kind: 'framework',
    supportedLanguageIds,
    analyze: vi.fn(createFrameworkResult),
  }
}

function createStylingAdapter(
  id = 'test-styling',
  supportedLanguageIds: readonly string[] = ['css', 'scss'],
): StylingAdapter {
  return {
    id,
    kind: 'styling',
    supportedLanguageIds,
    analyze: vi.fn(createStylingResult),
  }
}

describe('createAdapterRegistry', () => {
  it('creates an empty registry', () => {
    const registry = createAdapterRegistry()

    expect(registry.size).toBe(0)
    expect(registry.list()).toEqual([])
    expect(registry.get('unknown')).toBeUndefined()
    expect(registry.select('css')).toBeUndefined()
  })

  it('registers adapters in their supplied order', () => {
    const framework = createFrameworkAdapter()
    const styling = createStylingAdapter()
    const registry = createAdapterRegistry([framework, styling])

    expect(registry.size).toBe(2)
    expect(registry.list()).toEqual([framework, styling])
    expect(registry.get(framework.id)).toBe(framework)
    expect(registry.get(styling.id)).toBe(styling)
  })

  it('selects original adapter instances by supported language', () => {
    const framework = createFrameworkAdapter()
    const styling = createStylingAdapter()
    const registry = createAdapterRegistry([framework, styling])

    expect(registry.select('html')).toBe(framework)
    expect(registry.select('vue')).toBe(framework)
    expect(registry.select('css')).toBe(styling)
    expect(registry.select('scss')).toBe(styling)
  })

  it('supports arbitrary language identifiers', () => {
    const adapter = createStylingAdapter('custom', ['custom-styles'])
    const registry = createAdapterRegistry([adapter])

    expect(registry.select('custom-styles')).toBe(adapter)
    expect(registry.select('css')).toBeUndefined()
  })

  it('preserves exact language identifiers', () => {
    const registry = createAdapterRegistry([createStylingAdapter()])

    expect(registry.select('CSS')).toBeUndefined()
    expect(registry.select(' css ')).toBeUndefined()
  })

  it('selects adapters by category', () => {
    const framework = createFrameworkAdapter()
    const styling = createStylingAdapter()
    const registry = createAdapterRegistry([framework, styling])

    expect(registry.select('vue', 'framework')).toBe(framework)
    expect(registry.select('css', 'styling')).toBe(styling)
    expect(registry.select('vue', 'styling')).toBeUndefined()
    expect(registry.select('css', 'framework')).toBeUndefined()

    expectTypeOf(registry.select('vue', 'framework')).toEqualTypeOf<FrameworkAdapter | undefined>()
    expectTypeOf(registry.select('css', 'styling')).toEqualTypeOf<StylingAdapter | undefined>()
  })

  it('allows the same language across different adapter categories', () => {
    const framework = createFrameworkAdapter('framework', ['custom'])
    const styling = createStylingAdapter('styling', ['custom'])
    const registry = createAdapterRegistry([framework, styling])

    expect(registry.select('custom', 'framework')).toBe(framework)
    expect(registry.select('custom', 'styling')).toBe(styling)
  })

  it('rejects ambiguous selection without an adapter category', () => {
    const registry = createAdapterRegistry([
      createFrameworkAdapter('framework', ['custom']),
      createStylingAdapter('styling', ['custom']),
    ])

    expect(() => registry.select('custom')).toThrow(
      'Ambiguous adapter selection for language: custom',
    )
  })

  it('rejects duplicate adapter identifiers across categories', () => {
    expect(() =>
      createAdapterRegistry([
        createFrameworkAdapter('duplicate'),
        createStylingAdapter('duplicate'),
      ]),
    ).toThrow('Duplicate adapter identifier: duplicate')
  })

  it('rejects repeated registration of the same adapter instance', () => {
    const adapter = createStylingAdapter()

    expect(() => createAdapterRegistry([adapter, adapter])).toThrow(
      'Duplicate adapter identifier: test-styling',
    )
  })

  it('rejects conflicting framework adapters', () => {
    expect(() =>
      createAdapterRegistry([
        createFrameworkAdapter('first', ['vue']),
        createFrameworkAdapter('second', ['vue']),
      ]),
    ).toThrow('Conflicting framework adapters for language vue: first, second')
  })

  it('rejects conflicting styling adapters', () => {
    expect(() =>
      createAdapterRegistry([
        createStylingAdapter('first', ['css', 'scss']),
        createStylingAdapter('second', ['scss']),
      ]),
    ).toThrow('Conflicting styling adapters for language scss: first, second')
  })

  it('accepts repeated language declarations within one adapter', () => {
    const adapter = createStylingAdapter('styling', ['css', 'css'])
    const registry = createAdapterRegistry([adapter])

    expect(registry.size).toBe(1)
    expect(registry.select('css')).toBe(adapter)
  })

  it('accepts adapters without declared languages', () => {
    const adapter = createStylingAdapter('empty', [])
    const registry = createAdapterRegistry([adapter])

    expect(registry.size).toBe(1)
    expect(registry.get('empty')).toBe(adapter)
    expect(registry.select('css')).toBeUndefined()
  })

  it('exposes an immutable registry and adapter collection', () => {
    const adapter = createStylingAdapter()
    const registry = createAdapterRegistry([adapter])

    expect(Object.isFrozen(registry)).toBe(true)
    expect(Object.isFrozen(registry.list())).toBe(true)
    expect(registry.list()[0]).toBe(adapter)
  })

  it('remains independent of changes to the supplied collection', () => {
    const styling = createStylingAdapter()
    const adapters = [styling]
    const registry = createAdapterRegistry(adapters)

    adapters.push(createStylingAdapter('other', ['less']))

    expect(registry.size).toBe(1)
    expect(registry.list()).toEqual([styling])
    expect(registry.select('less')).toBeUndefined()
  })

  it('maintains independent registry instances', () => {
    const first = createStylingAdapter('first')
    const second = createStylingAdapter('second')
    const firstRegistry = createAdapterRegistry([first])
    const secondRegistry = createAdapterRegistry([second])

    expect(firstRegistry.select('css')).toBe(first)
    expect(secondRegistry.select('css')).toBe(second)
    expect(firstRegistry.get('second')).toBeUndefined()
    expect(secondRegistry.get('first')).toBeUndefined()
  })

  it('does not execute adapters during registration or selection', () => {
    const framework = createFrameworkAdapter()
    const styling = createStylingAdapter()
    const registry = createAdapterRegistry([framework, styling])

    registry.list()
    registry.get(framework.id)
    registry.select('vue')
    registry.select('css', 'styling')

    expect(framework.analyze).not.toHaveBeenCalled()
    expect(styling.analyze).not.toHaveBeenCalled()
  })
})
