import { afterEach, describe, expect, it, vi } from 'vitest'
import { createApp, h, nextTick, ref, type App as VueApplication } from 'vue'
import UiWorkspaceStatusBar from '../../src/molecules/workspace-status-bar/UiWorkspaceStatusBar.vue'

const mountedApplications: {
  readonly app: VueApplication
  readonly container: HTMLDivElement
}[] = []

function mountStatusBar(
  slots: {
    default?: () => ReturnType<typeof h>
    trailing?: () => ReturnType<typeof h>
  } = {},
) {
  const container = document.createElement('div')

  const app = createApp({
    render: () => h(UiWorkspaceStatusBar, {}, slots),
  })

  document.body.append(container)
  app.mount(container)
  mountedApplications.push({ app, container })

  return container
}

afterEach(() => {
  mountedApplications.splice(0).forEach(({ app, container }) => {
    app.unmount()
    container.remove()
  })
})

describe('UiWorkspaceStatusBar', () => {
  it('renders without item containers when no slots are supplied', () => {
    const container = mountStatusBar()

    expect(container.querySelector('.ui-workspace-status-bar')).not.toBeNull()

    expect(container.querySelectorAll('.ui-workspace-status-bar__items')).toHaveLength(0)
  })

  it('renders only the default items when no trailing content is supplied', () => {
    const container = mountStatusBar({
      default: () => h('span', '4 files'),
    })

    const items = container.querySelectorAll('.ui-workspace-status-bar__items')

    expect(items).toHaveLength(1)
    expect(items[0]?.textContent).toBe('4 files')
  })

  it('supports trailing content without default items', () => {
    const container = mountStatusBar({
      trailing: () => h('span', 'Local analysis, no code execution'),
    })

    const items = container.querySelectorAll('.ui-workspace-status-bar__items')

    expect(items).toHaveLength(1)
    expect(items[0]?.textContent).toBe('Local analysis, no code execution')
  })

  it('preserves the order and separation of both slot groups', () => {
    const container = mountStatusBar({
      default: () =>
        h('div', [
          h('span', '4 files'),
          h('span', 'Vue'),
          h('span', { role: 'status' }, 'Analysis ready'),
        ]),
      trailing: () => h('span', 'Local analysis, no code execution'),
    })

    const items = container.querySelectorAll('.ui-workspace-status-bar__items')

    expect(items).toHaveLength(2)

    expect(
      Array.from(items[0]?.querySelectorAll('span') ?? [], (item) => item.textContent),
    ).toEqual(['4 files', 'Vue', 'Analysis ready'])

    expect(items[1]?.textContent).toBe('Local analysis, no code execution')
    expect(items[0]?.querySelector('[role="status"]')?.textContent).toBe('Analysis ready')
  })

  it('preserves reactive status content and accessibility semantics', async () => {
    const status = ref('Analyzing documents…')

    const container = mountStatusBar({
      default: () => h('span', { role: 'status' }, status.value),
    })

    expect(container.querySelector('[role="status"]')?.textContent).toBe('Analyzing documents…')

    status.value = 'Analysis ready'

    await nextTick()

    expect(container.querySelector('[role="status"]')?.textContent).toBe('Analysis ready')

    status.value = 'Analysis failed'

    await nextTick()

    expect(container.querySelector('[role="status"]')?.textContent).toBe('Analysis failed')
  })

  it('preserves interactions supplied through the trailing slot', () => {
    const onClick = vi.fn()

    const container = mountStatusBar({
      default: () => h('span', 'Analysis failed'),
      trailing: () => h('button', { type: 'button', onClick }, 'Retry analysis'),
    })

    const button = container.querySelector<HTMLButtonElement>(
      '.ui-workspace-status-bar__items button',
    )

    expect(button?.textContent).toBe('Retry analysis')

    button?.click()

    expect(onClick).toHaveBeenCalledTimes(1)
  })
})
