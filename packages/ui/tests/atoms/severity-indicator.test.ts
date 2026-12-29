import { afterEach, describe, expect, it } from 'vitest'
import { createApp, h, type App as VueApplication } from 'vue'
import UiSeverityIndicator from '../../src/atoms/severity-indicator/UiSeverityIndicator.vue'
import type { UiSeverityIndicatorProps } from '../../src/atoms/severity-indicator/types.js'

const mountedApplications: {
  readonly app: VueApplication
  readonly container: HTMLDivElement
}[] = []

function mountIndicator(props: UiSeverityIndicatorProps) {
  const container = document.createElement('div')
  const app = createApp({
    render: () => h(UiSeverityIndicator, props),
  })

  document.body.append(container)
  app.mount(container)

  mountedApplications.push({ app, container })

  const indicator = container.querySelector<HTMLElement>('.ui-severity-indicator')

  if (!indicator) {
    throw new Error('Severity indicator was not rendered.')
  }

  return indicator
}

afterEach(() => {
  mountedApplications.splice(0).forEach(({ app, container }) => {
    app.unmount()
    container.remove()
  })
})

describe('UiSeverityIndicator', () => {
  it('renders a visible label and decorative icon by default', () => {
    const indicator = mountIndicator({
      severity: 'warning',
      label: 'Warning',
    })

    expect(indicator.textContent).toBe('Warning')
    expect(indicator.classList.contains('ui-severity-indicator--compact')).toBe(false)
    expect(indicator.hasAttribute('tabindex')).toBe(false)
    expect(indicator.hasAttribute('aria-hidden')).toBe(false)
    expect(indicator.querySelector('svg')?.getAttribute('aria-hidden')).toBe('true')
  })

  it.each(['error', 'warning', 'info', 'hint'] as const)('supports the %s severity', (severity) => {
    const indicator = mountIndicator({
      severity,
      label: severity,
    })

    expect(indicator.classList.contains(`ui-severity-indicator--${severity}`)).toBe(true)
    expect(indicator.textContent).toBe(severity)
    expect(indicator.querySelector('svg')).not.toBeNull()
  })

  it('renders distinct icons for all severity levels', () => {
    const severities = ['error', 'warning', 'info', 'hint'] as const

    const icons = severities.map((severity) => {
      const indicator = mountIndicator({
        severity,
        label: severity,
      })

      return Array.from(indicator.querySelectorAll('svg path'), (path) =>
        path.getAttribute('d'),
      ).join(' ')
    })

    expect(icons.every((icon) => icon.length > 0)).toBe(true)
    expect(new Set(icons).size).toBe(severities.length)
  })

  it('renders an accessible compact count', () => {
    const indicator = mountIndicator({
      severity: 'warning',
      label: '2 warnings',
      variant: 'count',
      count: 2,
    })

    expect(indicator.classList.contains('ui-severity-indicator--compact')).toBe(true)
    expect(indicator.textContent).toBe('2')
    expect(indicator.getAttribute('role')).toBe('img')
    expect(indicator.getAttribute('aria-label')).toBe('2 warnings')
    expect(indicator.getAttribute('tabindex')).toBe('0')
    expect(indicator.querySelector('span')?.getAttribute('aria-hidden')).toBe('true')
  })

  it('defaults the count to zero', () => {
    const indicator = mountIndicator({
      severity: 'error',
      label: '0 errors',
      variant: 'count',
    })

    expect(indicator.textContent).toBe('0')
    expect(indicator.getAttribute('aria-label')).toBe('0 errors')
  })

  it('renders an accessible icon without visible text', () => {
    const indicator = mountIndicator({
      severity: 'info',
      label: 'Information',
      variant: 'icon',
      count: 3,
    })

    expect(indicator.classList.contains('ui-severity-indicator--compact')).toBe(true)
    expect(indicator.textContent).toBe('')
    expect(indicator.querySelector('svg')).not.toBeNull()
    expect(indicator.getAttribute('role')).toBe('img')
    expect(indicator.getAttribute('aria-label')).toBe('Information')
    expect(indicator.getAttribute('tabindex')).toBe('0')
  })

  it('renders a decorative label without exposing redundant content', () => {
    const indicator = mountIndicator({
      severity: 'warning',
      label: 'Warning',
      decorative: true,
    })

    expect(indicator.textContent).toBe('Warning')
    expect(indicator.getAttribute('aria-hidden')).toBe('true')
    expect(indicator.hasAttribute('tabindex')).toBe(false)
    expect(indicator.hasAttribute('role')).toBe(false)
  })

  it('renders a decorative count without an independent accessible label', () => {
    const indicator = mountIndicator({
      severity: 'warning',
      label: '2 warnings',
      variant: 'count',
      count: 2,
      decorative: true,
    })

    expect(indicator.textContent).toBe('2')
    expect(indicator.getAttribute('aria-hidden')).toBe('true')
    expect(indicator.hasAttribute('aria-label')).toBe(false)
    expect(indicator.hasAttribute('role')).toBe(false)
    expect(indicator.hasAttribute('tabindex')).toBe(false)
  })

  it('renders a decorative icon without visible text or keyboard focus', () => {
    const indicator = mountIndicator({
      severity: 'hint',
      label: 'Hint',
      variant: 'icon',
      count: 3,
      decorative: true,
    })

    expect(indicator.textContent).toBe('')
    expect(indicator.querySelector('svg')).not.toBeNull()
    expect(indicator.getAttribute('aria-hidden')).toBe('true')
    expect(indicator.hasAttribute('aria-label')).toBe(false)
    expect(indicator.hasAttribute('role')).toBe(false)
    expect(indicator.hasAttribute('tabindex')).toBe(false)
  })
})
