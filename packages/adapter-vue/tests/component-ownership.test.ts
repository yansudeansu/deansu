import type { SourceDocument } from '@deansu/contracts'
import { describe, expect, it } from 'vitest'
import { vueAdapter } from '../src/index.js'

describe('Vue component ownership', () => {
  it('associates class references with their declaring component', async () => {
    const document: SourceDocument = {
      uri: 'file:///Example.vue',
      languageId: 'vue',
      content: '<template><div class="card"><span class="label" /></div></template>',
    }

    const result = await vueAdapter.analyze(document)

    expect(result.status).toBe('complete')
    expect(result.classReferences).toHaveLength(2)

    for (const reference of result.classReferences) {
      expect(reference.component).toEqual({
        uri: document.uri,
        range: {
          start: { line: 0, column: 0, offset: 0 },
          end: {
            line: 0,
            column: document.content.length,
            offset: document.content.length,
          },
        },
      })
    }
  })

  it('uses the same owner for class references and scoped styles', async () => {
    const document: SourceDocument = {
      uri: 'file:///Example.vue',
      languageId: 'vue',
      content:
        '<template>\r\n  <div class="card" />\r\n</template>\r\n' +
        '<style scoped>\r\n.card { color: red; }\r\n</style>',
    }

    const result = await vueAdapter.analyze(document)
    const scope = result.styleBlocks[0]?.scopes[0]

    expect(result.status).toBe('complete')
    expect(scope?.kind).toBe('component')
    expect(result.classReferences).toHaveLength(1)

    if (scope?.kind !== 'component') {
      throw new Error('Expected a component scope')
    }

    expect(result.classReferences[0]?.component).toEqual(scope.owner)

    expect(
      document.content.slice(scope.owner.range.start.offset, scope.owner.range.end.offset),
    ).toBe(document.content)
  })

  it('preserves ownership for components with global styles', async () => {
    const document: SourceDocument = {
      uri: 'file:///Example.vue',
      languageId: 'vue',
      content: '<template><div class="card" /></template>' + '<style>.card { color: red; }</style>',
    }

    const result = await vueAdapter.analyze(document)

    expect(result.status).toBe('complete')
    expect(result.styleBlocks[0]?.scopes).toEqual([{ kind: 'global' }])
    expect(result.classReferences[0]?.component?.uri).toBe(document.uri)
  })

  it('distinguishes ownership across component documents', async () => {
    const content = '<template><div class="label" /></template>'

    const first = await vueAdapter.analyze({
      uri: 'file:///First.vue',
      languageId: 'vue',
      content,
    })

    const second = await vueAdapter.analyze({
      uri: 'file:///Second.vue',
      languageId: 'vue',
      content,
    })

    expect(first.classReferences[0]?.component?.uri).toBe('file:///First.vue')
    expect(second.classReferences[0]?.component?.uri).toBe('file:///Second.vue')
    expect(first.classReferences[0]?.component).not.toEqual(second.classReferences[0]?.component)
  })
})
