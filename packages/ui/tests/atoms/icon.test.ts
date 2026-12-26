import { afterEach, describe, expect, it } from 'vitest'
import { createApp, h, type App as VueApplication } from 'vue'
import { UiIcon, type UiIconProps } from '../../src/index.js'

const mountedApplications: {
  readonly app: VueApplication
  readonly container: HTMLDivElement
}[] = []

function mountIcon(props: UiIconProps) {
  const container = document.createElement('div')
  const app = createApp({
    render: () => h(UiIcon, props),
  })

  document.body.append(container)
  app.mount(container)

  mountedApplications.push({ app, container })

  const icon = container.querySelector('svg')

  if (!icon) {
    throw new Error('Icon was not rendered.')
  }

  return icon
}

afterEach(() => {
  mountedApplications.splice(0).forEach(({ app, container }) => {
    app.unmount()
    container.remove()
  })
})

describe('UiIcon', () => {
  it('renders a decorative SVG with the default size', () => {
    const icon = mountIcon({ name: 'sun' })

    expect(icon.getAttribute('viewBox')).toBe('0 0 24 24')
    expect(icon.getAttribute('aria-hidden')).toBe('true')
    expect(icon.getAttribute('focusable')).toBe('false')
    expect(icon.classList.contains('ui-icon--md')).toBe(true)
    expect(icon.querySelector('path')).not.toBeNull()
  })

  it('renders different paths for different icon names', () => {
    const names = [
      'sun',
      'monitor',
      'moon',
      'search',
      'close',
      'plus',
      'minus',
      'maximize',
      'minimize',
      'more-horizontal',
    ] as const
    const icons = names.map((name) => mountIcon({ name }))

    const paths = icons.map((icon) =>
      Array.from(icon.querySelectorAll('path'), (path) => path.getAttribute('d')).join(' '),
    )

    expect(paths.every((path) => path.length > 0)).toBe(true)
    expect(new Set(paths).size).toBe(names.length)
  })

  it.each(['sm', 'lg'] as const)('supports the %s size', (size) => {
    const icon = mountIcon({ name: 'sun', size })

    expect(icon.classList.contains(`ui-icon--${size}`)).toBe(true)
  })
})
