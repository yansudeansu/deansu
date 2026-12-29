import { afterEach, describe, expect, it, vi } from 'vitest'
import { createApp, h, nextTick, ref, type App as VueApplication } from 'vue'
import UiInspectorPanel from '../../src/organisms/inspector-panel/UiInspectorPanel.vue'
import type { UiInspectorPanelProps } from '../../src/organisms/inspector-panel/types.js'

type View = 'preview' | 'explorer' | 'cascade' | 'diagnostics' | 'graph'

const mountedApplications: {
  readonly app: VueApplication
  readonly container: HTMLDivElement
}[] = []

const options: UiInspectorPanelProps<View>['options'] = [
  { value: 'preview', label: 'Preview' },
  { value: 'explorer', label: 'Explorer' },
  { value: 'cascade', label: 'Cascade' },
  { value: 'diagnostics', label: 'Diagnostics' },
  { value: 'graph', label: 'Graph' },
]

function mountInspector(
  overrides: Partial<UiInspectorPanelProps<View>> = {},
  configuration: {
    readonly actions?: boolean
    readonly content?: boolean
    readonly replaceContentWhenBusy?: boolean
  } = {},
) {
  const container = document.createElement('div')

  const currentProps = ref<UiInspectorPanelProps<View>>({
    heading: 'Inspector',
    level: 3,
    label: 'Inspector view',
    modelValue: 'explorer',
    options,
    ...overrides,
  })

  const onSelect = vi.fn((view: View) => {
    currentProps.value = {
      ...currentProps.value,
      modelValue: view,
    }
  })

  const onRefresh = vi.fn()
  const onExpand = vi.fn()
  const onContentAction = vi.fn()

  const app = createApp({
    render: () =>
      h(
        UiInspectorPanel<View>,
        {
          ...currentProps.value,
          'onUpdate:modelValue': onSelect,
        },
        {
          ...(configuration.actions
            ? {
                actions: () => [
                  h('button', { type: 'button', onClick: onRefresh }, 'Refresh analysis'),
                  h('button', { type: 'button', onClick: onExpand }, 'Expand inspector'),
                ],
              }
            : {}),
          ...(configuration.content !== false
            ? {
                default: ({ view }: { view: View }) =>
                  configuration.replaceContentWhenBusy && currentProps.value.busy
                    ? h('p', 'Updating analysis')
                    : h('section', { 'data-view': view }, [
                        h('p', `Content for ${view}`),
                        h(
                          'button',
                          {
                            type: 'button',
                            onClick: () => onContentAction(view),
                          },
                          'Inspect source',
                        ),
                      ]),
              }
            : {}),
        },
      ),
  })

  document.body.append(container)
  app.mount(container)
  mountedApplications.push({ app, container })

  function get<T extends HTMLElement = HTMLElement>(selector: string): T {
    const element = container.querySelector<T>(selector)

    if (!element) {
      throw new Error(`Missing inspector element: ${selector}`)
    }

    return element
  }

  function option(view: View): HTMLInputElement {
    return get<HTMLInputElement>(`input[type="radio"][value="${view}"]`)
  }

  function content(): HTMLElement {
    return get('.ui-inspector-panel__content')
  }

  function status(): HTMLElement {
    return get('.ui-inspector-panel__status')
  }

  async function select(view: View): Promise<void> {
    option(view).click()
    await nextTick()
  }

  return {
    container,
    currentProps,
    onSelect,
    onRefresh,
    onExpand,
    onContentAction,
    get,
    option,
    content,
    status,
    select,
  }
}

afterEach(() => {
  mountedApplications.splice(0).forEach(({ app, container }) => {
    app.unmount()
    container.remove()
  })
})

describe('UiInspectorPanel', () => {
  it.each([1, 2, 3, 4, 5, 6] as const)(
    'renders the supplied heading at semantic level %s',
    (level) => {
      const inspector = mountInspector({
        heading: 'Analysis results',
        level,
      })

      expect(inspector.get(`.ui-panel-header h${level}`).textContent?.trim()).toBe(
        'Analysis results',
      )
    },
  )

  it('omits header actions when no actions slot is supplied', () => {
    const inspector = mountInspector()

    expect(inspector.container.querySelector('.ui-panel-header__actions')).toBeNull()
  })

  it('renders independent consumer-provided header actions', () => {
    const inspector = mountInspector({}, { actions: true })

    const buttons = Array.from(
      inspector.get('.ui-panel-header__actions').querySelectorAll('button'),
    )

    expect(buttons.map((button) => button.textContent?.trim())).toEqual([
      'Refresh analysis',
      'Expand inspector',
    ])

    buttons[0]?.click()
    buttons[1]?.click()

    expect(inspector.onRefresh).toHaveBeenCalledTimes(1)
    expect(inspector.onExpand).toHaveBeenCalledTimes(1)
    expect(inspector.onSelect).not.toHaveBeenCalled()
  })

  it('renders the supplied navigation options in order', () => {
    const inspector = mountInspector()

    const radios = Array.from(
      inspector.container.querySelectorAll<HTMLInputElement>('input[type="radio"]'),
    )

    expect(radios.map((radio) => radio.value)).toEqual([
      'preview',
      'explorer',
      'cascade',
      'diagnostics',
      'graph',
    ])

    expect(radios.filter((radio) => radio.checked)).toEqual([inspector.option('explorer')])

    expect(inspector.get('fieldset.ui-segmented-control > legend').textContent?.trim()).toBe(
      'Inspector view',
    )

    for (const { label } of options) {
      expect(inspector.container.textContent).toContain(label)
    }
  })

  it.each(['preview', 'cascade', 'diagnostics', 'graph'] as const)(
    'forwards selection of %s and updates scoped content',
    async (view) => {
      const inspector = mountInspector()

      await inspector.select(view)

      expect(inspector.onSelect).toHaveBeenCalledExactlyOnceWith(view)
      expect(inspector.currentProps.value.modelValue).toBe(view)
      expect(inspector.option(view).checked).toBe(true)
      expect(inspector.option('explorer').checked).toBe(false)

      expect(inspector.content().querySelector(`[data-view="${view}"]`)).not.toBeNull()

      expect(inspector.content().textContent).toContain(`Content for ${view}`)

      expect(inspector.content().textContent).not.toContain('Content for explorer')
    },
  )

  it('renders the initial selected view through the scoped slot', () => {
    const inspector = mountInspector({ modelValue: 'cascade' })

    expect(inspector.option('cascade').checked).toBe(true)

    expect(inspector.content().querySelector('[data-view="cascade"]')).not.toBeNull()

    expect(inspector.content().textContent).toContain('Content for cascade')

    expect(inspector.onSelect).not.toHaveBeenCalled()
  })

  it('reacts to external selection changes without emitting selection events', async () => {
    const inspector = mountInspector()

    inspector.currentProps.value = {
      ...inspector.currentProps.value,
      modelValue: 'diagnostics',
    }

    await nextTick()

    expect(inspector.option('diagnostics').checked).toBe(true)
    expect(inspector.option('explorer').checked).toBe(false)

    expect(inspector.content().textContent).toContain('Content for diagnostics')

    expect(inspector.content().textContent).not.toContain('Content for explorer')

    expect(inspector.onSelect).not.toHaveBeenCalled()
  })

  it('renders an empty accessible status region by default', () => {
    const inspector = mountInspector()

    expect(inspector.status().getAttribute('role')).toBe('status')
    expect(inspector.status().textContent?.trim()).toBe('')
    expect(inspector.content().getAttribute('aria-busy')).toBe('false')
  })

  it('renders supplied status text and an explicit idle state', () => {
    const inspector = mountInspector({
      status: 'Analysis complete',
      busy: false,
    })

    expect(inspector.status().getAttribute('role')).toBe('status')
    expect(inspector.status().textContent?.trim()).toBe('Analysis complete')

    expect(inspector.content().getAttribute('aria-busy')).toBe('false')
  })

  it('preserves consumer content while analysis is busy', () => {
    const inspector = mountInspector({
      status: 'Updating analysis. Showing previous results.',
      busy: true,
    })

    expect(inspector.content().getAttribute('aria-busy')).toBe('true')

    expect(inspector.status().textContent?.trim()).toBe(
      'Updating analysis. Showing previous results.',
    )

    expect(inspector.content().textContent).toContain('Content for explorer')

    expect(inspector.option('explorer').checked).toBe(true)
  })

  it('does not automatically disable view navigation while busy', async () => {
    const inspector = mountInspector({ busy: true })

    expect(inspector.option('cascade').disabled).toBe(false)

    await inspector.select('cascade')

    expect(inspector.onSelect).toHaveBeenCalledExactlyOnceWith('cascade')
    expect(inspector.content().getAttribute('aria-busy')).toBe('true')
    expect(inspector.content().textContent).toContain('Content for cascade')
  })

  it('updates busy and status presentation without changing the selected view', async () => {
    const inspector = mountInspector({
      status: 'Updating analysis',
      busy: true,
    })

    inspector.currentProps.value = {
      ...inspector.currentProps.value,
      status: 'Analysis complete',
      busy: false,
    }

    await nextTick()

    expect(inspector.content().getAttribute('aria-busy')).toBe('false')
    expect(inspector.status().textContent?.trim()).toBe('Analysis complete')
    expect(inspector.option('explorer').checked).toBe(true)

    expect(inspector.content().textContent).toContain('Content for explorer')

    expect(inspector.onSelect).not.toHaveBeenCalled()
  })

  it('allows the consumer to clear status text', async () => {
    const inspector = mountInspector({
      status: '4 documents, 3 style rules',
    })

    inspector.currentProps.value = {
      ...inspector.currentProps.value,
      status: '',
    }

    await nextTick()

    expect(inspector.status().textContent?.trim()).toBe('')
    expect(inspector.status().getAttribute('role')).toBe('status')
  })

  it('preserves consumer-provided content interactions across view changes', async () => {
    const inspector = mountInspector()

    inspector.content().querySelector('button')?.click()

    await inspector.select('graph')

    inspector.content().querySelector('button')?.click()

    expect(inspector.onContentAction).toHaveBeenCalledTimes(2)
    expect(inspector.onContentAction).toHaveBeenNthCalledWith(1, 'explorer')
    expect(inspector.onContentAction).toHaveBeenNthCalledWith(2, 'graph')
  })

  it('supports an omitted content slot', () => {
    const inspector = mountInspector({}, { content: false })

    expect(inspector.content().textContent?.trim()).toBe('')
    expect(inspector.content().getAttribute('aria-busy')).toBe('false')
    expect(inspector.option('explorer').checked).toBe(true)
  })

  it('reactively updates the heading and navigation label', async () => {
    const inspector = mountInspector()

    inspector.currentProps.value = {
      ...inspector.currentProps.value,
      heading: 'Workspace analysis',
      level: 2,
      label: 'Workspace analysis view',
    }

    await nextTick()

    expect(inspector.get('.ui-panel-header h2').textContent?.trim()).toBe('Workspace analysis')

    expect(inspector.get('fieldset.ui-segmented-control > legend').textContent?.trim()).toBe(
      'Workspace analysis view',
    )

    expect(
      inspector.container.querySelectorAll('fieldset.ui-segmented-control > legend'),
    ).toHaveLength(1)
  })
})

describe('UiInspectorPanel focus continuity', () => {
  it('restores selected navigation focus when busy content replaces a focused control', async () => {
    const inspector = mountInspector(
      { modelValue: 'cascade', busy: false },
      { replaceContentWhenBusy: true },
    )

    const previous = inspector.get<HTMLButtonElement>('.ui-inspector-panel__content button')

    previous.focus()
    expect(document.activeElement).toBe(previous)

    inspector.currentProps.value = {
      ...inspector.currentProps.value,
      busy: true,
    }

    await nextTick()
    await nextTick()

    expect(previous.isConnected).toBe(false)
    expect(document.activeElement === inspector.option('cascade')).toBe(true)
    expect(inspector.option('cascade').checked).toBe(true)
    expect(inspector.onSelect).not.toHaveBeenCalled()
  })

  it('preserves focused content that remains mounted while busy', async () => {
    const inspector = mountInspector({ busy: false })
    const button = inspector.get<HTMLButtonElement>('.ui-inspector-panel__content button')

    button.focus()

    inspector.currentProps.value = {
      ...inspector.currentProps.value,
      busy: true,
    }

    await nextTick()
    await nextTick()

    expect(button.isConnected).toBe(true)
    expect(document.activeElement === button).toBe(true)
    expect(inspector.onSelect).not.toHaveBeenCalled()
  })

  it('preserves header action focus when busy content is replaced', async () => {
    const inspector = mountInspector(
      { busy: false },
      { actions: true, replaceContentWhenBusy: true },
    )

    const button = inspector.get<HTMLButtonElement>('.ui-panel-header__actions button')

    button.focus()

    inspector.currentProps.value = {
      ...inspector.currentProps.value,
      busy: true,
    }

    await nextTick()
    await nextTick()

    expect(document.activeElement === button).toBe(true)
    expect(inspector.onSelect).not.toHaveBeenCalled()
  })

  it('preserves focus outside the inspector when busy content is replaced', async () => {
    const inspector = mountInspector({ busy: false }, { replaceContentWhenBusy: true })

    const outside = document.createElement('button')
    document.body.append(outside)

    try {
      outside.focus()

      inspector.currentProps.value = {
        ...inspector.currentProps.value,
        busy: true,
      }

      await nextTick()
      await nextTick()

      expect(document.activeElement === outside).toBe(true)
      expect(inspector.onSelect).not.toHaveBeenCalled()
    } finally {
      outside.remove()
    }
  })

  it('does not automatically focus navigation when initially busy', async () => {
    const inspector = mountInspector({ busy: true }, { replaceContentWhenBusy: true })

    await nextTick()

    expect(document.activeElement === document.body).toBe(true)
    expect(inspector.onSelect).not.toHaveBeenCalled()
  })

  it('preserves navigation focus when fresh content becomes available', async () => {
    const inspector = mountInspector({ busy: true }, { replaceContentWhenBusy: true })

    const navigation = inspector.option('explorer')
    navigation.focus()

    inspector.currentProps.value = {
      ...inspector.currentProps.value,
      busy: false,
    }

    await nextTick()
    await nextTick()

    expect(inspector.content().querySelector('button')).not.toBeNull()
    expect(document.activeElement === navigation).toBe(true)
    expect(inspector.onSelect).not.toHaveBeenCalled()
  })
})
