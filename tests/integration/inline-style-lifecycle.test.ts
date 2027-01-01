import { describe, expect, it, vi } from 'vitest'
import { cssAdapter } from '../../packages/adapter-css/src/index.js'
import { htmlAdapter } from '../../packages/adapter-html/src/index.js'
import {
  createAdapterRegistry,
  createDocumentAnalysisIndex,
} from '../../packages/core/src/index.js'

const uri = 'file:///project/notification.html'

function notification(color?: string) {
  return {
    uri,
    languageId: 'html',
    content: color
      ? `<aside style="color: ${color}">Notification</aside>`
      : '<aside>Notification</aside>',
  }
}

function createFixture() {
  if (!cssAdapter.analyzeDeclarationList) {
    throw new Error('Expected CSS declaration-list analysis')
  }

  const parse = cssAdapter.analyzeDeclarationList
  const interpret = vi.fn(parse)

  const registry = createAdapterRegistry([
    htmlAdapter,
    { ...cssAdapter, analyzeDeclarationList: interpret },
  ])

  const index = createDocumentAnalysisIndex({
    embeddedStyles: { registry },
  })

  function values() {
    return index
      .listInlineStyles(uri)
      .flatMap(({ declarations }) => declarations.map(({ value }) => value))
  }

  function delayNextInterpretation() {
    const started = Promise.withResolvers<undefined>()
    const release = Promise.withResolvers<undefined>()

    interpret.mockImplementationOnce(async (document) => {
      started.resolve(undefined)
      await release.promise
      return parse(document)
    })

    return { started: started.promise, release: () => release.resolve(undefined) }
  }

  return { index, interpret, values, delayNextInterpretation }
}

describe('Inline style analysis lifecycle', () => {
  it('replaces stale declarations and removes deleted inline styles', async () => {
    const { index, values } = createFixture()

    await index.update(notification('red'), htmlAdapter)
    expect(values()).toEqual(['red'])

    await index.update(notification('blue'), htmlAdapter)
    expect(values()).toEqual(['blue'])

    await index.update(notification(), htmlAdapter)

    expect(index.listInlineStyles(uri)).toEqual([])
    expect(index.listInlineStyles()).toEqual([])
  })

  it('reuses successful analysis for unchanged content', async () => {
    const { index, interpret, values } = createFixture()

    const first = await index.update(notification('red'), htmlAdapter)
    const second = await index.update(notification('red'), htmlAdapter)

    expect(first.kind).toBe('updated')
    expect(second.kind).toBe('unchanged')
    expect(interpret).toHaveBeenCalledTimes(1)
    expect(values()).toEqual(['red'])
  })

  it('retries failed inline interpretation without source edits', async () => {
    const { index, interpret, values } = createFixture()

    interpret.mockImplementationOnce(() => {
      throw new Error('Temporary declaration parser failure')
    })

    await index.update(notification('red'), htmlAdapter)

    expect(index.listInlineStyles(uri)[0]?.status).toBe('failed')
    expect(values()).toEqual([])

    const retry = await index.update(notification('red'), htmlAdapter)

    expect(retry.kind).toBe('updated')
    expect(interpret).toHaveBeenCalledTimes(2)
    expect(index.listInlineStyles(uri)[0]?.status).toBe('complete')
    expect(values()).toEqual(['red'])
  })

  it('prevents older inline results from replacing newer edits', async () => {
    const { index, values, delayNextInterpretation } = createFixture()
    const { started, release } = delayNextInterpretation()

    const older = index.update(notification('red'), htmlAdapter)

    expect(await Promise.race([started, older])).toBeUndefined()

    const newer = await index.update(notification('blue'), htmlAdapter)

    expect(newer.kind).toBe('updated')
    expect(values()).toEqual(['blue'])

    release()

    expect(await older).toEqual({ kind: 'superseded' })
    expect(values()).toEqual(['blue'])
  })

  it('does not restore removed documents after inline parsing completes', async () => {
    const { index, delayNextInterpretation } = createFixture()
    const { started, release } = delayNextInterpretation()

    const pending = index.update(notification('red'), htmlAdapter)

    expect(await Promise.race([started, pending])).toBeUndefined()
    expect(index.remove(uri)).toBe(true)

    release()

    expect(await pending).toEqual({ kind: 'superseded' })
    expect(index.has(uri)).toBe(false)
    expect(index.listInlineStyles()).toEqual([])
  })

  it('cancels pending interpretation when committed content is restored', async () => {
    const { index, values, delayNextInterpretation } = createFixture()

    await index.update(notification('blue'), htmlAdapter)

    const { started, release } = delayNextInterpretation()
    const pending = index.update(notification('red'), htmlAdapter)

    expect(await Promise.race([started, pending])).toBeUndefined()

    const restored = await index.update(notification('blue'), htmlAdapter)

    expect(restored.kind).toBe('unchanged')

    release()

    expect(await pending).toEqual({ kind: 'superseded' })
    expect(values()).toEqual(['blue'])
  })
})
