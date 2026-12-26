import type { SourceLocation } from '@deansu/contracts'
import { describe, expect, it, onTestFinished, vi } from 'vitest'
import { createApp, h, nextTick, ref, shallowRef } from 'vue'
import PlaygroundDependencyGraph from '../src/components/PlaygroundDependencyGraph.vue'
import { createPlaygroundAnalysis } from '../src/playground/analysis.js'

async function mountGraph(html = '', css = '') {
  const analysis = createPlaygroundAnalysis()

  async function analyze(html: string, css: string) {
    const update = await analysis.analyze({ html, css })

    if (update.kind !== 'completed') {
      throw new Error('Expected completed playground analysis')
    }

    return update.result
  }

  const result = shallowRef(await analyze(html, css))
  const disabled = ref(false)
  const navigate = vi.fn<(location: SourceLocation) => void>()
  const container = document.createElement('div')

  document.body.append(container)

  const app = createApp({
    render: () =>
      h(PlaygroundDependencyGraph, {
        result: result.value,
        disabled: disabled.value,
        onNavigate: navigate,
      }),
  })

  app.mount(container)

  onTestFinished(() => {
    app.unmount()
    container.remove()
  })

  function get<T extends HTMLElement>(selector: string): T {
    const element = container.querySelector<T>(selector)

    if (!element) {
      throw new Error('Missing ' + selector)
    }

    return element
  }

  async function select(label: string) {
    const node = Array.from(container.querySelectorAll<HTMLButtonElement>('[data-node-id]')).find(
      (button) => button.getAttribute('aria-label') === label,
    )

    if (!node) {
      throw new Error('Missing graph node: ' + label)
    }

    node.click()
    await nextTick()
  }

  async function update(html: string, css: string) {
    result.value = await analyze(html, css)
    await nextTick()
  }

  function selection() {
    return container.querySelector<HTMLElement>('[aria-label="Selected graph node"]')
  }

  function rows() {
    return Array.from(
      container.querySelectorAll<HTMLElement>('.playground-dependency-graph__relationship'),
    )
  }

  function previous() {
    return get<HTMLButtonElement>('button[aria-label="Previous selected node relationship page"]')
  }

  function next() {
    return get<HTMLButtonElement>('button[aria-label="Next selected node relationship page"]')
  }

  return {
    result,
    disabled,
    navigate,
    get,
    select,
    update,
    selection,
    rows,
    previous,
    next,
  }
}

describe('PlaygroundDependencyGraph selection panel', () => {
  it('does not display selection details before selecting a node', async () => {
    const { selection } = await mountGraph()

    expect(selection()).toBeNull()
  })

  it('displays an isolated document without inventing relationships', async () => {
    const { select, selection, rows } = await mountGraph()

    await select('index.html, Markup document')

    expect(selection()?.textContent).toContain('No relationships discovered.')
    expect(rows()).toHaveLength(0)
  })

  it('emits the original source location of a selected occurrence', async () => {
    const { result, navigate, select, get } = await mountGraph(
      '<button class="button">Save</button>',
      '.button { color: blue; }',
    )

    await select('.button, Class definition')

    get('[aria-label="Selected graph node"] button[aria-label^="Go to styles.css:"]').click()

    expect(navigate).toHaveBeenCalledExactlyOnceWith(
      result.value.findings.classes.definitions[0]?.location,
    )
  })

  it('prevents source navigation while analysis is disabled', async () => {
    const { disabled, navigate, select, get } = await mountGraph(
      '<button class="button">Save</button>',
      '.button { color: blue; }',
    )

    await select('.button, Class definition')

    disabled.value = true
    await nextTick()

    const source = get<HTMLButtonElement>(
      '[aria-label="Selected graph node"] button[aria-label^="Go to styles.css:"]',
    )

    expect(source.disabled).toBe(true)

    source.click()

    expect(navigate).not.toHaveBeenCalled()
  })

  it('preserves a selected symbol across analysis updates', async () => {
    const { select, update, selection, rows } = await mountGraph(
      '<div class="card"></div>',
      '.card { color: blue; }',
    )

    await select('.card, Class')

    expect(rows()).toHaveLength(2)

    await update('<div class="card"></div>', '.card { color: red; } .card:hover { color: blue; }')

    expect(selection()?.textContent).toContain('.card')
    expect(rows()).toHaveLength(3)
  })

  it('clears selection when the selected node disappears', async () => {
    const { select, update, selection } = await mountGraph(
      '<div class="card"></div>',
      '.card { color: blue; }',
    )

    await select('.card, Class')

    expect(selection()).not.toBeNull()

    await update('', '')

    expect(selection()).toBeNull()
  })

  it('paginates relationships without losing occurrences', async () => {
    const html = '<div class="card"></div>'.repeat(23)
    const { select, selection, rows, previous, next } = await mountGraph(html, '.card {}')

    await select('.card, Class')

    expect(rows()).toHaveLength(10)
    expect(selection()?.textContent).toContain('Page 1 of 3')
    expect(previous().disabled).toBe(true)

    const first = rows().map((row) => row.textContent)

    next().click()
    await nextTick()

    expect(rows()).toHaveLength(10)
    expect(selection()?.textContent).toContain('Page 2 of 3')

    const second = rows().map((row) => row.textContent)

    next().click()
    await nextTick()

    expect(rows()).toHaveLength(4)
    expect(selection()?.textContent).toContain('Page 3 of 3')
    expect(next().disabled).toBe(true)

    const third = rows().map((row) => row.textContent)

    expect(new Set([...first, ...second, ...third]).size).toBe(24)

    previous().click()
    await nextTick()

    expect(rows().map((row) => row.textContent)).toEqual(second)
  })

  it('clamps the current page when relationships are removed', async () => {
    const { select, update, selection, rows, next } = await mountGraph(
      '<div class="card"></div>'.repeat(23),
      '.card {}',
    )

    await select('.card, Class')

    next().click()
    await nextTick()
    next().click()
    await nextTick()

    expect(selection()?.textContent).toContain('Page 3 of 3')

    await update('<div class="card"></div>'.repeat(12), '.card {}')

    expect(selection()?.textContent).toContain('Page 2 of 2')
    expect(rows()).toHaveLength(3)
    expect(next().disabled).toBe(true)
  })

  it('resets pagination when selecting a different node', async () => {
    const { select, selection, next } = await mountGraph(
      '<div class="card other"></div>'.repeat(23),
      '.card {} .other {}',
    )

    await select('.card, Class')

    next().click()
    await nextTick()

    expect(selection()?.textContent).toContain('Page 2 of 3')

    await select('.other, Class')

    expect(selection()?.textContent).toContain('.other')
    expect(selection()?.textContent).toContain('Page 1 of 3')
  })

  it('disables pagination while analysis is disabled', async () => {
    const { select, disabled, previous, next } = await mountGraph(
      '<div class="card"></div>'.repeat(23),
      '.card {}',
    )

    await select('.card, Class')

    next().click()
    await nextTick()

    disabled.value = true
    await nextTick()

    expect(previous().disabled).toBe(true)
    expect(next().disabled).toBe(true)
  })

  it.each([
    ['var(--missing)', 'No fallback'],
    ['var(--missing,)', 'Empty fallback'],
    ['var(--missing,   )', 'Whitespace fallback'],
    ['var(--missing, blue)', 'Fallback: blue'],
    ['var(--missing, var(--secondary, blue))', 'Fallback: var(--secondary, blue)'],
  ])('describes the fallback in %s', async (value, expected) => {
    const { select, selection } = await mountGraph(
      '<div class="card"></div>',
      `.card { color: ${value}; }`,
    )

    await select('--missing, Potentially unresolved reference')

    expect(selection()?.textContent).toContain(expected)
  })

  it('displays inferred dependency evidence', async () => {
    const { result, select, selection } = await mountGraph(
      '<div class="card"></div>',
      ':root { --accent: blue; } .card { color: var(--accent); }',
    )

    await select('--accent, Custom property reference')

    const dependency = result.value.findings.customProperties.dependencies[0]

    if (!dependency) {
      throw new Error('Expected dependency evidence')
    }
    expect(selection()?.textContent).toContain('Depends on')
    expect(selection()?.textContent).toContain(dependency.evidence.reason)
  })

  it('displays potential cycle relationships', async () => {
    const { select, selection } = await mountGraph(
      '',
      ':root { --first: var(--second); --second: var(--first); }',
    )

    await select('--second, Custom property reference')

    expect(selection()?.textContent).toContain('Potential cycle')
  })

  it('displays potential conflict evidence and overlapping properties', async () => {
    const { result, select, rows } = await mountGraph(
      '<button class="button primary">Save</button>',
      '.button { color: blue; } .button.primary { color: red; }',
    )

    await select('.button — color: blue, Potential conflict candidate')

    const conflict = result.value.findings.potentialStyleConflicts[0]
    const row = rows().find((item) => item.textContent?.includes('Potential conflict'))

    if (!conflict) {
      throw new Error('Expected conflict evidence')
    }
    expect(row?.textContent).toContain('.button.primary — color: red')
    expect(row?.querySelector('.ui-text--code')?.textContent).toBe('color')
    expect(row?.textContent).toContain(conflict.evidence.reason)
  })
})
