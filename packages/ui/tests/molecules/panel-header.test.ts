import { afterEach, describe, expect, it, vi } from 'vitest'
import { createApp, h, type App as VueApplication } from 'vue'
import UiPanelHeader from '../../src/molecules/panel-header/UiPanelHeader.vue'
import type { UiPanelHeaderProps } from '../../src/molecules/panel-header/types.js'

const mountedApplications: {
  readonly app: VueApplication
  readonly container: HTMLDivElement
}[] = []

function mountPanelHeader(props: UiPanelHeaderProps, actions?: () => ReturnType<typeof h>) {
  const container = document.createElement('div')
  const app = createApp({
    render: () => h(UiPanelHeader, props, actions ? { actions } : {}),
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

describe('UiPanelHeader', () => {
  it.each([1, 2, 3, 4, 5, 6] as const)('renders a semantic h%i heading', (level) => {
    const container = mountPanelHeader({
      heading: 'Files',
      level,
    })

    expect(container.querySelector(`h${level}`)?.textContent?.trim()).toBe('Files')
  })

  it('omits the actions container when no actions are provided', () => {
    const container = mountPanelHeader({
      heading: 'Analysis',
      level: 2,
    })

    expect(container.querySelector('.ui-panel-header__actions')).toBeNull()
  })

  it('renders independent contextual actions', () => {
    const createFile = vi.fn()
    const createFolder = vi.fn()

    const container = mountPanelHeader(
      {
        heading: 'Files',
        level: 2,
      },
      () =>
        h('div', [
          h('button', { type: 'button', onClick: createFile }, 'New file'),
          h('button', { type: 'button', onClick: createFolder }, 'New folder'),
        ]),
    )

    const buttons = container.querySelectorAll<HTMLButtonElement>(
      '.ui-panel-header__actions button',
    )

    expect(Array.from(buttons, (button) => button.textContent)).toEqual(['New file', 'New folder'])

    buttons[0]?.click()

    expect(createFile).toHaveBeenCalledTimes(1)
    expect(createFolder).not.toHaveBeenCalled()

    buttons[1]?.click()

    expect(createFile).toHaveBeenCalledTimes(1)
    expect(createFolder).toHaveBeenCalledTimes(1)
  })
})
