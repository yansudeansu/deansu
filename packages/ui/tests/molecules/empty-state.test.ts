import { afterEach, describe, expect, it, vi } from 'vitest'
import { createApp, h, type App as VueApplication } from 'vue'
import UiEmptyState from '../../src/molecules/empty-state/UiEmptyState.vue'
import type { UiEmptyStateProps } from '../../src/molecules/empty-state/types.js'

const mountedApplications: {
  readonly app: VueApplication
  readonly container: HTMLDivElement
}[] = []

function mountEmptyState(props: UiEmptyStateProps, actions?: () => ReturnType<typeof h>) {
  const container = document.createElement('div')
  const app = createApp({
    render: () => h(UiEmptyState, props, actions ? { actions } : {}),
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

describe('UiEmptyState', () => {
  it.each([1, 2, 3, 4, 5, 6] as const)('renders a semantic h%i heading', (level) => {
    const container = mountEmptyState({
      heading: 'No files yet',
      level,
    })

    expect(container.querySelector(`h${level}`)?.textContent?.trim()).toBe('No files yet')
  })

  it('omits optional content when it is not provided', () => {
    const container = mountEmptyState({
      heading: 'No findings',
      level: 3,
    })

    expect(container.querySelector('svg')).toBeNull()
    expect(container.querySelector('.ui-empty-state__description')).toBeNull()
    expect(container.querySelector('.ui-empty-state__actions')).toBeNull()
  })

  it('renders an optional description', () => {
    const container = mountEmptyState({
      heading: 'No files yet',
      level: 3,
      description: 'Create a file to start your workspace.',
    })

    expect(container.querySelector('.ui-empty-state__description')?.textContent?.trim()).toBe(
      'Create a file to start your workspace.',
    )
  })

  it('renders an optional decorative icon', () => {
    const container = mountEmptyState({
      heading: 'No files yet',
      level: 3,
      icon: 'folder-open',
    })

    const icon = container.querySelector('svg.ui-empty-state__icon')

    expect(icon).not.toBeNull()
    expect(icon?.getAttribute('aria-hidden')).toBe('true')
  })

  it('renders interactive contextual actions', () => {
    const onClick = vi.fn()

    const container = mountEmptyState(
      {
        heading: 'No files yet',
        level: 3,
      },
      () => h('button', { type: 'button', onClick }, 'New file'),
    )

    const button = container.querySelector<HTMLButtonElement>('.ui-empty-state__actions button')

    expect(button?.textContent).toBe('New file')

    button?.click()

    expect(onClick).toHaveBeenCalledTimes(1)
  })
})
