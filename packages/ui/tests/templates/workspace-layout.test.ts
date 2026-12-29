import { afterEach, describe, expect, it, vi } from 'vitest'
import { createApp, defineComponent, h, nextTick, ref, type App as VueApplication } from 'vue'
import UiWorkspaceLayout from '../../src/templates/workspace-layout/UiWorkspaceLayout.vue'

const mountedApplications: {
  readonly app: VueApplication
  readonly container: HTMLDivElement
}[] = []

function mountLayout(
  options: {
    readonly inspectorExpanded?: boolean
    readonly toolbar?: boolean
    readonly status?: boolean
  } = {},
) {
  const container = document.createElement('div')
  const expanded = ref(options.inspectorExpanded)
  const showToolbar = ref(options.toolbar ?? true)
  const showStatus = ref(options.status ?? true)
  const statusText = ref('Analysis ready')

  const onToolbarAction = vi.fn<() => void>()
  const onSidebarAction = vi.fn<() => void>()
  const onInspectorAction = vi.fn<() => void>()

  const StatefulContent = defineComponent({
    setup() {
      const count = ref(0)

      return () =>
        h(
          'button',
          {
            type: 'button',
            onClick: () => {
              count.value += 1
            },
          },
          `Edits: ${count.value}`,
        )
    },
  })

  const app = createApp({
    render: () =>
      h(
        UiWorkspaceLayout,
        expanded.value === undefined ? {} : { inspectorExpanded: expanded.value },
        {
          ...(showToolbar.value
            ? {
                toolbar: () =>
                  h(
                    'button',
                    {
                      type: 'button',
                      onClick: onToolbarAction,
                    },
                    'Load example',
                  ),
              }
            : {}),
          sidebar: () =>
            h('nav', { 'aria-label': 'Workspace files' }, [
              h(
                'button',
                {
                  type: 'button',
                  onClick: onSidebarAction,
                },
                'Open file',
              ),
            ]),
          default: () => h(StatefulContent),
          inspector: () =>
            h('section', { 'aria-label': 'Analysis' }, [
              h(
                'button',
                {
                  type: 'button',
                  onClick: onInspectorAction,
                },
                'Inspect declaration',
              ),
            ]),
          ...(showStatus.value
            ? {
                status: () => h('span', { role: 'status' }, statusText.value),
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
      throw new Error(`Missing workspace layout element: ${selector}`)
    }

    return element
  }

  return {
    container,
    expanded,
    showToolbar,
    showStatus,
    statusText,
    onToolbarAction,
    onSidebarAction,
    onInspectorAction,
    get,
  }
}

afterEach(() => {
  mountedApplications.splice(0).forEach(({ app, container }) => {
    app.unmount()
    container.remove()
  })
})

describe('UiWorkspaceLayout', () => {
  it('renders all supplied workspace regions in document order', () => {
    const layout = mountLayout()
    const root = layout.get('.ui-workspace-layout')
    const body = layout.get('.ui-workspace-layout__body')

    expect(Array.from(root.children).map((child) => child.className)).toEqual([
      'ui-workspace-layout__toolbar',
      'ui-workspace-layout__body',
      'ui-workspace-layout__status',
    ])

    expect(Array.from(body.children).map((child) => child.className)).toEqual([
      'ui-workspace-layout__sidebar',
      'ui-workspace-layout__content',
      'ui-workspace-layout__inspector',
    ])

    expect(layout.get('.ui-workspace-layout__toolbar').textContent?.trim()).toBe('Load example')

    expect(layout.get('.ui-workspace-layout__sidebar').textContent?.trim()).toBe('Open file')

    expect(layout.get('.ui-workspace-layout__content').textContent?.trim()).toBe('Edits: 0')

    expect(layout.get('.ui-workspace-layout__inspector').textContent?.trim()).toBe(
      'Inspect declaration',
    )

    expect(layout.get('.ui-workspace-layout__status').textContent?.trim()).toBe('Analysis ready')
  })

  it.each([
    { toolbar: false, status: false },
    { toolbar: false, status: true },
    { toolbar: true, status: false },
  ])('supports optional regions: $toolbar toolbar, $status status', (options) => {
    const layout = mountLayout(options)

    expect(layout.container.querySelector('.ui-workspace-layout__toolbar') !== null).toBe(
      options.toolbar,
    )

    expect(layout.container.querySelector('.ui-workspace-layout__status') !== null).toBe(
      options.status,
    )

    expect(layout.get('.ui-workspace-layout__body').children).toHaveLength(3)
  })

  it('defaults to the normal workspace layout', () => {
    const layout = mountLayout()

    expect(
      layout
        .get('.ui-workspace-layout')
        .classList.contains('ui-workspace-layout--inspector-expanded'),
    ).toBe(false)
  })

  it('supports an initially expanded inspector', () => {
    const layout = mountLayout({ inspectorExpanded: true })

    expect(
      layout
        .get('.ui-workspace-layout')
        .classList.contains('ui-workspace-layout--inspector-expanded'),
    ).toBe(true)

    expect(layout.get('.ui-workspace-layout__body').children).toHaveLength(3)

    expect(layout.get('.ui-workspace-layout__toolbar').textContent?.trim()).toBe('Load example')

    expect(layout.get('.ui-workspace-layout__status').textContent?.trim()).toBe('Analysis ready')
  })

  it('preserves region identity and local component state across expansion', async () => {
    const layout = mountLayout({ inspectorExpanded: false })
    const root = layout.get('.ui-workspace-layout')
    const sidebar = layout.get('.ui-workspace-layout__sidebar')
    const content = layout.get('.ui-workspace-layout__content')
    const inspector = layout.get('.ui-workspace-layout__inspector')
    const button = layout.get<HTMLButtonElement>('.ui-workspace-layout__content button')

    button.click()
    await nextTick()

    expect(button.textContent).toBe('Edits: 1')

    layout.expanded.value = true
    await nextTick()

    expect(root.classList.contains('ui-workspace-layout--inspector-expanded')).toBe(true)

    expect(layout.get('.ui-workspace-layout__sidebar')).toBe(sidebar)
    expect(layout.get('.ui-workspace-layout__content')).toBe(content)
    expect(layout.get('.ui-workspace-layout__inspector')).toBe(inspector)
    expect(button.isConnected).toBe(true)
    expect(button.textContent).toBe('Edits: 1')

    layout.expanded.value = false
    await nextTick()

    expect(root.classList.contains('ui-workspace-layout--inspector-expanded')).toBe(false)

    expect(layout.get('.ui-workspace-layout__content button')).toBe(button)

    button.click()
    await nextTick()

    expect(button.textContent).toBe('Edits: 2')
  })

  it('preserves consumer-provided accessibility semantics', () => {
    const layout = mountLayout()

    expect(
      layout.get('.ui-workspace-layout__sidebar nav[aria-label="Workspace files"]'),
    ).toBeTruthy()

    expect(
      layout.get('.ui-workspace-layout__inspector section[aria-label="Analysis"]'),
    ).toBeTruthy()

    expect(layout.get('.ui-workspace-layout__status [role="status"]').textContent).toBe(
      'Analysis ready',
    )
  })

  it('preserves independent interactions within the supplied regions', () => {
    const layout = mountLayout()

    layout.get<HTMLButtonElement>('.ui-workspace-layout__toolbar button').click()

    expect(layout.onToolbarAction).toHaveBeenCalledTimes(1)
    expect(layout.onSidebarAction).not.toHaveBeenCalled()
    expect(layout.onInspectorAction).not.toHaveBeenCalled()

    layout.get<HTMLButtonElement>('.ui-workspace-layout__sidebar button').click()

    expect(layout.onSidebarAction).toHaveBeenCalledTimes(1)
    expect(layout.onInspectorAction).not.toHaveBeenCalled()

    layout.get<HTMLButtonElement>('.ui-workspace-layout__inspector button').click()

    expect(layout.onInspectorAction).toHaveBeenCalledTimes(1)
    expect(layout.onToolbarAction).toHaveBeenCalledTimes(1)
    expect(layout.onSidebarAction).toHaveBeenCalledTimes(1)
  })

  it('reactively updates optional regions without replacing the workspace body', async () => {
    const layout = mountLayout()
    const body = layout.get('.ui-workspace-layout__body')
    const content = layout.get('.ui-workspace-layout__content')

    layout.showToolbar.value = false
    layout.showStatus.value = false

    await nextTick()

    expect(layout.container.querySelector('.ui-workspace-layout__toolbar')).toBeNull()

    expect(layout.container.querySelector('.ui-workspace-layout__status')).toBeNull()

    expect(layout.get('.ui-workspace-layout__body')).toBe(body)
    expect(layout.get('.ui-workspace-layout__content')).toBe(content)

    layout.showToolbar.value = true
    layout.showStatus.value = true
    layout.statusText.value = 'Analysis updated'

    await nextTick()

    expect(layout.get('.ui-workspace-layout__toolbar').textContent?.trim()).toBe('Load example')

    expect(layout.get('.ui-workspace-layout__status [role="status"]').textContent).toBe(
      'Analysis updated',
    )

    expect(layout.get('.ui-workspace-layout__body')).toBe(body)
    expect(layout.get('.ui-workspace-layout__content')).toBe(content)

    layout.statusText.value = 'Analysis ready'
    await nextTick()

    expect(layout.get('.ui-workspace-layout__status [role="status"]').textContent).toBe(
      'Analysis ready',
    )
  })
})
