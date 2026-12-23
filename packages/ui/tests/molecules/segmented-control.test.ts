import { afterEach, describe, expect, it, vi } from 'vitest'
import { createApp, h, nextTick, ref, type App as VueApplication } from 'vue'
import {
  UiSegmentedControl,
  type UiSegmentedControlOption,
  type UiSegmentedControlProps,
} from '../../src/index.js'

type Preference = 'light' | 'system' | 'dark'

const options: readonly UiSegmentedControlOption<Preference>[] = [
  { value: 'light', label: 'Light', icon: 'sun' },
  { value: 'system', label: 'System', icon: 'monitor' },
  { value: 'dark', label: 'Dark', icon: 'moon' },
]

const mountedApplications: {
  readonly app: VueApplication
  readonly container: HTMLDivElement
}[] = []

function mountControl(overrides: Partial<UiSegmentedControlProps<Preference>> = {}) {
  const container = document.createElement('div')
  const selection = ref<Preference>(overrides.modelValue ?? 'system')
  const onUpdate = vi.fn<(value: Preference) => void>()

  const app = createApp({
    render: () =>
      h(UiSegmentedControl<Preference>, {
        label: 'Appearance',
        options,
        ...overrides,
        modelValue: selection.value,
        'onUpdate:modelValue': (value: Preference) => {
          selection.value = value
          onUpdate(value)
        },
      }),
  })

  document.body.append(container)
  app.mount(container)

  mountedApplications.push({ app, container })

  const radios = Array.from(container.querySelectorAll<HTMLInputElement>('input[type="radio"]'))

  return { container, radios, selection, onUpdate }
}

afterEach(() => {
  mountedApplications.splice(0).forEach(({ app, container }) => {
    app.unmount()
    container.remove()
  })
})

describe('UiSegmentedControl', () => {
  it('renders a labelled radio group with the selected value', () => {
    const { container, radios } = mountControl()

    expect(container.querySelector('legend')?.textContent?.trim()).toBe('Appearance')
    expect(radios).toHaveLength(3)
    expect(new Set(radios.map((radio) => radio.name)).size).toBe(1)
    expect(radios.find((radio) => radio.checked)?.value).toBe('system')
  })

  it('updates the selected value when an option is activated', async () => {
    const { radios, selection, onUpdate } = mountControl()

    radios.find((radio) => radio.value === 'dark')?.click()

    await nextTick()

    expect(selection.value).toBe('dark')
    expect(onUpdate).toHaveBeenCalledTimes(1)
    expect(onUpdate).toHaveBeenCalledWith('dark')
    expect(radios.find((radio) => radio.checked)?.value).toBe('dark')
  })

  it('prevents selection changes when disabled', () => {
    const { container, radios, selection, onUpdate } = mountControl({
      disabled: true,
    })

    expect(container.querySelector('fieldset')?.disabled).toBe(true)

    radios.find((radio) => radio.value === 'dark')?.click()

    expect(selection.value).toBe('system')
    expect(onUpdate).not.toHaveBeenCalled()
  })

  it('preserves accessible option labels in icon-only mode', () => {
    const { container } = mountControl({ iconOnly: true })

    const labels = Array.from(container.querySelectorAll('label'))

    expect(labels.map((label) => label.textContent?.trim())).toEqual(['Light', 'System', 'Dark'])

    expect(
      container.querySelectorAll('label span.ui-segmented-control__visually-hidden'),
    ).toHaveLength(3)

    expect(container.querySelectorAll('label svg[aria-hidden="true"]')).toHaveLength(3)
  })

  it('shows a tooltip when an icon-only option receives focus', async () => {
    const { container, radios } = mountControl({ iconOnly: true })

    const radio = radios.find((option) => option.value === 'system')

    if (!radio) {
      throw new Error('System option was not rendered.')
    }

    radio.focus()
    await nextTick()

    const tooltip = radio.closest('.ui-tooltip')?.querySelector<HTMLElement>('[role="tooltip"]')

    expect(tooltip?.textContent?.trim()).toBe('System')
    expect(tooltip?.style.display).not.toBe('none')
    expect(tooltip?.getAttribute('aria-hidden')).toBe('true')
    expect(radio.hasAttribute('aria-describedby')).toBe(false)
    expect(container.querySelector('label[title]')).toBeNull()
    expect(document.activeElement).toBe(radio)
  })

  it('does not open a tooltip when option labels are visible', async () => {
    const { radios } = mountControl()

    const radio = radios.find((option) => option.value === 'system')

    if (!radio) {
      throw new Error('System option was not rendered.')
    }

    radio.focus()
    await nextTick()

    const tooltip = radio.closest('.ui-tooltip')?.querySelector<HTMLElement>('[role="tooltip"]')

    expect(tooltip?.style.display).toBe('none')
  })

  it('preserves visible labels for options without icons in icon-only mode', async () => {
    const { radios, selection, onUpdate } = mountControl({
      iconOnly: true,
      options: [
        { value: 'system', label: 'System', icon: 'monitor' },
        { value: 'dark', label: 'Dark' },
      ],
    })

    const radio = radios.find((option) => option.value === 'dark')

    if (!radio) {
      throw new Error('Dark option was not rendered.')
    }

    const label = radio.closest('label')
    const tooltip = radio.closest('.ui-tooltip')?.querySelector<HTMLElement>('[role="tooltip"]')

    expect(label?.textContent?.trim()).toBe('Dark')
    expect(label?.querySelector('svg')).toBeNull()
    expect(label?.querySelector('span.ui-segmented-control__visually-hidden')).toBeNull()

    radio.focus()
    await nextTick()

    expect(tooltip?.style.display).toBe('none')
    expect(document.activeElement).toBe(radio)

    radio.click()
    await nextTick()

    expect(selection.value).toBe('dark')
    expect(onUpdate).toHaveBeenCalledWith('dark')
    expect(radio.checked).toBe(true)
  })
})
