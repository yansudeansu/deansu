import { createReactScriptInterpreter } from '@deansu/adapter-react'
import { createVueScriptInterpreter } from '@deansu/adapter-vue'

import { describe, expect, it } from 'vitest'
import { createScriptAdapter } from '@deansu/script-analysis'

const adapter = createScriptAdapter([createReactScriptInterpreter(), createVueScriptInterpreter()])

const frameworks = [
  {
    name: 'React',
    imports: "import { createRoot } from 'react-dom/client';",
    handle: 'root',
    factory: 'createRoot(container)',
    completion: 'root.render(App)',
  },
  {
    name: 'Vue',
    imports: "import { createApp } from 'vue';",
    handle: 'app',
    factory: 'createApp(App)',
    completion: "app.mount('#app')",
  },
]

describe.each(frameworks)(
  '$name namespace export classification',
  ({ imports, handle, factory, completion }) => {
    async function analyze(declaration: string, namespace = '') {
      return adapter.analyze({
        uri: 'file:///workspace/arbitrary.ts',
        languageId: 'typescript',
        content: [imports, declaration, namespace, completion].join('\n'),
      })
    }

    it('preserves handles with unrelated namespace exports', async () => {
      const result = await analyze(
        `const ${handle} = ${factory};`,
        `namespace Routes { export const ${handle} = 1; }`,
      )

      expect(result.applicationEntries).toHaveLength(1)
      expect(result.status).toBe('complete')
      expect(result.diagnostics).toEqual([])
    })

    it('preserves handles with shadowed namespace references', async () => {
      const result = await analyze(
        `const ${handle} = ${factory};`,
        `namespace Routes {
          export const ${handle} = 1;
          consume(${handle});
        }`,
      )

      expect(result.applicationEntries).toHaveLength(1)
      expect(result.status).toBe('complete')
      expect(result.diagnostics).toEqual([])
    })

    it('rejects genuine outer handle escapes inside namespaces', async () => {
      const result = await analyze(
        `const ${handle} = ${factory};`,
        `namespace Routes {
          export const exposed = ${handle};
        }`,
      )

      expect(result.applicationEntries ?? []).toEqual([])
      expect(result.status).toBe('partial')
      expect(result.diagnostics).toEqual(
        expect.arrayContaining([expect.objectContaining({ code: 'bootstrap-unresolved' })]),
      )
    })

    it('continues rejecting direct module-level runtime exports', async () => {
      const result = await analyze(`export const ${handle} = ${factory};`)

      expect(result.applicationEntries ?? []).toEqual([])
      expect(result.status).toBe('partial')
      expect(result.diagnostics).toEqual(
        expect.arrayContaining([expect.objectContaining({ code: 'bootstrap-unresolved' })]),
      )
    })
  },
)
