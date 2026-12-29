import { afterEach, describe, expect, it, vi } from 'vitest'
import { createApp, h, type App as VueApplication } from 'vue'
import UiDiagnosticItem from '../../src/molecules/diagnostic-item/UiDiagnosticItem.vue'
import type { UiDiagnosticItemProps } from '../../src/molecules/diagnostic-item/types.js'
import UiSourceLocation from '../../src/molecules/source-location/UiSourceLocation.vue'

const mountedApplications: {
  readonly app: VueApplication
  readonly container: HTMLDivElement
}[] = []

function mountDiagnosticItem(
  props: UiDiagnosticItemProps,
  slots: {
    source?: () => ReturnType<typeof h>
    related?: () => ReturnType<typeof h>
  } = {},
) {
  const container = document.createElement('div')
  const app = createApp({
    render: () => h(UiDiagnosticItem, props, slots),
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

const diagnostic = {
  severity: 'warning',
  severityLabel: 'Warning',
  title: 'Unresolved custom property',
} satisfies UiDiagnosticItemProps

describe('UiDiagnosticItem', () => {
  it.each([
    ['error', 'Error'],
    ['warning', 'Warning'],
    ['info', 'Information'],
    ['hint', 'Hint'],
  ] as const)('renders the supplied %s severity and title', (severity, severityLabel) => {
    const container = mountDiagnosticItem({
      ...diagnostic,
      severity,
      severityLabel,
    })

    const indicator = container.querySelector(`.ui-severity-indicator--${severity}`)

    expect(indicator?.textContent?.trim()).toBe(severityLabel)
    expect(container.textContent).toContain(diagnostic.title)
  })

  it('omits optional descriptions and location containers', () => {
    const container = mountDiagnosticItem(diagnostic)

    expect(container.querySelector('.ui-text--caption')).toBeNull()
    expect(container.querySelector('.ui-diagnostic-item__locations')).toBeNull()
    expect(container.querySelector('.ui-diagnostic-item__related')).toBeNull()
  })

  it('renders an optional diagnostic description', () => {
    const description = 'No definition of --card-color was found.'

    const container = mountDiagnosticItem({
      ...diagnostic,
      description,
    })

    expect(container.querySelector('.ui-text--caption')?.textContent?.trim()).toBe(description)
  })

  it('renders a primary source location and preserves its navigation', () => {
    const onNavigate = vi.fn()

    const container = mountDiagnosticItem(diagnostic, {
      source: () =>
        h(UiSourceLocation, {
          label: 'Card.vue:13:3',
          onNavigate,
        }),
    })

    const button = container.querySelector<HTMLButtonElement>(
      '.ui-diagnostic-item__locations button',
    )

    expect(button?.textContent?.trim()).toBe('Card.vue:13:3')
    expect(container.querySelector('.ui-diagnostic-item__related')).toBeNull()

    button?.click()

    expect(onNavigate).toHaveBeenCalledTimes(1)
  })

  it('supports related locations without a primary source', () => {
    const container = mountDiagnosticItem(diagnostic, {
      related: () =>
        h(UiSourceLocation, {
          label: 'global.css:4:1',
          readOnly: true,
        }),
    })

    expect(container.querySelector('.ui-diagnostic-item__related')?.textContent?.trim()).toBe(
      'global.css:4:1',
    )

    expect(container.querySelector('button')).toBeNull()
  })

  it('preserves independent navigation for primary and related locations', () => {
    const navigatePrimary = vi.fn()
    const navigateRelated = vi.fn()

    const container = mountDiagnosticItem(diagnostic, {
      source: () =>
        h(UiSourceLocation, {
          label: 'Card.vue:13:3',
          onNavigate: navigatePrimary,
        }),
      related: () =>
        h('div', [
          h('span', 'Related locations'),
          h(UiSourceLocation, {
            label: 'global.css:4:1',
            onNavigate: navigateRelated,
          }),
        ]),
    })

    const buttons = container.querySelectorAll<HTMLButtonElement>(
      '.ui-diagnostic-item__locations button',
    )

    expect(Array.from(buttons, (button) => button.textContent?.trim())).toEqual([
      'Card.vue:13:3',
      'global.css:4:1',
    ])

    expect(container.querySelector('.ui-diagnostic-item__related')?.textContent).toContain(
      'Related locations',
    )

    buttons[0]?.click()

    expect(navigatePrimary).toHaveBeenCalledTimes(1)
    expect(navigateRelated).not.toHaveBeenCalled()

    buttons[1]?.click()

    expect(navigatePrimary).toHaveBeenCalledTimes(1)
    expect(navigateRelated).toHaveBeenCalledTimes(1)
  })
})
