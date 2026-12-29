import { afterEach, describe, expect, it, vi } from 'vitest'
import { createApp, h, nextTick, ref, type App as VueApplication } from 'vue'
import UiFindingGroup from '../../src/molecules/finding-group/UiFindingGroup.vue'
import type { UiFindingGroupProps } from '../../src/molecules/finding-group/types.js'
import UiFindingSection from '../../src/molecules/finding-section/UiFindingSection.vue'
import UiSourceLocation from '../../src/molecules/source-location/UiSourceLocation.vue'

const mountedApplications: {
  readonly app: VueApplication
  readonly container: HTMLDivElement
}[] = []

function mountFindingGroup(
  props: UiFindingGroupProps,
  content: () => ReturnType<typeof h> = () => h('span', 'Finding details'),
) {
  const container = document.createElement('div')
  const currentProps = ref(props)
  const onUpdateOpen = vi.fn((open: boolean) => {
    currentProps.value = { ...currentProps.value, open }
  })

  const app = createApp({
    render: () =>
      h(
        UiFindingGroup,
        {
          ...currentProps.value,
          'onUpdate:open': onUpdateOpen,
        },
        { default: content },
      ),
  })

  document.body.append(container)
  app.mount(container)
  mountedApplications.push({ app, container })

  return { container, currentProps, onUpdateOpen }
}

afterEach(() => {
  mountedApplications.splice(0).forEach(({ app, container }) => {
    app.unmount()
    container.remove()
  })
})

describe('UiFindingGroup', () => {
  it('renders a collapsed monospace finding by default', () => {
    const { container } = mountFindingGroup({
      label: '.card',
    })

    const details = container.querySelector('details')
    const label = container.querySelector('.ui-finding-group__label')

    expect(details).not.toBeNull()
    expect(details?.open).toBe(false)
    expect(label?.textContent?.trim()).toBe('.card')
    expect(label?.classList.contains('ui-finding-group__label--monospace')).toBe(true)
    expect(container.querySelector('summary')?.textContent?.trim()).toBe('.card')
  })

  it('renders an initially expanded finding with summary metadata', () => {
    const { container } = mountFindingGroup({
      label: '--card-spacing',
      summary: '2 def., 1 ref.',
      open: true,
    })

    expect(container.querySelector('details')?.open).toBe(true)
    expect(container.querySelector('summary')?.textContent).toContain('2 def., 1 ref.')
    expect(container.querySelector('.ui-finding-group__content')?.textContent).toContain(
      'Finding details',
    )
  })

  it('supports non-monospace labels', () => {
    const { container } = mountFindingGroup({
      label: 'Card component',
      monospace: false,
    })

    const label = container.querySelector('.ui-finding-group__label')

    expect(label?.textContent?.trim()).toBe('Card component')
    expect(label?.classList.contains('ui-finding-group__label--monospace')).toBe(false)
  })

  it('omits empty summary metadata', () => {
    const { container } = mountFindingGroup({
      label: '.card',
      summary: '',
    })

    expect(container.querySelector('summary')?.textContent?.trim()).toBe('.card')
  })

  it('forwards disclosure state changes to the consumer', async () => {
    const { container, currentProps, onUpdateOpen } = mountFindingGroup({
      label: '.card',
      open: false,
    })

    const details = container.querySelector('details')

    if (!details) {
      throw new Error('Finding disclosure was not rendered.')
    }

    details.open = true
    details.dispatchEvent(new Event('toggle'))

    await nextTick()

    expect(onUpdateOpen).toHaveBeenLastCalledWith(true)
    expect(currentProps.value.open).toBe(true)

    details.open = false
    details.dispatchEvent(new Event('toggle'))

    await nextTick()

    expect(onUpdateOpen).toHaveBeenLastCalledWith(false)
    expect(currentProps.value.open).toBe(false)
  })

  it('responds to externally controlled expansion', async () => {
    const { container, currentProps } = mountFindingGroup({
      label: '.card',
      open: false,
    })

    currentProps.value = {
      ...currentProps.value,
      open: true,
    }

    await nextTick()

    expect(container.querySelector('details')?.open).toBe(true)

    currentProps.value = {
      ...currentProps.value,
      open: false,
    }

    await nextTick()

    expect(container.querySelector('details')?.open).toBe(false)
  })

  it('preserves nested finding sections and source navigation', () => {
    const onNavigate = vi.fn()

    const { container } = mountFindingGroup(
      {
        label: '.card',
        summary: '1 def.',
        open: true,
      },
      () =>
        h(
          UiFindingSection,
          { label: 'Definitions', count: 1 },
          {
            default: () =>
              h(UiSourceLocation, {
                label: 'Card.vue:12:1',
                onNavigate,
              }),
          },
        ),
    )

    const content = container.querySelector('.ui-finding-group__content')

    expect(content?.textContent).toContain('Definitions')
    expect(content?.textContent).toContain('Card.vue:12:1')

    content?.querySelector('button')?.click()

    expect(onNavigate).toHaveBeenCalledExactlyOnceWith()
  })
})
