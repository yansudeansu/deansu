import { afterEach, describe, expect, it, vi } from 'vitest'
import { createApp, h, type App as VueApplication } from 'vue'
import { UiButton, type UiButtonProps } from '../../src/index.js'

interface ButtonTestProps extends UiButtonProps {
  readonly onClick?: (event: MouseEvent) => void
  readonly 'aria-label'?: string
}

const mountedApplications: {
  readonly app: VueApplication
  readonly container: HTMLDivElement
}[] = []

function mountButton(props: ButtonTestProps = {}, label = 'Analyze styles') {
  const container = document.createElement('div')
  const app = createApp({
    render: () => h(UiButton, props, { default: () => label }),
  })

  document.body.append(container)
  app.mount(container)

  mountedApplications.push({ app, container })

  const button = container.querySelector('button')

  if (!button) {
    throw new Error('Button was not rendered.')
  }

  return button
}

afterEach(() => {
  mountedApplications.splice(0).forEach(({ app, container }) => {
    app.unmount()
    container.remove()
  })
})

describe('UiButton', () => {
  it('renders a native button with the default properties', () => {
    const button = mountButton()

    expect(button.textContent).toBe('Analyze styles')
    expect(button.type).toBe('button')
    expect(button.disabled).toBe(false)
    expect(button.classList.contains('ui-button')).toBe(true)
    expect(button.classList.contains('ui-button--primary')).toBe(true)
    expect(button.classList.contains('ui-button--md')).toBe(true)
  })

  it.each(['primary', 'secondary', 'outline', 'ghost', 'danger'] as const)(
    'renders the %s variant',
    (variant) => {
      const button = mountButton({ variant })

      expect(button.classList.contains(`ui-button--${variant}`)).toBe(true)
    },
  )

  it.each(['sm', 'md', 'lg'] as const)('renders the %s size', (size) => {
    const button = mountButton({ size })

    expect(button.classList.contains(`ui-button--${size}`)).toBe(true)
  })

  it.each(['button', 'submit', 'reset'] as const)('supports the native %s button type', (type) => {
    const button = mountButton({ type })

    expect(button.type).toBe(type)
  })

  it('emits the native mouse event when activated', () => {
    const onClick = vi.fn<(event: MouseEvent) => void>()
    const button = mountButton({ onClick })

    button.click()

    expect(onClick).toHaveBeenCalledTimes(1)
    expect(onClick).toHaveBeenCalledWith(expect.any(MouseEvent))
  })

  it('prevents activation when disabled', () => {
    const onClick = vi.fn<(event: MouseEvent) => void>()
    const button = mountButton({ disabled: true, onClick })

    button.click()

    expect(button.disabled).toBe(true)
    expect(onClick).not.toHaveBeenCalled()
  })

  it('forwards accessibility attributes to the native button', () => {
    const button = mountButton({ 'aria-label': 'Analyze styles' }, '')

    expect(button.getAttribute('aria-label')).toBe('Analyze styles')
  })
})
