import { describe, expect, it } from 'vitest'
import { svelteAdapter } from '../src/index.js'

async function analyze(content: string) {
  return svelteAdapter.analyze({
    uri: 'file:///project/Card.svelte',
    languageId: 'svelte',
    content,
  })
}

describe('Svelte authored stylesheet imports', () => {
  it('discovers ordinary stylesheet imports', async () => {
    const result = await analyze(`
<script>
  import './global.css'
</script>
<div class="card">Card</div>
`)

    expect(result.status).toBe('complete')
    expect(result.externalStyleReferences).toMatchObject([
      {
        resolutionMode: 'module',
        specifier: './global.css',
        languageId: 'css',
        scopes: [{ kind: 'global' }],
      },
    ])
  })

  it.each([
    ['module', 'instance'],
    ['instance', 'module'],
  ])('preserves authored script order: %s before %s', async (first, second) => {
    const script = (kind: string) =>
      `<script${kind === 'module' ? ' module' : ''}>
  import './${kind}.css'
</script>`

    const result = await analyze(`${script(first)}\n${script(second)}\n<div />`)

    expect(result.status).toBe('complete')
    expect(result.externalStyleReferences?.map(({ specifier }) => specifier)).toEqual([
      `./${first}.css`,
      `./${second}.css`,
    ])

    expect(result.externalStyleReferences?.map(({ resolutionMode }) => resolutionMode)).toEqual([
      'module',
      'module',
    ])
  })

  it('preserves stylesheet languages and CSS module uncertainty', async () => {
    const result = await analyze(`
<script lang="ts">
  import styles from './Card.module.css'
  import './tokens.scss'
  import './theme.less'
  import Card from './Card.svelte'
</script>
<Card />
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
      {
        specifier: './theme.less',
        languageId: 'less',
        scopes: [{ kind: 'global' }],
      },
    ])
  })

  it('ignores type-only and non-stylesheet imports', async () => {
    const result = await analyze(`
<script lang="ts">
  import type Styles from './types.css'
  import Card from './Card.svelte'
  import './helpers.ts'
</script>
<Card />
`)

    expect(result.status).toBe('complete')
    expect(result.externalStyleReferences).toEqual([])
  })

  it('preserves repeated authored stylesheet occurrences', async () => {
    const result = await analyze(`
<script module>
  import './shared.css'
</script>
<script>
  import './shared.css'
</script>
<div />
`)

    expect(result.status).toBe('complete')
    expect(result.externalStyleReferences?.map(({ specifier }) => specifier)).toEqual([
      './shared.css',
      './shared.css',
    ])

    const offsets = result.externalStyleReferences?.map(
      ({ location }) => location.range.start.offset,
    )

    expect(new Set(offsets).size).toBe(2)
  })

  it.each(['', '\uFEFF'])('preserves original source locations with prefix %j', async (prefix) => {
    const content =
      prefix +
      `
<script>
  import './global.css'
</script>
<div />
`

    const result = await analyze(content)
    const reference = result.externalStyleReferences?.[0]

    expect(result.status).toBe('complete')

    if (!reference) {
      throw new Error('Expected authored stylesheet reference')
    }

    for (const location of [reference.location, reference.specifierLocation]) {
      expect(location.uri).toBe('file:///project/Card.svelte')
    }

    expect(
      content.slice(reference.location.range.start.offset, reference.location.range.end.offset),
    ).toBe("import './global.css'")

    expect(
      content.slice(
        reference.specifierLocation.range.start.offset,
        reference.specifierLocation.range.end.offset,
      ),
    ).toBe('./global.css')
  })

  it('preserves embedded styles alongside script imports', async () => {
    const result = await analyze(`
<script>
  import './global.css'
</script>
<div class="card">Card</div>
<style>
  .card { color: red; }
</style>
`)

    expect(result.status).toBe('complete')
    expect(result.styleBlocks).toHaveLength(1)
    expect(result.externalStyleReferences).toHaveLength(1)
  })
})
