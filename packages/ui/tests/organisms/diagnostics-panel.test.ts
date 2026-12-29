import { afterEach, describe, expect, it, vi } from 'vitest'
import { createApp, h, nextTick, ref, type App as VueApplication } from 'vue'
import UiDiagnosticsPanel from '../../src/organisms/diagnostics-panel/UiDiagnosticsPanel.vue'
import type {
  UiDiagnostic,
  UiDiagnosticSource,
  UiDiagnosticSeveritySummary,
  UiDiagnosticsPanelProps,
} from '../../src/organisms/diagnostics-panel/types.js'

const mountedApplications: {
  readonly app: VueApplication
  readonly container: HTMLDivElement
}[] = []

const summaries: readonly UiDiagnosticSeveritySummary[] = [
  { severity: 'error', label: 'Errors' },
  { severity: 'warning', label: 'Warnings' },
  { severity: 'info', label: 'Information' },
  { severity: 'hint', label: 'Hints' },
]

const primarySource: UiDiagnosticSource = {
  documentUri: 'file:///workspace/styles.css',
  label: 'styles.css:3:5',
  start: 20,
  end: 35,
}

const relatedSource: UiDiagnosticSource = {
  documentUri: 'file:///workspace/tokens.css',
  label: 'tokens.css:1:1',
  start: 0,
  end: 18,
}

const documentSource: UiDiagnosticSource = {
  documentUri: 'file:///workspace/App.vue',
  label: 'App.vue',
}

const diagnostics: readonly UiDiagnostic[] = [
  {
    id: 'error-1',
    severity: 'error',
    severityLabel: 'Error',
    title: 'Invalid declaration',
    description: 'The declaration could not be parsed.',
    source: primarySource,
    relatedLocations: [relatedSource, documentSource],
  },
  {
    id: 'warning-1',
    severity: 'warning',
    severityLabel: 'Potential warning',
    title: 'Potentially unresolved custom property',
    source: relatedSource,
  },
  {
    id: 'info-1',
    severity: 'info',
    severityLabel: 'Information',
    title: 'Fallback value available',
    relatedLocations: [],
  },
  {
    id: 'warning-2',
    severity: 'warning',
    severityLabel: 'Warning',
    title: 'Potential dependency cycle',
    relatedLocations: [documentSource],
  },
  {
    id: 'hint-1',
    severity: 'hint',
    severityLabel: 'Hint',
    title: 'Unused symbol',
  },
]

function mountPanel(overrides: Partial<UiDiagnosticsPanelProps> = {}) {
  const container = document.createElement('div')

  const currentProps = ref<UiDiagnosticsPanelProps>({
    diagnostics,
    summaries,
    level: 3,
    ...overrides,
  })

  const onNavigate = vi.fn<(source: UiDiagnosticSource) => void>()

  const app = createApp({
    render: () =>
      h(UiDiagnosticsPanel, {
        ...currentProps.value,
        onNavigate,
      }),
  })

  document.body.append(container)
  app.mount(container)
  mountedApplications.push({ app, container })

  function get<T extends HTMLElement = HTMLElement>(selector: string): T {
    const element = container.querySelector<T>(selector)

    if (!element) {
      throw new Error(`Missing diagnostics element: ${selector}`)
    }

    return element
  }

  function filter(label: string): HTMLButtonElement {
    return get<HTMLButtonElement>(`button[aria-label="${label}"]`)
  }

  function rows(): HTMLLIElement[] {
    return Array.from(container.querySelectorAll<HTMLLIElement>('.ui-diagnostics-panel__list > li'))
  }

  function row(title: string): HTMLLIElement {
    const element = rows().find((item) => item.textContent?.includes(title))

    if (!element) {
      throw new Error(`Missing diagnostic: ${title}`)
    }

    return element
  }

  function source(title: string, label: string): HTMLButtonElement {
    const element = Array.from(row(title).querySelectorAll<HTMLButtonElement>('button')).find(
      (button) => button.textContent?.trim() === label,
    )

    if (!element) {
      throw new Error(`Missing diagnostic source: ${label}`)
    }

    return element
  }

  async function toggle(label: string): Promise<void> {
    filter(label).click()
    await nextTick()
  }

  return {
    container,
    currentProps,
    onNavigate,
    get,
    filter,
    rows,
    row,
    source,
    toggle,
  }
}

afterEach(() => {
  mountedApplications.splice(0).forEach(({ app, container }) => {
    app.unmount()
    container.remove()
  })
})

describe('UiDiagnosticsPanel', () => {
  it('renders accessible severity filters with complete counts', () => {
    const panel = mountPanel()

    const filters = panel.get('[role="group"][aria-label="Filter by severity"]')

    expect(filters.querySelectorAll('button')).toHaveLength(4)

    for (const label of ['Errors: 1', 'Warnings: 2', 'Information: 1', 'Hints: 1']) {
      const button = panel.filter(label)

      expect(button.getAttribute('aria-pressed')).toBe('true')
      expect(button.disabled).toBe(false)
    }
  })

  it('preserves diagnostic ordering and supplied presentation', () => {
    const panel = mountPanel()

    expect(panel.rows()).toHaveLength(diagnostics.length)

    diagnostics.forEach((diagnostic, index) => {
      expect(panel.rows()[index]?.textContent).toContain(diagnostic.title)
    })

    expect(panel.row('Invalid declaration').textContent).toContain(
      'The declaration could not be parsed.',
    )

    expect(
      panel
        .row('Potentially unresolved custom property')
        .querySelector('.ui-severity-indicator--warning')
        ?.textContent?.trim(),
    ).toBe('Potential warning')
  })

  it.each([
    ['Errors: 1', 'error'],
    ['Warnings: 2', 'warning'],
    ['Information: 1', 'info'],
    ['Hints: 1', 'hint'],
  ] as const)('excludes and restores diagnostics through %s', async (label, severity) => {
    const panel = mountPanel()

    await panel.toggle(label)

    expect(panel.filter(label).getAttribute('aria-pressed')).toBe('false')

    const expected = diagnostics.filter((diagnostic) => diagnostic.severity !== severity)

    expect(panel.rows()).toHaveLength(expected.length)

    expected.forEach((diagnostic, index) => {
      expect(panel.rows()[index]?.textContent).toContain(diagnostic.title)
    })

    await panel.toggle(label)

    expect(panel.filter(label).getAttribute('aria-pressed')).toBe('true')

    expect(panel.rows()).toHaveLength(diagnostics.length)
    expect(panel.onNavigate).not.toHaveBeenCalled()
  })

  it('combines multiple filters without changing severity totals', async () => {
    const panel = mountPanel()

    await panel.toggle('Errors: 1')
    await panel.toggle('Warnings: 2')

    expect(panel.rows()).toHaveLength(2)

    expect(panel.rows()[0]?.textContent).toContain('Fallback value available')

    expect(panel.rows()[1]?.textContent).toContain('Unused symbol')

    expect(panel.filter('Errors: 1').getAttribute('aria-pressed')).toBe('false')

    expect(panel.filter('Warnings: 2').getAttribute('aria-pressed')).toBe('false')

    expect(panel.filter('Information: 1').getAttribute('aria-pressed')).toBe('true')

    await panel.toggle('Errors: 1')

    expect(panel.rows()).toHaveLength(3)

    expect(panel.filter('Warnings: 2').getAttribute('aria-pressed')).toBe('false')
  })

  it('renders a distinct empty state when analysis reports no diagnostics', () => {
    const panel = mountPanel({
      diagnostics: [],
      level: 4,
    })

    expect(panel.get('.ui-empty-state h4').textContent?.trim()).toBe('No diagnostics')

    expect(panel.get('.ui-empty-state').textContent).toContain(
      'No problems were reported by the analysis.',
    )

    expect(panel.rows()).toHaveLength(0)

    for (const label of ['Errors: 0', 'Warnings: 0', 'Information: 0', 'Hints: 0']) {
      expect(panel.filter(label).getAttribute('aria-pressed')).toBe('true')
    }

    expect(panel.container.querySelector('.ui-empty-state button')).toBeNull()
  })

  it('offers a reset when all existing diagnostics are excluded', async () => {
    const panel = mountPanel()

    for (const label of ['Errors: 1', 'Warnings: 2', 'Information: 1', 'Hints: 1']) {
      await panel.toggle(label)
    }

    expect(panel.rows()).toHaveLength(0)

    expect(panel.get('.ui-empty-state h3').textContent?.trim()).toBe('No matching diagnostics')

    expect(panel.get('.ui-empty-state').textContent).toContain(
      'Change the severity filters to show more findings.',
    )

    const reset = panel.get<HTMLButtonElement>('.ui-empty-state button')

    expect(reset.textContent?.trim()).toBe('Show all')
    expect(reset.disabled).toBe(false)

    reset.click()
    await nextTick()

    expect(panel.rows()).toHaveLength(diagnostics.length)

    expect(panel.container.querySelector('.ui-empty-state')).toBeNull()

    for (const button of panel.container.querySelectorAll(
      '.ui-diagnostics-panel__filters button',
    )) {
      expect(button.getAttribute('aria-pressed')).toBe('true')
    }
  })

  it('restores focus to the first severity filter after activating Show all', async () => {
    const panel = mountPanel()

    for (const label of ['Errors: 1', 'Warnings: 2', 'Information: 1', 'Hints: 1']) {
      await panel.toggle(label)
    }

    const reset = panel.get<HTMLButtonElement>('.ui-empty-state button')

    reset.focus()

    expect(document.activeElement).toBe(reset)

    reset.click()

    await nextTick()
    await nextTick()

    expect(reset.isConnected).toBe(false)
    expect(panel.rows()).toHaveLength(diagnostics.length)
    expect(document.activeElement).toBe(panel.filter('Errors: 1'))
    expect(panel.onNavigate).not.toHaveBeenCalled()
  })

  it('preserves unrelated focus when Show all is activated without focus ownership', async () => {
    const panel = mountPanel()

    for (const label of ['Errors: 1', 'Warnings: 2', 'Information: 1', 'Hints: 1']) {
      await panel.toggle(label)
    }

    const outside = document.createElement('button')

    document.body.append(outside)

    try {
      outside.focus()

      panel.get<HTMLButtonElement>('.ui-empty-state button').click()

      await nextTick()
      await nextTick()

      expect(panel.rows()).toHaveLength(diagnostics.length)
      expect(document.activeElement).toBe(outside)
    } finally {
      outside.remove()
    }
  })

  it('navigates independently to related locations with identical display labels', () => {
    const first: UiDiagnosticSource = {
      documentUri: 'file:///workspace/first/styles.css',
      label: 'styles.css:1:1',
      start: 0,
      end: 5,
    }

    const second: UiDiagnosticSource = {
      documentUri: 'file:///workspace/second/styles.css',
      label: 'styles.css:1:1',
      start: 0,
      end: 8,
    }

    const panel = mountPanel({
      diagnostics: [
        {
          id: 'shared-labels',
          severity: 'warning',
          severityLabel: 'Warning',
          title: 'Related declarations',
          relatedLocations: [first, second],
        },
      ],
    })

    const buttons = panel.row('Related declarations').querySelectorAll('button')

    expect(buttons).toHaveLength(2)

    buttons[0]?.click()
    buttons[1]?.click()

    expect(panel.onNavigate).toHaveBeenCalledTimes(2)
    expect(panel.onNavigate).toHaveBeenNthCalledWith(1, first)
    expect(panel.onNavigate).toHaveBeenNthCalledWith(2, second)
  })

  it('preserves distinct related location identities during reactive reordering', async () => {
    const first: UiDiagnosticSource = {
      documentUri: 'file:///workspace/first/styles.css',
      label: 'styles.css:1:1',
      start: 0,
      end: 5,
    }

    const second: UiDiagnosticSource = {
      documentUri: 'file:///workspace/second/styles.css',
      label: 'styles.css:1:1',
      start: 0,
      end: 8,
    }

    const diagnostic: UiDiagnostic = {
      id: 'shared-labels',
      severity: 'warning',
      severityLabel: 'Warning',
      title: 'Related declarations',
      relatedLocations: [first, second],
    }

    const panel = mountPanel({ diagnostics: [diagnostic] })

    const original = Array.from(panel.row('Related declarations').querySelectorAll('button'))

    expect(original).toHaveLength(2)

    panel.currentProps.value = {
      ...panel.currentProps.value,
      diagnostics: [
        {
          ...diagnostic,
          relatedLocations: [second, first],
        },
      ],
    }

    await nextTick()

    const reordered = Array.from(panel.row('Related declarations').querySelectorAll('button'))

    expect(reordered).toHaveLength(2)
    expect(reordered[0]).toBe(original[1])
    expect(reordered[1]).toBe(original[0])

    reordered[0]?.click()
    reordered[1]?.click()

    expect(panel.onNavigate).toHaveBeenCalledTimes(2)
    expect(panel.onNavigate).toHaveBeenNthCalledWith(1, second)
    expect(panel.onNavigate).toHaveBeenNthCalledWith(2, first)
  })

  it('allows a zero-count severity to be excluded and restored', async () => {
    const panel = mountPanel({
      diagnostics: diagnostics.filter((diagnostic) => diagnostic.severity !== 'hint'),
    })

    await panel.toggle('Hints: 0')

    expect(panel.rows()).toHaveLength(4)

    expect(panel.filter('Hints: 0').getAttribute('aria-pressed')).toBe('false')

    await panel.toggle('Hints: 0')

    expect(panel.filter('Hints: 0').getAttribute('aria-pressed')).toBe('true')

    expect(panel.rows()).toHaveLength(4)
  })

  it('emits the complete primary source location', () => {
    const panel = mountPanel()

    panel.source('Invalid declaration', primarySource.label).click()

    expect(panel.onNavigate).toHaveBeenCalledExactlyOnceWith(primarySource)
  })

  it('emits each related source independently', () => {
    const panel = mountPanel()

    expect(panel.row('Invalid declaration').textContent).toContain('Related locations')

    panel.source('Invalid declaration', relatedSource.label).click()

    panel.source('Invalid declaration', documentSource.label).click()

    expect(panel.onNavigate).toHaveBeenCalledTimes(2)

    expect(panel.onNavigate).toHaveBeenNthCalledWith(1, relatedSource)

    expect(panel.onNavigate).toHaveBeenNthCalledWith(2, documentSource)
  })

  it('supports related locations without a primary source', () => {
    const panel = mountPanel()

    const row = panel.row('Potential dependency cycle')

    expect(row.textContent).toContain('Related locations')
    expect(row.querySelectorAll('button')).toHaveLength(1)

    panel.source('Potential dependency cycle', documentSource.label).click()

    expect(panel.onNavigate).toHaveBeenCalledExactlyOnceWith(documentSource)
  })

  it('omits location controls for absent or empty locations', () => {
    const panel = mountPanel()

    for (const title of ['Fallback value available', 'Unused symbol']) {
      const row = panel.row(title)

      expect(row.querySelector('button')).toBeNull()
      expect(row.textContent).not.toContain('Related locations')
    }
  })

  it('disables severity filters and source navigation', async () => {
    const panel = mountPanel({ disabled: true })

    const buttons = Array.from(panel.container.querySelectorAll<HTMLButtonElement>('button'))

    expect(buttons.length).toBeGreaterThan(4)

    for (const button of buttons) {
      expect(button.disabled).toBe(true)
      button.click()
    }

    await nextTick()

    expect(panel.rows()).toHaveLength(diagnostics.length)
    expect(panel.onNavigate).not.toHaveBeenCalled()

    expect(panel.filter('Errors: 1').getAttribute('aria-pressed')).toBe('true')
  })

  it('disables the reset action when the panel becomes disabled', async () => {
    const panel = mountPanel({
      diagnostics: diagnostics.filter((diagnostic) => diagnostic.severity === 'error'),
    })

    await panel.toggle('Errors: 1')

    panel.currentProps.value = {
      ...panel.currentProps.value,
      disabled: true,
    }

    await nextTick()

    const reset = panel.get<HTMLButtonElement>('.ui-empty-state button')

    expect(reset.disabled).toBe(true)

    reset.click()
    await nextTick()

    expect(panel.rows()).toHaveLength(0)

    panel.currentProps.value = {
      ...panel.currentProps.value,
      disabled: false,
    }

    await nextTick()

    expect(reset.disabled).toBe(false)

    reset.click()
    await nextTick()

    expect(panel.rows()).toHaveLength(1)
  })

  it('updates counts and results while preserving active filters', async () => {
    const panel = mountPanel()

    await panel.toggle('Warnings: 2')

    panel.currentProps.value = {
      ...panel.currentProps.value,
      diagnostics: [
        {
          id: 'replacement-warning',
          severity: 'warning',
          severityLabel: 'Warning',
          title: 'Replacement warning',
        },
        {
          id: 'replacement-error',
          severity: 'error',
          severityLabel: 'Error',
          title: 'Replacement error',
        },
      ],
    }

    await nextTick()

    expect(panel.filter('Warnings: 1').getAttribute('aria-pressed')).toBe('false')

    expect(panel.filter('Information: 0').getAttribute('aria-pressed')).toBe('true')

    expect(panel.rows()).toHaveLength(1)

    expect(panel.rows()[0]?.textContent).toContain('Replacement error')

    expect(panel.container.textContent).not.toContain('Invalid declaration')

    await panel.toggle('Warnings: 1')

    expect(panel.rows()).toHaveLength(2)

    expect(panel.rows()[0]?.textContent).toContain('Replacement warning')
  })

  it('distinguishes empty analysis from filtered results after updates', async () => {
    const panel = mountPanel()

    await panel.toggle('Errors: 1')

    panel.currentProps.value = {
      ...panel.currentProps.value,
      diagnostics: [],
    }

    await nextTick()

    expect(panel.get('.ui-empty-state h3').textContent?.trim()).toBe('No diagnostics')

    panel.currentProps.value = {
      ...panel.currentProps.value,
      diagnostics: diagnostics.filter((diagnostic) => diagnostic.severity === 'error'),
    }

    await nextTick()

    expect(panel.get('.ui-empty-state h3').textContent?.trim()).toBe('No matching diagnostics')

    expect(panel.filter('Errors: 1').getAttribute('aria-pressed')).toBe('false')
  })

  it('renders severity summaries in the supplied order', () => {
    const panel = mountPanel({
      summaries: [
        { severity: 'warning', label: 'Potential issues' },
        { severity: 'error', label: 'Problems' },
      ],
    })

    const labels = Array.from(
      panel.container.querySelectorAll('.ui-diagnostics-panel__filters button'),
      (button) => button.getAttribute('aria-label'),
    )

    expect(labels).toEqual(['Potential issues: 2', 'Problems: 1'])

    expect(panel.rows()).toHaveLength(diagnostics.length)
  })
})
