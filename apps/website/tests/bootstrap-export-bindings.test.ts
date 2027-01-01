import { describe, expect, it } from 'vitest'
import { createScriptAdapter } from '@deansu/script-analysis'
import { createReactScriptInterpreter } from '@deansu/adapter-react'
import { createVueScriptInterpreter } from '@deansu/adapter-vue'

const adapter = createScriptAdapter([createReactScriptInterpreter(), createVueScriptInterpreter()])

const frameworks = [
  {
    name: 'React',
    imports: "import { createRoot } from 'react-dom/client';",
    handle: 'root',
    factory: 'createRoot(container)',
    completion: 'root.render(App);',
    factoryName: 'createRoot',
  },
  {
    name: 'Vue',
    imports: "import { createApp } from 'vue';",
    handle: 'app',
    factory: 'createApp(App)',
    completion: "app.mount('#app');",
    factoryName: 'createApp',
  },
]

describe.each(frameworks)('$name bootstrap export bindings', (framework) => {
  const { imports, handle, factory, completion, factoryName } = framework
  const declaration = `const ${handle} = ${factory};`

  async function analyze(source: string) {
    return adapter.analyze({
      uri: 'file:///workspace/arbitrary.ts',
      languageId: 'typescript',
      content: `${imports}\n${source}`,
    })
  }

  it.each([
    ['exported declaration', `export ${declaration} ${completion}`],
    ['separate export', `${declaration} ${completion} export { ${handle} };`],
    ['aliased export', `${declaration} ${completion} export { ${handle} as application };`],
    ['default export', `${declaration} ${completion} export default ${handle};`],
    ['exported factory', `${declaration} ${completion} export { ${factoryName} };`],
  ])('rejects runtime escapes: %s', async (_name, source) => {
    const result = await analyze(source)

    expect(result.applicationEntries ?? []).toEqual([])
    expect(result.status).toBe('partial')
    expect(result.diagnostics).toEqual(
      expect.arrayContaining([expect.objectContaining({ code: 'bootstrap-unresolved' })]),
    )
  })

  it.each([
    ['unrelated re-export', `export { ${handle} } from './other';`],
    ['aliased re-export', `export { ${handle} as application } from './other';`],
    ['unrelated exported name', `const other = 1; export { other as ${handle} };`],
    ['namespace re-export', `export * as ${handle} from './other';`],
    ['type-only export', `export type { ${handle} };`],
    ['type-only specifier', `export { type ${handle} };`],
    ['type-only alias', `export type { ${handle} as Application };`],
    ['type-only re-export', `export type { ${handle} } from './other';`],
    ['mixed export', `const other = 1; export { other, type ${handle} };`],
    ['unrelated factory re-export', `export { ${factoryName} } from './other';`],
    ['type-only factory export', `export type { ${factoryName} };`],
  ])('preserves unrelated exports: %s', async (_name, suffix) => {
    const result = await analyze(`${declaration} ${completion} ${suffix}`)

    expect(result.applicationEntries).toHaveLength(1)
    expect(result.status).toBe('complete')
    expect(result.diagnostics).toEqual([])
  })
})
