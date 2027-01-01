import { parse } from '@babel/parser'
import { describe, expect, it } from 'vitest'
import { getModuleBindingUsage } from '../src/binding-usage.js'

describe('Shared module binding usage evidence', () => {
  const source = `
    import { createRoot } from 'react-dom/client'
    const root = createRoot(container)
    root.render(App)
  `

  it('reuses evidence for the same parsed syntax tree', () => {
    const ast = parse(source, { sourceType: 'module' })

    const first = getModuleBindingUsage(ast)
    const second = getModuleBindingUsage(ast)

    expect(second).toBe(first)
    expect(first.directCalls.has('createRoot')).toBe(true)
    expect(first.memberUses.get('root')).toEqual(new Set(['render']))
    expect(first.unsafe.has('root')).toBe(false)
  })

  it('keeps independently parsed syntax trees isolated', () => {
    const initial = parse(source, { sourceType: 'module' })
    const changed = parse(source + 'consume(root)', { sourceType: 'module' })

    const first = getModuleBindingUsage(initial)
    const second = getModuleBindingUsage(changed)

    expect(second).not.toBe(first)
    expect(second.unsafe.has('root')).toBe(true)
    expect(first.unsafe.has('root')).toBe(false)
    expect(getModuleBindingUsage(initial)).toBe(first)
  })
})

describe('Module declaration conflict boundaries', () => {
  it.each([
    'for (const root of values) {}',
    'for (let root in values) {}',
    'for (let root = 0; root < 1; root++) {}',
    'root: for (;;) { break root }',
    '{ const root = other }',
    'function f() { var root = other }',
  ])('preserves independent bindings: %s', (suffix) => {
    const ast = parse('const root = initial; ' + suffix, {
      sourceType: 'module',
    })
    expect(getModuleBindingUsage(ast).unsafe.has('root')).toBe(false)
  })

  it.each([
    'var root = other',
    '{ var root = other }',
    'for (var root of values) {}',
    'label: for (var root of values) {}',
  ])('retains module declaration conflicts: %s', (suffix) => {
    const ast = parse('const root = initial; ' + suffix, {
      sourceType: 'module',
      errorRecovery: true,
    })
    expect(getModuleBindingUsage(ast).unsafe.has('root')).toBe(true)
  })
})

describe('JSX binding usage', () => {
  it.each([
    'const view = <Root />',
    'const view = <Root.Component />',
    'const view = <root.Component />',
  ])('retains runtime JSX references: %s', (suffix) => {
    const ast = parse('const Root = initial; const root = initial; ' + suffix, {
      sourceType: 'module',
      plugins: ['jsx'],
    })
    const name = suffix.includes('<root.') ? 'root' : 'Root'
    expect(getModuleBindingUsage(ast).unsafe.has(name)).toBe(true)
  })

  it.each([
    'const view = <root />',
    'const view = <div root="value" />',
    'const view = <Other.root />',
    'function f(root) { return <root.Component /> }',
  ])('ignores unrelated JSX names: %s', (suffix) => {
    const ast = parse('const root = initial; ' + suffix, {
      sourceType: 'module',
      plugins: ['jsx'],
    })
    expect(getModuleBindingUsage(ast).unsafe.has('root')).toBe(false)
  })
})

describe('Remaining lexical boundaries', () => {
  it('retains runtime references in switch discriminants', () => {
    const ast = parse('const root = initial; switch (root) { case 1: const root = other; }', {
      sourceType: 'module',
    })
    expect(getModuleBindingUsage(ast).unsafe.has('root')).toBe(true)
  })

  it('preserves independent switch case bindings', () => {
    const ast = parse(
      'const root = initial; switch (other) { case 1: const root = value; consume(root); }',
      { sourceType: 'module' },
    )
    expect(getModuleBindingUsage(ast).unsafe.has('root')).toBe(false)
  })

  it('does not treat type-only import aliases as runtime conflicts', () => {
    const ast = parse('import type root = Types.Root; const root = initial; root.render(App)', {
      sourceType: 'module',
      plugins: ['typescript'],
      errorRecovery: true,
    })
    expect(getModuleBindingUsage(ast).unsafe.has('root')).toBe(false)
  })
})
