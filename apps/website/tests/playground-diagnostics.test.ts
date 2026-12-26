import type { SourceLocation } from '@deansu/contracts'
import { expect, it, vi } from 'vitest'
import { createApp, h, nextTick, ref } from 'vue'
import PlaygroundAnalysisResults from '../src/components/PlaygroundAnalysisResults.vue'
import { createPlaygroundAnalysis, type PlaygroundDiagnostic } from '../src/playground/analysis.js'

it('separates reported diagnostics from inferred conflicts and links both declarations', async () => {
  const update = await createPlaygroundAnalysis().analyze({
    html: '<div class="card">Example</div>',
    css: '.card { color: red; } .card { color: blue; }',
  })

  if (update.kind !== 'completed') {
    throw new Error('Expected completed analysis')
  }

  const result = update.result

  expect(result.diagnostics).toEqual([])
  expect(result.findings.potentialStyleConflicts).toHaveLength(1)

  const [conflict] = result.findings.potentialStyleConflicts

  if (!conflict) {
    throw new Error('Missing conflict')
  }

  const first = conflict.first.declaration.location
  const second = conflict.second.declaration.location

  const diagnostics = ref<PlaygroundDiagnostic[]>([])
  const status = ref<'ready' | 'pending'>('ready')
  const onNavigate = vi.fn<(location: SourceLocation) => void>()

  const root = document.createElement('div')

  const app = createApp({
    render: () =>
      h(PlaygroundAnalysisResults, {
        result: { ...result, diagnostics: diagnostics.value },
        status: status.value,
        onNavigate,
      }),
  })

  document.body.append(root)
  app.mount(root)

  function get(selector: string) {
    const element = root.querySelector<HTMLElement>(selector)

    if (!element) {
      throw new Error('Missing ' + selector)
    }

    return element
  }

  try {
    const diagnosticsTab = get('input[value="diagnostics"]')

    diagnosticsTab.click()
    await nextTick()

    expect(diagnosticsTab.matches(':checked')).toBe(true)

    expect(get('[role="status"]').textContent?.trim()).toBe('1 inferred finding')

    expect(get('.analysis-results__conflicts summary').textContent).toMatch(/1\s*$/)

    expect(root.querySelector('.analysis-results__conflicts button')).toBeNull()

    const details = get('.analysis-results__conflicts')

    get('.analysis-results__conflicts summary').click()

    await vi.waitFor(() => {
      expect(details.querySelectorAll('button')).toHaveLength(2)
    })

    for (const button of details.querySelectorAll('button')) {
      button.click()
    }

    expect(onNavigate.mock.calls).toEqual([[first], [second]])

    const base = {
      source: 'test-adapter',
      code: 'example',
      message: 'Example',
      uri: first.uri,
    }

    diagnostics.value = [
      {
        ...base,
        severity: 'warning',
        location: first,
        relatedLocations: [second],
      },
      { ...base, severity: 'hint' },
      { ...base, severity: 'error' },
      { ...base, severity: 'info' },
      { ...base, severity: 'warning' },
    ]

    await nextTick()

    expect(get('[role="status"]').textContent?.trim()).toBe(
      '1 error, 2 warnings, 1 info, 1 hint, 1 inferred finding',
    )

    expect(root.textContent).toContain('Reported by test-adapter')

    get('.analysis-results__related button').click()

    expect(onNavigate).toHaveBeenCalledTimes(3)
    expect(onNavigate).toHaveBeenLastCalledWith(second)

    status.value = 'pending'

    await nextTick()

    expect(root.querySelectorAll('button[aria-label^="Go to "]')).toHaveLength(4)

    expect(root.querySelector('button[aria-label^="Go to "]:not(:disabled)')).toBeNull()
  } finally {
    app.unmount()
    root.remove()
  }
})

it('shows unresolved references and cycles separately from reported diagnostics', async () => {
  const update = await createPlaygroundAnalysis().analyze({
    html: '<p>Example</p>',
    css: [
      ':root { --a: var(--b); --b: var(--a); --brand: red; }',
      'p { color: var(--Brand); background: var(--surface, blue); margin: var(--gap,); }',
    ].join('\n'),
  })

  if (update.kind !== 'completed') {
    throw new Error('Expected completed analysis')
  }

  const result = update.result

  const { potentiallyUnresolvedReferences: unresolved, potentialCycles } =
    result.findings.customProperties

  expect(unresolved).toHaveLength(3)
  expect(potentialCycles).toHaveLength(1)

  const [cycle] = potentialCycles

  if (!cycle) {
    throw new Error('Missing cycle')
  }

  const status = ref<'ready' | 'pending'>('ready')
  const onNavigate = vi.fn<(location: SourceLocation) => void>()

  const root = document.createElement('div')
  document.body.append(root)

  const app = createApp({
    render: () =>
      h(PlaygroundAnalysisResults, {
        result,
        status: status.value,
        onNavigate,
      }),
  })

  function get(selector: string) {
    const node = root.querySelector<HTMLElement>(selector)

    if (!node) {
      throw new Error('Missing ' + selector)
    }

    return node
  }

  try {
    app.mount(root)

    get('input[value="diagnostics"]').click()
    await nextTick()

    expect(get('[role="status"]').textContent?.trim()).toBe('4 inferred findings')

    const refs = get('.analysis-results__unresolved')
    const loops = get('.analysis-results__cycles')

    expect(refs.querySelector('button')).toBeNull()
    expect(loops.querySelector('button')).toBeNull()

    get('.analysis-results__unresolved summary').click()
    get('.analysis-results__cycles summary').click()

    await vi.waitFor(() => {
      expect(refs.querySelectorAll('button')).toHaveLength(3)
      expect(loops.querySelectorAll('button')).toHaveLength(2)
    })

    const rows = Array.from(refs.querySelectorAll('li'), (row) => row.textContent ?? '')

    expect(rows).toEqual(
      expect.arrayContaining([
        expect.stringMatching(/--Brand.*No fallback/s),
        expect.stringMatching(/--surface.*Fallback\s*blue/s),
        expect.stringMatching(/--gap.*Empty fallback/s),
      ]),
    )

    const names = cycle.definitions.map((item) => item.name)

    expect(loops.textContent).toContain([...names, names[0]].join(' → '))

    for (const section of [refs, loops]) {
      for (const button of section.querySelectorAll('button')) {
        button.click()
      }
    }

    expect(onNavigate.mock.calls).toEqual(
      [...unresolved, ...cycle.definitions].map((item) => [item.location]),
    )

    status.value = 'pending'
    await nextTick()

    for (const section of [refs, loops]) {
      expect(section.querySelector('button:enabled')).toBeNull()
    }
  } finally {
    app.unmount()
    root.remove()
  }
})

it('shows one empty message when no diagnostics or inferred findings exist', async () => {
  const update = await createPlaygroundAnalysis().analyze({
    html: '<p>Example</p>',
    css: '',
  })

  if (update.kind !== 'completed') {
    throw new Error('Expected completed analysis')
  }

  const result = update.result
  const root = document.createElement('div')

  const app = createApp({
    render: () =>
      h(PlaygroundAnalysisResults, {
        result,
        status: 'ready',
      }),
  })

  document.body.append(root)

  try {
    app.mount(root)

    const tab = root.querySelector<HTMLInputElement>('input[value="diagnostics"]')

    if (!tab) {
      throw new Error('Missing Diagnostics tab')
    }

    tab.click()
    await nextTick()

    expect(root.querySelector('[role="status"]')?.textContent?.trim()).toBe(
      'No diagnostics or inferred findings.',
    )

    expect(root.querySelector('.analysis-results__body')?.textContent?.trim()).toBe('')
  } finally {
    app.unmount()
    root.remove()
  }
})

it('groups related conflicts and links each declaration once', async () => {
  const update = await createPlaygroundAnalysis().analyze({
    html: '<button class="button primary">Save</button>',
    css: `
      .button { background-color: gray; }
      .button.primary { background-color: blue; }
      .button.primary:hover { background-color: navy; }
    `,
  })

  if (update.kind !== 'completed') {
    throw new Error('Expected completed analysis')
  }

  const result = update.result
  const onNavigate = vi.fn<(location: SourceLocation) => void>()
  const status = ref<'ready' | 'pending'>('ready')

  expect(result.findings.potentialStyleConflicts).toHaveLength(3)

  const root = document.createElement('div')
  const app = createApp({
    render: () =>
      h(PlaygroundAnalysisResults, {
        result,
        status: status.value,
        onNavigate,
      }),
  })

  document.body.append(root)
  app.mount(root)

  try {
    const tab = root.querySelector<HTMLInputElement>('input[value="diagnostics"]')

    if (!tab) {
      throw new Error('Missing Diagnostics tab')
    }

    tab.click()
    await nextTick()

    expect(root.querySelector('[role="status"]')?.textContent?.trim()).toBe('1 inferred finding')

    const section = root.querySelector('.analysis-results__conflicts')
    const summary = section?.querySelector('summary')

    if (!section || !summary) {
      throw new Error('Missing conflict group')
    }

    expect(summary.textContent).toMatch(/1\s*$/)

    summary.click()

    await vi.waitFor(() => {
      expect(section.querySelectorAll('button')).toHaveLength(3)
    })

    expect(section.querySelectorAll('li')).toHaveLength(1)
    expect(section.textContent).toContain('background-color')
    expect(section.textContent).toContain('3 declarations')
    expect(section.textContent).toContain('.button.primary:hover')

    for (const button of section.querySelectorAll('button')) {
      button.click()
    }

    const locations = result.findings.styleRules.flatMap((rule) =>
      rule.declarations.map((declaration) => declaration.location),
    )

    expect(onNavigate.mock.calls).toEqual(locations.map((location) => [location]))

    status.value = 'pending'
    await nextTick()

    expect(section.querySelector('button:enabled')).toBeNull()
  } finally {
    app.unmount()
    root.remove()
  }
})

it.each([
  {
    name: 'ordinary declarations',
    css: '.button { color: red; } .button.primary { color: blue; }',
    expected: [false, false],
  },
  {
    name: 'hover selectors',
    css: '.button { color: red; } .button:hover { color: blue; }',
    expected: [false, true],
  },
  {
    name: 'media conditions',
    css: `
      .button { color: red; }
      @media (min-width: 48rem) {
        .button { color: blue; }
      }
    `,
    expected: [false, true],
  },
])('identifies conditional styling in $name', async ({ css, expected }) => {
  const update = await createPlaygroundAnalysis().analyze({
    html: '<button class="button primary">Save</button>',
    css,
  })

  if (update.kind !== 'completed') {
    throw new Error('Expected completed analysis')
  }

  const root = document.createElement('div')
  const app = createApp(PlaygroundAnalysisResults, {
    result: update.result,
    status: 'ready',
  })

  document.body.append(root)
  app.mount(root)

  try {
    const tab = root.querySelector<HTMLInputElement>('input[value="diagnostics"]')

    if (!tab) {
      throw new Error('Missing Diagnostics tab')
    }

    tab.click()
    await nextTick()

    const summary = root.querySelector<HTMLElement>('.analysis-results__conflicts summary')

    if (!summary) {
      throw new Error('Missing conflict summary')
    }

    summary.click()

    await vi.waitFor(() => {
      expect(root.querySelectorAll('.analysis-results__conflict-row')).toHaveLength(2)
    })

    const rows = Array.from(root.querySelectorAll('.analysis-results__conflict-row'))

    expect(
      rows.map((row) =>
        row.querySelector('.analysis-results__conflict-meta')?.textContent?.includes('Conditional'),
      ),
    ).toEqual(expected)

    for (const row of rows) {
      expect(row.querySelector('code')).not.toBeNull()
      expect(row.querySelector('button')).not.toBeNull()
    }
  } finally {
    app.unmount()
    root.remove()
  }
})
