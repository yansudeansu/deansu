import { afterEach, describe, expect, it, vi } from 'vitest'
import { createApp, h, nextTick, type App as VueApplication } from 'vue'
import { UiIconButton, type UiIconButtonProps } from '../../src/index.js'

interface IconButtonTestProps extends UiIconButtonProps {
  readonly id?: string
  readonly class?: string
  readonly 'aria-controls'?: string
  readonly onClick?: (event: MouseEvent) => void
}

const mountedApplications: {
  readonly app: VueApplication
  readonly container: HTMLDivElement
}[] = []

function mountIconButton(props: IconButtonTestProps) {
  const container = document.createElement('div')
  const app = createApp({
    render: () => h(UiIconButton, props),
  })

  document.body.append(container)
  app.mount(container)

  mountedApplications.push({ app, container })

  const button = container.querySelector('button')

  if (!button) {
    throw new Error('Icon button was not rendered.')
  }

  return button
}

afterEach(() => {
  mountedApplications.splice(0).forEach(({ app, container }) => {
    app.unmount()
    container.remove()
  })
})

describe('UiIconButton', () => {
  it('renders an accessible icon-only button with default properties', () => {
    const button = mountIconButton({
      icon: 'sun',
      label: 'Light theme',
    })

    expect(button.getAttribute('aria-label')).toBe('Light theme')
    expect(button.hasAttribute('title')).toBe(false)
    expect(button.type).toBe('button')
    expect(button.disabled).toBe(false)
    expect(button.classList.contains('ui-button--ghost')).toBe(true)
    expect(button.classList.contains('ui-button--md')).toBe(true)
    expect(button.classList.contains('ui-button--icon-only')).toBe(true)
    expect(button.querySelector('svg')?.getAttribute('aria-hidden')).toBe('true')
  })

  it('forwards the variant, size and type to the underlying components', () => {
    const button = mountIconButton({
      icon: 'moon',
      label: 'Apply settings',
      variant: 'primary',
      size: 'lg',
      type: 'submit',
    })

    expect(button.type).toBe('submit')
    expect(button.classList.contains('ui-button--primary')).toBe(true)
    expect(button.classList.contains('ui-button--lg')).toBe(true)
    expect(button.querySelector('svg')?.classList.contains('ui-icon--lg')).toBe(true)
  })

  it('forwards the native click event', () => {
    const onClick = vi.fn<(event: MouseEvent) => void>()
    const button = mountIconButton({
      icon: 'monitor',
      label: 'System theme',
      onClick,
    })

    button.click()

    expect(onClick).toHaveBeenCalledTimes(1)
    expect(onClick).toHaveBeenCalledWith(expect.any(MouseEvent))
  })

  it('prevents activation when disabled', () => {
    const onClick = vi.fn<(event: MouseEvent) => void>()
    const button = mountIconButton({
      icon: 'sun',
      label: 'Light theme',
      disabled: true,
      onClick,
    })

    button.click()

    expect(button.disabled).toBe(true)
    expect(onClick).not.toHaveBeenCalled()
  })

  it('displays a decorative tooltip when the button receives focus', async () => {
    const button = mountIconButton({
      icon: 'close',
      label: 'Close search',
    })

    const tooltip = button.closest('.ui-tooltip')?.querySelector<HTMLElement>('[role="tooltip"]')

    expect(tooltip?.style.display).toBe('none')

    button.focus()
    await nextTick()

    expect(tooltip?.textContent?.trim()).toBe('Close search')
    expect(tooltip?.style.display).not.toBe('none')
    expect(tooltip?.getAttribute('aria-hidden')).toBe('true')
    expect(button.hasAttribute('aria-describedby')).toBe(false)
    expect(document.activeElement).toBe(button)
  })

  it('supports a custom tooltip placement', () => {
    const button = mountIconButton({
      icon: 'sun',
      label: 'Light theme',
      tooltipPlacement: 'top',
    })

    const tooltip = button.closest('.ui-tooltip')?.querySelector('[role="tooltip"]')

    expect(tooltip?.classList.contains('ui-tooltip__popup--top')).toBe(true)
  })

  it('forwards attributes to the button instead of the tooltip wrapper', () => {
    const button = mountIconButton({
      icon: 'close',
      label: 'Close search',
      id: 'close-search',
      class: 'custom-button',
      'aria-controls': 'search-dialog',
    })

    expect(button.id).toBe('close-search')
    expect(button.classList.contains('custom-button')).toBe(true)
    expect(button.getAttribute('aria-controls')).toBe('search-dialog')
    expect(button.parentElement?.hasAttribute('id')).toBe(false)
    expect(button.parentElement?.hasAttribute('aria-controls')).toBe(false)
    expect(button.parentElement?.classList.contains('custom-button')).toBe(false)
  })
})
