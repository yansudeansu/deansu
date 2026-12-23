import { afterEach, describe, expect, it } from 'vitest'
import { createApp, h, nextTick, ref, type App as VueApplication } from 'vue'
import { UiInput, type UiInputProps } from '../../src/index.js'

const mountedApplications: {
  readonly app: VueApplication
  readonly container: HTMLDivElement
}[] = []

function mountInput(props: Partial<UiInputProps> = {}) {
  const container = document.createElement('div')
  const value = ref(props.modelValue ?? '')
  const component = ref<InstanceType<typeof UiInput> | null>(null)

  const app = createApp({
    render: () =>
      h(UiInput, {
        ...props,
        ref: component,
        modelValue: value.value,
        'onUpdate:modelValue': (updatedValue: string) => {
          value.value = updatedValue
        },
        'aria-label': 'Example input',
        placeholder: 'Enter text',
      }),
  })

  document.body.append(container)
  app.mount(container)

  mountedApplications.push({ app, container })

  const input = container.querySelector('input')

  if (!input) {
    throw new Error('Input was not rendered.')
  }

  return { input, value, component }
}

afterEach(() => {
  mountedApplications.splice(0).forEach(({ app, container }) => {
    app.unmount()
    container.remove()
  })
})

describe('UiInput', () => {
  it('renders a text input and forwards native attributes', () => {
    const { input } = mountInput({ modelValue: 'Deansu' })

    expect(input.type).toBe('text')
    expect(input.value).toBe('Deansu')
    expect(input.getAttribute('aria-label')).toBe('Example input')
    expect(input.placeholder).toBe('Enter text')
  })

  it('updates the model when the user types', async () => {
    const { input, value } = mountInput()

    input.value = 'CSS'
    input.dispatchEvent(new Event('input', { bubbles: true }))

    await nextTick()

    expect(value.value).toBe('CSS')
  })

  it('updates the input when the model changes', async () => {
    const { input, value } = mountInput()

    value.value = 'Deansu'

    await nextTick()

    expect(input.value).toBe('Deansu')
  })

  it('supports alternate input types', () => {
    const { input } = mountInput({ type: 'password' })

    expect(input.type).toBe('password')
  })

  it('supports disabled inputs', () => {
    const { input } = mountInput({ disabled: true })

    expect(input.disabled).toBe(true)
  })

  it('exposes an imperative focus method', () => {
    const { input, component } = mountInput()

    component.value?.focus()

    expect(document.activeElement).toBe(input)
  })
})
