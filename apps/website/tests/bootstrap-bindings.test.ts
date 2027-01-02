import { createReactScriptInterpreter } from '@deansu/adapter-react'
import { createVueScriptInterpreter } from '@deansu/adapter-vue'
import { createScriptAdapter } from '@deansu/script-analysis'
import { describe, expect, it } from 'vitest'

const adapter = createScriptAdapter([createReactScriptInterpreter(), createVueScriptInterpreter()])

const react = `
import { createRoot } from 'react-dom/client'
const root = createRoot(container)
root.render(App)
`

const vue = `
import { createApp } from 'vue'
const app = createApp(App)
app.mount('#app')
`

async function analyze(content: string) {
  return adapter.analyze({
    uri: 'file:///authored-bootstrap.ts',
    languageId: 'typescript',
    content,
  })
}

describe('Bootstrap binding identity', () => {
  it.each([
    ['Vue object property', vue, 'const options = { app: true }'],
    ['React object property', react, "const paths = { root: '/' }"],
    ['React type property', react, 'type Route = { root: string }'],
    ['Vue shadowed parameter', vue, 'function f(app: unknown) { return app }'],
    ['React shadowed parameter', react, 'function f(root: unknown) { return root }'],
    ['Vue shadowed local', vue, 'function f() { const app = other; return app }'],
    ['React shadowed local', react, 'function f() { const root = other; return root }'],
    ['React type parameter', react, 'type Route<root> = { value: root }'],
    ['Vue method name', vue, 'const options = { app() { return true } }'],
    ['React shadowed block', react, '{ const root = other; consume(root) }'],
  ])('preserves discovery with %s', async (_name, bootstrap, unrelated) => {
    const result = await analyze(bootstrap + unrelated)

    expect(result.applicationEntries).toHaveLength(1)
    expect(result.status).toBe('complete')
    expect(result.diagnostics.filter(({ code }) => code === 'bootstrap-unresolved')).toEqual([])
  })

  it.each([
    ['Vue shorthand escape', vue, 'const options = { app }'],
    ['React shorthand escape', react, 'const options = { root }'],
    ['Vue computed property', vue, 'const options = { [app]: true }'],
    ['React computed property', react, 'const options = { [root]: true }'],
    ['Vue direct escape', vue, 'consume(app)'],
    ['React direct escape', react, 'consume(root)'],
    ['Vue nested mutation', vue, 'function f() { app.mount = other }'],
    ['React nested mutation', react, 'function f() { root.render = other }'],
    ['Vue nested escape', vue, 'function f() { consume(app) }'],
    ['React nested escape', react, 'function f() { consume(root) }'],
    ['Vue alias', vue, 'const alias = app'],
    ['React alias', react, 'const alias = root'],
  ])('rejects discovery with %s', async (_name, bootstrap, unsafe) => {
    const result = await analyze(bootstrap + unsafe)

    expect(result.applicationEntries ?? []).toEqual([])
    expect(result.status).toBe('partial')
    expect(result.diagnostics).toEqual(
      expect.arrayContaining([expect.objectContaining({ code: 'bootstrap-unresolved' })]),
    )
  })
})

describe('Adversarial bootstrap binding scopes', () => {
  it.each([
    ['destructured parameter', 'function f({ root }) { consume(root) }'],
    ['default parameter', 'function f(root = other) { consume(root) }'],
    ['hoisted local variable', 'function f() { consume(root); var root = other }'],
    ['hoisted local function', 'function f() { consume(root); function root() {} }'],
    ['catch binding', 'try {} catch (root) { consume(root) }'],
    ['loop binding', 'for (const root of values) { consume(root) }'],
    ['arrow parameter', 'const f = (root) => consume(root)'],
    ['method parameter', 'const options = { method(root) { consume(root) } }'],
    ['type query', 'type Root = typeof root'],
    ['destructured local', 'function f() { const { root } = other; consume(root) }'],
    ['shadowed mutation', 'function f(root) { root.render = other }'],
    ['shadowed assignment', 'function f(root) { root = other }'],
    ['shadowed destructuring write', 'function f(root) { ({ root } = other) }'],
    ['unrelated class member', 'class Options { root = true }'],
    ['unrelated label', 'root: for (;;) { break root }'],
  ])('preserves discovery with %s', async (_name, unrelated) => {
    const result = await analyze(react + unrelated)

    expect(result.applicationEntries).toHaveLength(1)
    expect(result.status).toBe('complete')
    expect(result.diagnostics).toEqual([])
  })

  it.each([
    ['direct assignment', 'root = other'],
    ['compound assignment', 'root += other'],
    ['update expression', 'root++'],
    ['object destructuring write', '({ root } = other)'],
    ['array destructuring write', '[root] = other'],
    ['nested destructuring write', 'function f() { ({ value: root } = other) }'],
    ['type assertion escape', 'consume(root as unknown)'],
    ['non-null assertion escape', 'consume(root!)'],
    ['satisfies expression escape', 'consume(root satisfies unknown)'],
    ['computed method key', 'const options = { [root](root) {} }'],
    ['computed class method key', 'class Options { [root](root) {} }'],
    ['parameter initializer', 'function f(value = root) {}'],
    ['parameter initializer with body shadow', 'function f(value = root) { const root = other }'],
    [
      'parameter initializer with hoisted body variable',
      'function f(value = root) { var root = other }',
    ],
    ['unshadowed nested closure', 'function f() { return () => consume(root) }'],
    ['loop assignment', 'for (root of values) {}'],
    ['class field escape', 'class Options { value = root }'],
    ['exported handle', 'export { root }'],
    ['JSX-independent computed property', 'const options = { [root]: true }'],
  ])('rejects discovery with %s', async (_name, unsafe) => {
    const result = await analyze(react + unsafe)

    expect(result.applicationEntries ?? []).toEqual([])
    expect(result.status).toBe('partial')
    expect(result.diagnostics).toEqual(
      expect.arrayContaining([expect.objectContaining({ code: 'bootstrap-unresolved' })]),
    )
  })
})

describe('Bootstrap binding evidence across document revisions', () => {
  it('does not retain unsafe binding evidence across reparsed documents', async () => {
    const initial = await analyze(react)
    const escaped = await analyze(react + 'consume(root)')
    const recovered = await analyze(react)

    expect(initial.applicationEntries).toHaveLength(1)
    expect(escaped.applicationEntries ?? []).toEqual([])
    expect(recovered.applicationEntries).toEqual(initial.applicationEntries)
    expect(recovered.diagnostics).toEqual([])
    expect(initial.diagnostics).toEqual([])
  })
})
