import { afterEach, describe, expect, it, vi } from 'vitest'
import { createApp, h, nextTick, ref, type App as VueApplication } from 'vue'
import UiWorkspaceToolbar from '../../src/molecules/workspace-toolbar/UiWorkspaceToolbar.vue'
import type { UiWorkspaceToolbarProps } from '../../src/molecules/workspace-toolbar/types.js'

const mountedApplications: {
  readonly app: VueApplication
  readonly container: HTMLDivElement
}[] = []

function mountToolbar(props: UiWorkspaceToolbarProps, actions?: () => ReturnType<typeof h>) {
  const container = document.createElement('div')
  const currentProps = ref(props)

  const app = createApp({
    render: () => h(UiWorkspaceToolbar, currentProps.value, actions ? { actions } : {}),
  })

  document.body.append(container)
  app.mount(container)
  mountedApplications.push({ app, container })

  return { container, currentProps }
}

afterEach(() => {
  mountedApplications.splice(0).forEach(({ app, container }) => {
    app.unmount()
    container.remove()
  })
})

describe('UiWorkspaceToolbar', () => {
  it.each([1, 2, 3, 4, 5, 6] as const)('renders a semantic h%i workspace heading', (level) => {
    const { container } = mountToolbar({
      heading: 'Workspace',
      level,
    })

    expect(container.querySelector(`h${level}`)?.textContent?.trim()).toBe('Workspace')
  })

  it('omits the actions container when no actions are supplied', () => {
    const { container } = mountToolbar({
      heading: 'Workspace',
      level: 2,
    })

    expect(container.querySelector('.ui-workspace-toolbar__actions')).toBeNull()
  })

  it('preserves independent workspace actions and their order', () => {
    const onReset = vi.fn()
    const onExample = vi.fn()
    const onPreview = vi.fn()

    const { container } = mountToolbar(
      {
        heading: 'Workspace',
        level: 2,
      },
      () =>
        h('div', [
          h('button', { type: 'button', onClick: onReset }, 'New workspace'),
          h('button', { type: 'button', onClick: onExample }, 'Load example'),
          h('button', { type: 'button', onClick: onPreview }, 'Preview'),
        ]),
    )

    const buttons = container.querySelectorAll<HTMLButtonElement>(
      '.ui-workspace-toolbar__actions button',
    )

    expect(Array.from(buttons, (button) => button.textContent)).toEqual([
      'New workspace',
      'Load example',
      'Preview',
    ])

    buttons[0]?.click()

    expect(onReset).toHaveBeenCalledTimes(1)
    expect(onExample).not.toHaveBeenCalled()
    expect(onPreview).not.toHaveBeenCalled()

    buttons[1]?.click()

    expect(onReset).toHaveBeenCalledTimes(1)
    expect(onExample).toHaveBeenCalledTimes(1)
    expect(onPreview).not.toHaveBeenCalled()

    buttons[2]?.click()

    expect(onReset).toHaveBeenCalledTimes(1)
    expect(onExample).toHaveBeenCalledTimes(1)
    expect(onPreview).toHaveBeenCalledTimes(1)
  })

  it('responds to changes in the heading and its semantic level', async () => {
    const { container, currentProps } = mountToolbar({
      heading: 'Workspace',
      level: 2,
    })

    currentProps.value = {
      heading: 'Example workspace',
      level: 3,
    }

    await nextTick()

    expect(container.querySelector('h2')).toBeNull()
    expect(container.querySelector('h3')?.textContent?.trim()).toBe('Example workspace')
  })
})
