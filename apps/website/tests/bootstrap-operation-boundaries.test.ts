import { createAngularScriptInterpreter } from '@deansu/adapter-angular'
import { createSvelteScriptInterpreter } from '@deansu/adapter-svelte'

import { describe, expect, it } from 'vitest'
import { createScriptAdapter } from '@deansu/script-analysis'

const adapter = createScriptAdapter([
  createAngularScriptInterpreter(),
  createSvelteScriptInterpreter(),
])

async function analyze(content: string) {
  return adapter.analyze({
    uri: 'file:///workspace/arbitrary.ts',
    languageId: 'typescript',
    content,
  })
}

describe.each(['mount', 'hydrate'])('Svelte %s target validation boundaries', (operation) => {
  it.each([
    '{ target: [] }',
    '{ target: void 0 }',
    '{ target: null as any }',
    '{} as any',
    '{ ...options, target: null as any }',
    '{ target: (null!) }',
    '{ target: null satisfies any }',
    '{ target: <any>null }',
    '{ target: [] as any }',
    '({ props: {} }) as any',
  ])('rejects statically invalid options: %s', async (options) => {
    const result = await analyze(`
        import { ${operation} } from 'svelte';
        ${operation}(App, ${options});
      `)

    expect(result.applicationEntries ?? []).toEqual([])
    expect(result.status).toBe('partial')
    expect(result.diagnostics).toEqual(
      expect.arrayContaining([expect.objectContaining({ code: 'bootstrap-unresolved' })]),
    )
  })

  it.each([
    'options',
    'options as any',
    '{ target: container }',
    '{ target: container as HTMLElement }',
    '{ target: container! }',
    '{ target: container satisfies HTMLElement }',
    '{ ...options }',
    '{ [key]: value }',
    '{ target: null as any, ...options }',
    '{ ...options, target: container as HTMLElement }',
    '{ target: null, [key]: value }',
    '{ target: null as any, target: container }',
  ])('preserves potentially valid options: %s', async (options) => {
    const result = await analyze(`
        import { ${operation} } from 'svelte';
        ${operation}(App, ${options});
      `)

    expect(result.applicationEntries).toHaveLength(1)
    expect(result.status).toBe('complete')
    expect(result.diagnostics).toEqual([])
  })
})

const angularPlatforms = [
  {
    factory: 'platformBrowser',
    module: '@angular/platform-browser',
  },
  {
    factory: 'platformBrowserDynamic',
    module: '@angular/platform-browser-dynamic',
  },
]

describe.each(angularPlatforms)('Angular $factory completion evidence', ({ factory, module }) => {
  const prefix = `
      import { ${factory} } from '${module}';
      const platform = ${factory}();
    `

  const valid = 'platform.bootstrapModule(First)'
  const second = 'platform.bootstrapModule(Second)'
  const incomplete = 'platform.bootstrapModule()'
  const spread = 'platform.bootstrapModule(...modules)'

  it.each([
    [valid, incomplete],
    [incomplete, valid],
    [valid, spread],
    [spread, valid],
  ])('retains valid and unresolved evidence: %s; %s', async (first, last) => {
    const content = `${prefix}\n${first};\n${last};`
    const result = await analyze(content)

    expect(result.applicationEntries).toHaveLength(1)
    expect(result.status).toBe('partial')

    const unresolved = result.diagnostics.filter(
      (diagnostic) => diagnostic.code === 'bootstrap-unresolved',
    )

    expect(unresolved).toHaveLength(1)

    const location = unresolved[0]?.location
    expect(location).toBeDefined()

    if (!location) {
      throw new Error('Missing unresolved completion location')
    }

    const authoredOperation = content.slice(location.range.start.offset, location.range.end.offset)

    expect(authoredOperation).toBe(first === valid ? last : first)

    const entry = result.applicationEntries?.[0]
    expect(entry).toBeDefined()

    if (!entry) {
      throw new Error('Missing confirmed application entry')
    }

    expect(content.slice(entry.location.range.start.offset, entry.location.range.end.offset)).toBe(
      valid,
    )
  })

  it('retains independent valid completions without diagnostics', async () => {
    const content = `${prefix}\n${valid};\n${second};`
    const result = await analyze(content)

    expect(result.applicationEntries).toHaveLength(2)
    expect(result.status).toBe('complete')
    expect(result.diagnostics).toEqual([])

    expect(
      result.applicationEntries?.map((entry) =>
        content.slice(entry.location.range.start.offset, entry.location.range.end.offset),
      ),
    ).toEqual([valid, second])
  })

  it('retains distinct incomplete completions alongside a valid entry', async () => {
    const content = `${prefix}\n${incomplete};\n${valid};\n${spread};`
    const result = await analyze(content)

    expect(result.applicationEntries).toHaveLength(1)
    expect(result.status).toBe('partial')

    const unresolved = result.diagnostics.filter(
      (diagnostic) => diagnostic.code === 'bootstrap-unresolved',
    )

    expect(unresolved).toHaveLength(2)

    const operations = unresolved.map((diagnostic) => {
      const location = diagnostic.location

      if (!location) {
        throw new Error('Missing unresolved completion location')
      }

      return content.slice(location.range.start.offset, location.range.end.offset)
    })

    expect(operations).toEqual([incomplete, spread])
  })
})

describe.each(['mount', 'hydrate'])('Svelte %s invalid options consistency', (operation) => {
  it.each([
    'void 0',
    '(void 0) as any',
    '(void 0)!',
    '(void 0) satisfies any',
    'void getOptions()',
  ])('rejects invalid options: %s', async (options) => {
    const result = await analyze(`
        import { ${operation} } from 'svelte';
        ${operation}(App, ${options});
      `)

    expect(result.applicationEntries ?? []).toEqual([])
    expect(result.status).toBe('partial')
    expect(result.diagnostics).toEqual(
      expect.arrayContaining([expect.objectContaining({ code: 'bootstrap-unresolved' })]),
    )
  })

  it.each([
    'getOptions()',
    'getOptions() as any',
    'options!',
    '{ ...options }',
    '{ [key]: value }',
    '{ target: void 0, ...options }',
    '{ ...options, target: container }',
  ])('preserves opaque options: %s', async (options) => {
    const result = await analyze(`
        import { ${operation} } from 'svelte';
        ${operation}(App, ${options});
      `)

    expect(result.applicationEntries).toHaveLength(1)
    expect(result.status).toBe('complete')
    expect(result.diagnostics).toEqual([])
  })
})

describe.each(angularPlatforms)(
  'Angular $factory unsupported completion wrappers',
  ({ factory, module }) => {
    const prefix = `
      import { ${factory} } from '${module}';
      const platform = ${factory}();
    `

    const valid = 'platform.bootstrapModule(First)'
    const completion = 'platform.bootstrapModule(Second)'

    const unsupported = [
      `${completion}.catch(...handlers)`,
      `${completion}.unknown()`,
      `${completion}['catch'](handler)`,
      `${completion}.then(handler).unknown()`,
    ]

    it.each(unsupported)('retains unresolved evidence in isolation: %s', async (operation) => {
      const result = await analyze(`${prefix}\n${operation};`)

      expect(result.applicationEntries ?? []).toEqual([])
      expect(result.status).toBe('partial')
      expect(
        result.diagnostics.filter((diagnostic) => diagnostic.code === 'bootstrap-unresolved'),
      ).toHaveLength(1)
    })

    it.each(
      unsupported.flatMap((operation) => [
        [valid, operation],
        [operation, valid],
      ]),
    )('retains independent unresolved evidence: %s; %s', async (first, last) => {
      const content = `${prefix}\n${first};\n${last};`
      const result = await analyze(content)

      expect(result.applicationEntries).toHaveLength(1)
      expect(result.status).toBe('partial')

      const unresolved = result.diagnostics.filter(
        (diagnostic) => diagnostic.code === 'bootstrap-unresolved',
      )

      expect(unresolved).toHaveLength(1)

      const location = unresolved[0]?.location

      if (!location) {
        throw new Error('Missing unresolved completion location')
      }

      expect(content.slice(location.range.start.offset, location.range.end.offset)).toBe(completion)

      const entry = result.applicationEntries?.[0]

      if (!entry) {
        throw new Error('Missing confirmed application entry')
      }

      expect(
        content.slice(entry.location.range.start.offset, entry.location.range.end.offset),
      ).toBe(valid)
    })

    it('retains multiple unsupported operations independently', async () => {
      const content = [
        prefix,
        `${completion}.catch(...handlers);`,
        `${valid};`,
        'platform.bootstrapModule(Third).unknown();',
      ].join('\n')

      const result = await analyze(content)

      expect(result.applicationEntries).toHaveLength(1)
      expect(result.status).toBe('partial')

      const unresolved = result.diagnostics.filter(
        (diagnostic) => diagnostic.code === 'bootstrap-unresolved',
      )

      expect(
        unresolved.map((diagnostic) => {
          const location = diagnostic.location

          if (!location) {
            throw new Error('Missing unresolved completion location')
          }

          return content.slice(location.range.start.offset, location.range.end.offset)
        }),
      ).toEqual([completion, 'platform.bootstrapModule(Third)'])
    })

    it('preserves supported promise wrappers', async () => {
      const content = [
        prefix,
        `${valid}.catch(handler);`,
        `${completion}.then(handler).finally(cleanup);`,
      ].join('\n')

      const result = await analyze(content)

      expect(result.applicationEntries).toHaveLength(2)
      expect(result.status).toBe('complete')
      expect(result.diagnostics).toEqual([])
    })
  },
)
