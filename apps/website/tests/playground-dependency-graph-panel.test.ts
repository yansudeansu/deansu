import type { UiDiagnosticSource } from '@deansu/ui'
import { describe, expect, it, onTestFinished, vi } from 'vitest'
import { createApp, h, nextTick, ref, shallowRef } from 'vue'
import PlaygroundDependencyGraph from '../src/components/PlaygroundDependencyGraph.vue'
import { createPlaygroundAnalyzer } from '../src/playground/analysis.js'
import { presentSourceLocation } from '../src/playground/source-presentation.js'
import { addPlaygroundFile, createPlaygroundWorkspace } from '../src/playground/workspace.js'

async function mountGraph(
  html = '',
  css = '',
  additionalFiles: readonly (readonly [string, string])[] = [],
) {
  const analysis = createPlaygroundAnalyzer()

  async function analyze(html: string, css: string) {
    let workspace = createPlaygroundWorkspace()

    workspace = addPlaygroundFile(
      workspace,
      null,
      'index.html',
      `<!doctype html><html><head><title>Example</title></head><body>${html}</body></html>`,
    )

    workspace = addPlaygroundFile(workspace, null, 'styles.css', css)

    for (const [name, content] of additionalFiles) {
      workspace = addPlaygroundFile(workspace, null, name, content)
    }

    const update = await analysis.analyze(workspace)

    if (update.kind !== 'updated') {
      throw new Error('Expected updated playground analysis')
    }

    return update.result
  }

  const result = shallowRef(await analyze(html, css))
  const disabled = ref(false)
  const navigate = vi.fn<(source: UiDiagnosticSource) => void>()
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
    return container.querySelector<HTMLElement>('[aria-label="Graph relationships"]')
  }

  function rows() {
    return Array.from(container.querySelectorAll<HTMLElement>('.ui-graph-relationships__item'))
  }

  function previous() {
    return get<HTMLButtonElement>('button[aria-label="Previous relationship page"]')
  }

  function next() {
    return get<HTMLButtonElement>('button[aria-label="Next relationship page"]')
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

    expect(selection()?.textContent).toContain('Select a node to explore its relationships.')
  })

  it('displays an isolated document without inventing relationships', async () => {
    const { select, selection, rows } = await mountGraph()

    await select('index.html Document')

    expect(selection()?.textContent).toContain('This node has no relationships.')
    expect(rows()).toHaveLength(0)
  })

  it('emits the original source location of a selected occurrence', async () => {
    const { result, navigate, select, get } = await mountGraph(
      '<button class="button">Save</button>',
      '.button { color: blue; }',
    )

    await select('.button Class definition')

    get('[aria-label="Graph relationships"] button.ui-source-location').click()

    const location = result.value.findings.classes.definitions[0]?.location

    if (!location) {
      throw new Error('Expected class definition location')
    }

    expect(navigate).toHaveBeenCalledExactlyOnceWith(presentSourceLocation(location))
  })

  it('prevents source navigation while analysis is disabled', async () => {
    const { disabled, navigate, select, get } = await mountGraph(
      '<button class="button">Save</button>',
      '.button { color: blue; }',
    )

    await select('.button Class definition')

    disabled.value = true
    await nextTick()

    const source = get<HTMLButtonElement>(
      '[aria-label="Graph relationships"] button.ui-source-location',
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

    await select('.card Class')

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

    await select('.card Class')

    expect(selection()?.textContent).toContain('.card')

    await update('', '')

    expect(selection()?.textContent).toContain('Select a node to explore its relationships.')
  })

  it('paginates relationships without losing occurrences', async () => {
    const html = '<div class="card"></div>'.repeat(43)
    const { select, selection, rows, previous, next } = await mountGraph(html, '.card {}')

    await select('.card Class')

    expect(rows()).toHaveLength(20)
    expect(selection()?.textContent).toContain('Page 1 of 3')
    expect(previous().disabled).toBe(true)

    const first = rows().map((row) => row.textContent)

    next().click()
    await nextTick()

    expect(rows()).toHaveLength(20)
    expect(selection()?.textContent).toContain('Page 2 of 3')

    const second = rows().map((row) => row.textContent)

    next().click()
    await nextTick()

    expect(rows()).toHaveLength(4)
    expect(selection()?.textContent).toContain('Page 3 of 3')
    expect(next().disabled).toBe(true)

    const third = rows().map((row) => row.textContent)

    expect(new Set([...first, ...second, ...third]).size).toBe(44)

    previous().click()
    await nextTick()

    expect(rows().map((row) => row.textContent)).toEqual(second)
  })

  it('clamps the current page when relationships are removed', async () => {
    const { select, update, selection, rows, next } = await mountGraph(
      '<div class="card"></div>'.repeat(43),
      '.card {}',
    )

    await select('.card Class')

    next().click()
    await nextTick()
    next().click()
    await nextTick()

    expect(selection()?.textContent).toContain('Page 3 of 3')

    await update('<div class="card"></div>'.repeat(22), '.card {}')

    expect(selection()?.textContent).toContain('Page 2 of 2')
    expect(rows()).toHaveLength(3)
    expect(next().disabled).toBe(true)
  })

  it('resets pagination when selecting a different node', async () => {
    const { select, selection, next } = await mountGraph(
      '<div class="card other"></div>'.repeat(43),
      '.card {} .other {}',
    )

    await select('.card Class')

    next().click()
    await nextTick()

    expect(selection()?.textContent).toContain('Page 2 of 3')

    await select('.other Class')

    expect(selection()?.textContent).toContain('.other')
    expect(selection()?.textContent).toContain('Page 1 of 3')
  })

  it('disables pagination while analysis is disabled', async () => {
    const { select, disabled, previous, next } = await mountGraph(
      '<div class="card"></div>'.repeat(43),
      '.card {}',
    )

    await select('.card Class')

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

    await select('--missing Potentially unresolved reference')

    expect(selection()?.textContent).toContain(expected)
  })

  it('displays inferred dependency evidence', async () => {
    const { result, select, selection } = await mountGraph(
      '<div class="card"></div>',
      ':root { --accent: blue; } .card { color: var(--accent); }',
    )

    await select('--accent Custom property reference')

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

    await select('--second Custom property reference')

    expect(selection()?.textContent).toContain('Potential cycle')
  })

  it('displays potential conflict evidence and overlapping properties', async () => {
    const { result, select, rows } = await mountGraph(
      '<button class="button primary">Save</button>',
      '.button { color: blue; } .button.primary { color: red; }',
    )

    await select('.button — color: blue Potential conflict candidate')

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

describe('PlaygroundDependencyGraph relationship source navigation', () => {
  it('navigates from an HTML document to its authored stylesheet reference', async () => {
    const { result, navigate, select, rows } = await mountGraph(
      '<link rel="stylesheet" href="./styles.css">',
      '.button { color: blue; }',
    )

    await select('index.html Document')

    const relationship = result.value.resourceRelationships.find(
      ({ resource }) => resource.kind === 'external-style',
    )

    if (!relationship) {
      throw new Error('Expected stylesheet relationship')
    }

    const source = presentSourceLocation(relationship.resource.reference.location)
    const row = rows().find((item) => item.textContent?.includes(source.label))
    const button = row?.querySelector<HTMLButtonElement>('button.ui-source-location')

    if (!button) {
      throw new Error('Expected stylesheet relationship source')
    }

    button.click()

    expect(navigate).toHaveBeenCalledExactlyOnceWith(source)
  })

  it('navigates from a class symbol to its authored definition', async () => {
    const { result, navigate, select, rows } = await mountGraph(
      '<button class="button">Save</button>',
      '.button { color: blue; }',
    )

    await select('.button Class')

    const definition = result.value.findings.classes.definitions[0]

    if (!definition) {
      throw new Error('Expected class definition')
    }

    const source = presentSourceLocation(definition.location)

    const row = rows().find((item) => item.textContent?.includes(source.label))

    const button = row?.querySelector<HTMLButtonElement>('button.ui-source-location')

    if (!button) {
      throw new Error('Expected definition relationship source')
    }

    button.click()

    expect(navigate).toHaveBeenCalledExactlyOnceWith(source)
  })

  it('navigates from a class symbol to its authored reference', async () => {
    const { result, navigate, select, rows } = await mountGraph(
      '<button class="button">Save</button>',
      '.button { color: blue; }',
    )

    await select('.button Class')

    const reference = result.value.findings.classes.references[0]

    if (!reference) {
      throw new Error('Expected class reference')
    }

    const source = presentSourceLocation(reference.location)

    const row = rows().find((item) => item.textContent?.includes(source.label))

    const button = row?.querySelector<HTMLButtonElement>('button.ui-source-location')

    if (!button) {
      throw new Error('Expected reference relationship source')
    }

    button.click()

    expect(navigate).toHaveBeenCalledExactlyOnceWith(source)
  })

  it('preserves independent navigation for repeated class references', async () => {
    const { result, navigate, select, rows } = await mountGraph(
      '<button class="button">Save</button><button class="button">Continue</button>',
      '.button { color: blue; }',
    )

    await select('.button Class')

    const references = result.value.findings.classes.references

    expect(references).toHaveLength(2)

    for (const reference of references) {
      const source = presentSourceLocation(reference.location)

      const row = rows().find((item) => item.textContent?.includes(source.label))

      const button = row?.querySelector<HTMLButtonElement>('button.ui-source-location')

      if (!button) {
        throw new Error('Expected independent relationship source')
      }

      button.click()

      expect(navigate).toHaveBeenLastCalledWith(source)
    }

    expect(navigate).toHaveBeenCalledTimes(2)
  })

  it('does not invent source navigation for a related symbol without a location', async () => {
    const { select, rows } = await mountGraph(
      '<button class="button">Save</button>',
      '.button { color: blue; }',
    )

    await select('.button Class definition')

    const row = rows().find((item) => item.textContent?.includes('Defines'))

    expect(row).toBeDefined()

    expect(row?.querySelector('button.ui-source-location')).toBeNull()
  })

  it('disables relationship source navigation during analysis', async () => {
    const { disabled, navigate, select, rows } = await mountGraph(
      '<button class="button">Save</button>',
      '.button { color: blue; }',
    )

    await select('.button Class')

    const buttons = rows().flatMap((row) =>
      Array.from(row.querySelectorAll<HTMLButtonElement>('button.ui-source-location')),
    )

    expect(buttons).toHaveLength(2)

    disabled.value = true
    await nextTick()

    for (const button of buttons) {
      expect(button.disabled).toBe(true)
      button.click()
    }

    expect(navigate).not.toHaveBeenCalled()

    disabled.value = false
    await nextTick()

    for (const button of buttons) {
      expect(button.disabled).toBe(false)
      button.click()
    }

    expect(navigate).toHaveBeenCalledTimes(2)
  })
})

describe('PlaygroundDependencyGraph authored import navigation', () => {
  it('navigates to the authored stylesheet import rather than the imported document', async () => {
    const css = "@import './buttons.css';"

    const { select, rows, navigate } = await mountGraph('', css, [
      ['buttons.css', '.button { color: blue; }'],
    ])

    await select('styles.css Document')

    const row = rows().find((item) => item.textContent?.includes('Imports stylesheet'))

    expect(row?.textContent).toContain('buttons.css')

    const button = row?.querySelector<HTMLButtonElement>('button.ui-source-location')

    if (!button) {
      throw new Error('Expected authored import source')
    }

    expect(button.textContent).toContain('styles.css:1:1')

    button.click()

    expect(navigate).toHaveBeenCalledTimes(1)

    const source = navigate.mock.calls[0]?.[0]

    expect(source).toEqual(
      expect.objectContaining({
        documentUri: 'playground:///styles.css',
        label: 'styles.css:1:1',
        start: 0,
      }),
    )

    expect(css.slice(source?.start, source?.end)).toContain('./buttons.css')
  })

  it('preserves independent navigation for repeated stylesheet imports', async () => {
    const css = "@import './buttons.css';\n@import './buttons.css';"

    const { select, rows, navigate } = await mountGraph('', css, [
      ['buttons.css', '.button { color: blue; }'],
    ])

    await select('styles.css Document')

    const imports = rows().filter((item) => item.textContent?.includes('Imports stylesheet'))

    expect(imports).toHaveLength(2)

    for (const row of imports) {
      const button = row.querySelector<HTMLButtonElement>('button.ui-source-location')

      if (!button) {
        throw new Error('Expected independent import source')
      }

      button.click()
    }

    expect(navigate).toHaveBeenCalledTimes(2)

    const sources = navigate.mock.calls.map(([source]) => source)

    expect(sources.map(({ documentUri }) => documentUri)).toEqual([
      'playground:///styles.css',
      'playground:///styles.css',
    ])

    expect(sources.map(({ label }) => label)).toEqual(
      expect.arrayContaining(['styles.css:1:1', 'styles.css:2:1']),
    )

    expect(new Set(sources.map(({ start }) => start)).size).toBe(2)

    for (const source of sources) {
      expect(css.slice(source.start, source.end)).toContain('./buttons.css')
    }
  })

  it('disables authored import navigation during analysis and restores it afterwards', async () => {
    const { select, rows, navigate, disabled } = await mountGraph('', "@import './buttons.css';", [
      ['buttons.css', '.button { color: blue; }'],
    ])

    await select('styles.css Document')

    const row = rows().find((item) => item.textContent?.includes('Imports stylesheet'))

    const button = row?.querySelector<HTMLButtonElement>('button.ui-source-location')

    if (!button) {
      throw new Error('Expected authored import source')
    }

    disabled.value = true
    await nextTick()

    expect(button.disabled).toBe(true)

    button.click()

    expect(navigate).not.toHaveBeenCalled()

    disabled.value = false
    await nextTick()

    expect(button.disabled).toBe(false)

    button.click()

    expect(navigate).toHaveBeenCalledExactlyOnceWith(
      expect.objectContaining({
        documentUri: 'playground:///styles.css',
        label: 'styles.css:1:1',
        start: 0,
      }),
    )
  })
})
