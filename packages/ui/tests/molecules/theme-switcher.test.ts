import { describe, expect, it, vi } from 'vitest'
import { createApp, h } from 'vue'
import { UiThemeSwitcher, type UiThemePreference } from '../../src/index.js'

describe('UiThemeSwitcher', () => {
  it('renders the theme preferences and emits the selected value', () => {
    const container = document.createElement('div')
    const onUpdate = vi.fn<(value: UiThemePreference) => void>()

    const app = createApp({
      render: () =>
        h(UiThemeSwitcher, {
          modelValue: 'system',
          'onUpdate:modelValue': onUpdate,
        }),
    })

    document.body.append(container)
    app.mount(container)

    try {
      const radios = Array.from(container.querySelectorAll<HTMLInputElement>('input[type="radio"]'))

      expect(container.querySelector('legend')?.textContent?.trim()).toBe('Theme')
      expect(radios.map((radio) => radio.value)).toEqual(['light', 'system', 'dark'])
      expect(radios.find((radio) => radio.checked)?.value).toBe('system')

      radios.find((radio) => radio.value === 'dark')?.click()

      expect(onUpdate).toHaveBeenCalledExactlyOnceWith('dark')
    } finally {
      app.unmount()
      container.remove()
    }
  })

  it('forwards accessibility and disabled properties to the segmented control', () => {
    const container = document.createElement('div')
    const app = createApp(UiThemeSwitcher, {
      modelValue: 'light',
      label: 'Color scheme',
      iconOnly: false,
      disabled: true,
    })

    app.mount(container)

    try {
      expect(container.querySelector('legend')?.textContent?.trim()).toBe('Color scheme')
      expect(container.querySelector('fieldset')?.disabled).toBe(true)
      expect(
        container.querySelectorAll('label span.ui-segmented-control__visually-hidden'),
      ).toHaveLength(0)
    } finally {
      app.unmount()
    }
  })
})
