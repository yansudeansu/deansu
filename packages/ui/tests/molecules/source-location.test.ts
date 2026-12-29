import { afterEach, describe, expect, it, vi } from 'vitest'
import { createApp, h, nextTick, ref, type App as VueApplication } from 'vue'
import UiSourceLocation from '../../src/molecules/source-location/UiSourceLocation.vue'
import type { UiSourceLocationProps } from '../../src/molecules/source-location/types.js'

const mountedApplications: {
  readonly app: VueApplication
  readonly container: HTMLDivElement
}[] = []

function mountSourceLocation(props: UiSourceLocationProps, context?: () => string) {
  const container = document.createElement('div')
  const currentProps = ref(props)
  const onNavigate = vi.fn()

  const app = createApp({
    render: () =>
      h(UiSourceLocation, { ...currentProps.value, onNavigate }, context ? { context } : {}),
  })

  document.body.append(container)
  app.mount(container)
  mountedApplications.push({ app, container })

  return { container, currentProps, onNavigate }
}

afterEach(() => {
  mountedApplications.splice(0).forEach(({ app, container }) => {
    app.unmount()
    container.remove()
  })
})

describe('UiSourceLocation', () => {
  it('renders a native navigation button with the supplied label', () => {
    const { container } = mountSourceLocation({
      label: 'Card.vue:13:3',
    })

    const button = container.querySelector<HTMLButtonElement>('button.ui-source-location')

    expect(button).not.toBeNull()
    expect(button?.type).toBe('button')
    expect(button?.disabled).toBe(false)
    expect(button?.textContent?.trim()).toBe('Card.vue:13:3')
    expect(button?.querySelector('.ui-source-location__indicator')).not.toBeNull()
    expect(button?.querySelector('.ui-source-location__context')).toBeNull()

    button?.focus()

    expect(document.activeElement).toBe(button)
  })

  it('emits navigation without an additional payload', () => {
    const { container, onNavigate } = mountSourceLocation({
      label: 'Card.vue:13:3',
    })

    container.querySelector('button')?.click()

    expect(onNavigate).toHaveBeenCalledExactlyOnceWith()
  })

  it('preserves long source labels and contextual information', () => {
    const label = 'src/components/shared/cards/Card.vue:128:16'

    const { container } = mountSourceLocation({ label }, () => 'Custom property declaration')

    expect(container.querySelector('.ui-source-location__label')?.textContent).toBe(label)

    expect(container.querySelector('.ui-source-location__context')?.textContent).toBe(
      'Custom property declaration',
    )
  })

  it('prevents navigation when disabled', () => {
    const { container, onNavigate } = mountSourceLocation({
      label: 'Card.vue:13:3',
      disabled: true,
    })

    const button = container.querySelector('button')

    expect(button).not.toBeNull()
    expect(button?.disabled).toBe(true)

    button?.click()
    button?.dispatchEvent(new MouseEvent('click', { bubbles: true }))

    expect(onNavigate).not.toHaveBeenCalled()
  })

  it.each([false, true])(
    'renders non-interactive read-only content with disabled=%s',
    (disabled) => {
      const { container, onNavigate } = mountSourceLocation({
        label: 'Card.vue:13:3',
        readOnly: true,
        disabled,
      })

      const location = container.querySelector<HTMLElement>('span.ui-source-location')

      expect(location).not.toBeNull()
      expect(location?.textContent?.trim()).toBe('Card.vue:13:3')
      expect(location?.classList.contains('ui-source-location--read-only')).toBe(true)
      expect(location?.hasAttribute('type')).toBe(false)
      expect(location?.hasAttribute('disabled')).toBe(false)
      expect(location?.hasAttribute('tabindex')).toBe(false)
      expect(location?.querySelector('.ui-source-location__indicator')).toBeNull()
      expect(container.querySelector('button')).toBeNull()

      location?.click()

      expect(onNavigate).not.toHaveBeenCalled()
    },
  )

  it('responds to changes in the source label and interaction state', async () => {
    const { container, currentProps, onNavigate } = mountSourceLocation({
      label: 'Card.vue:13:3',
    })

    currentProps.value = {
      label: 'global.css:4:1',
      disabled: true,
    }

    await nextTick()

    expect(container.querySelector('button')?.textContent?.trim()).toBe('global.css:4:1')
    expect(container.querySelector('button')?.disabled).toBe(true)

    currentProps.value = {
      label: 'global.css:4:1',
      readOnly: true,
    }

    await nextTick()

    expect(container.querySelector('button')).toBeNull()
    expect(container.querySelector('span.ui-source-location')).not.toBeNull()

    currentProps.value = {
      label: 'global.css:4:1',
    }

    await nextTick()

    container.querySelector('button')?.click()

    expect(onNavigate).toHaveBeenCalledExactlyOnceWith()
  })
})
