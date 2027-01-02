import { describe, expect, it } from 'vitest'
import { vueAdapter } from '../src/index.js'

async function analyze(content: string) {
  return vueAdapter.analyze({
    uri: 'file:///project/Card.vue',
    languageId: 'vue',
    content,
  })
}

describe('Vue authored stylesheet imports', () => {
  it.each(['', ' setup'])(
    'preserves unresolved dynamic requests in script%s',
    async (attributes) => {
      const expressions = ['path', '`./themes/${name}.css`', "'./themes/' + name + '.css'"]

      const requests = expressions.map((expression) => `import(${expression})`)

      const content = [
        '\uFEFF',
        `<script${attributes} lang="ts">`,
        "import './base.css'",
        "const literal = () => import('./feature.ts')",
        ...requests.map((request, index) => `const load${index} = () => ${request}`),
        'const ordinary = () => loader.import(path)',
        '</script>',
        '<template><article class="card" /></template>',
      ].join('\n')

      const result = await analyze(content)

      expect(result.status).toBe('complete')

      expect(result.externalStyleReferences).toHaveLength(1)
      expect(result.externalStyleReferences?.[0]?.specifier).toBe('./base.css')

      expect(result.moduleImports).toHaveLength(1)
      expect(result.moduleImports?.[0]).toMatchObject({
        specifier: './feature.ts',
        dependencyKind: 'dynamic',
      })

      expect(result.unresolvedDynamicImports).toHaveLength(3)

      for (const [index, reference] of (result.unresolvedDynamicImports ?? []).entries()) {
        expect(reference).not.toHaveProperty('specifier')
        expect(reference.location.uri).toBe('file:///project/Card.vue')
        expect(reference.argumentLocation.uri).toBe('file:///project/Card.vue')

        expect(
          content.slice(reference.location.range.start.offset, reference.location.range.end.offset),
        ).toBe(requests[index])

        expect(
          content.slice(
            reference.argumentLocation.range.start.offset,
            reference.argumentLocation.range.end.offset,
          ),
        ).toBe(expressions[index])
      }
    },
  )

  it.each(['', ' setup'])(
    'preserves dynamic dependency evidence in script%s',
    async (attributes) => {
      const content = `\uFEFF
<script${attributes} lang="ts">
import './base.css'
const loadTheme = () => import('./theme.css')
const loadFeature = () => import('./feature.ts')
const loadModule = () => import(\`./Card.module.css?inline\`)
const ordinary = () => loader.import('./ignored.css')
</script>
<template><article class="card" /></template>`

      const result = await analyze(content)

      expect(result.status).toBe('complete')

      expect(result.externalStyleReferences).toHaveLength(3)

      expect(result.externalStyleReferences).toMatchObject([
        {
          specifier: './base.css',
          scopes: [{ kind: 'global' }],
        },
        {
          specifier: './theme.css',
          dependencyKind: 'dynamic',
          resolutionMode: 'module',
          languageId: 'css',
          scopes: [{ kind: 'global' }],
        },
        {
          specifier: './Card.module.css?inline',
          dependencyKind: 'dynamic',
          resolutionMode: 'module',
          languageId: 'css',
          scopes: [{ kind: 'unknown' }],
        },
      ])

      expect(result.externalStyleReferences?.[0]?.dependencyKind).toBeUndefined()

      expect(result.moduleImports).toHaveLength(1)

      expect(result.moduleImports?.[0]).toMatchObject({
        specifier: './feature.ts',
        dependencyKind: 'dynamic',
      })

      const references = [
        ...(result.externalStyleReferences ?? []).filter(
          ({ dependencyKind }) => dependencyKind === 'dynamic',
        ),
        ...(result.moduleImports ?? []),
      ]

      expect(references).toHaveLength(3)

      for (const reference of references) {
        expect(reference.location.uri).toBe('file:///project/Card.vue')
        expect(reference.specifierLocation.uri).toBe('file:///project/Card.vue')

        expect(
          content.slice(
            reference.specifierLocation.range.start.offset,
            reference.specifierLocation.range.end.offset,
          ),
        ).toBe(reference.specifier)

        const authored = content.slice(
          reference.location.range.start.offset,
          reference.location.range.end.offset,
        )

        expect(authored.startsWith('import(')).toBe(true)
        expect(authored.endsWith(')')).toBe(true)
        expect(authored).toContain(reference.specifier)
      }
    },
  )

  it.each(['', ' setup', ' lang="ts"', ' setup lang="ts"'])(
    'discovers imports and preserves source locations in script%s',
    async (attributes) => {
      const content = `\uFEFF
<template><article class="card" /></template>
<script${attributes}>
import './global.css'
</script>`

      const result = await analyze(content)
      const reference = result.externalStyleReferences?.[0]

      expect(result.status).toBe('complete')
      expect(result.externalStyleReferences).toHaveLength(1)
      expect(reference).toMatchObject({
        specifier: './global.css',
        resolutionMode: 'module',
        languageId: 'css',
        scopes: [{ kind: 'global' }],
      })

      if (!reference) {
        throw new Error('Expected stylesheet reference')
      }

      expect(reference.component).toBeUndefined()
      expect(reference.location.uri).toBe('file:///project/Card.vue')
      expect(
        content.slice(reference.location.range.start.offset, reference.location.range.end.offset),
      ).toBe("import './global.css'")

      expect(
        content.slice(
          reference.specifierLocation.range.start.offset,
          reference.specifierLocation.range.end.offset,
        ),
      ).toBe('./global.css')
    },
  )

  it('preserves authored order across script and style resources', async () => {
    const result = await analyze(`
<style src="./first.css"></style>
<script setup>
import './shared.css'
</script>
<script>
import './shared.css'
</script>
<template><article /></template>
<style scoped>
.card { color: red; }
</style>
<style src="./last.css"></style>
`)

    expect(result.status).toBe('complete')
    expect(result.styleBlocks).toHaveLength(1)
    expect(result.externalStyleReferences?.map(({ specifier }) => specifier)).toEqual([
      './first.css',
      './shared.css',
      './shared.css',
      './last.css',
    ])
  })

  it('preserves CSS module uncertainty and ignores non-stylesheet imports', async () => {
    const result = await analyze(`
<script setup lang="ts">
import styles from './Card.module.css'
import './tokens.scss'
import type Styles from './types.css'
import Card from './Card.vue'
</script>
<template><Card /></template>
`)

    expect(result.status).toBe('complete')
    expect(result.externalStyleReferences).toMatchObject([
      {
        specifier: './Card.module.css',
        languageId: 'css',
        scopes: [{ kind: 'unknown' }],
      },
      {
        specifier: './tokens.scss',
        languageId: 'scss',
        scopes: [{ kind: 'global' }],
      },
    ])
  })

  it('retains recoverable markup when script import discovery fails', async () => {
    const result = await analyze(`
<script>
import './invalid.css
</script>
<template><article class="card" /></template>
`)

    expect(result.status).toBe('partial')
    expect(result.elements).toBeDefined()
    expect(result.externalStyleReferences).toEqual([])
    expect(result.diagnostics).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          code: 'vue-script-import-discovery-unavailable',
        }),
      ]),
    )
  })
})
