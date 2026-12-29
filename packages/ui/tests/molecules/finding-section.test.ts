import { afterEach, describe, expect, it, vi } from 'vitest'
import { createApp, h, type App as VueApplication } from 'vue'
import UiFindingSection from '../../src/molecules/finding-section/UiFindingSection.vue'
import type { UiFindingSectionProps } from '../../src/molecules/finding-section/types.js'
import UiSourceLocation from '../../src/molecules/source-location/UiSourceLocation.vue'

const mountedApplications: {
  readonly app: VueApplication
  readonly container: HTMLDivElement
}[] = []

function mountFindingSection(
  props: UiFindingSectionProps,
  content: () => ReturnType<typeof h> = () => h('span', 'Section content'),
) {
  const container = document.createElement('div')
  const app = createApp({
    render: () => h(UiFindingSection, props, { default: content }),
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

describe('UiFindingSection', () => {
  it('renders the section label and supplied content', () => {
    const container = mountFindingSection({
      label: 'Definitions',
    })

    expect(container.querySelector('.ui-finding-section__header')?.textContent?.trim()).toBe(
      'Definitions',
    )

    expect(container.querySelector('.ui-finding-section__content')?.textContent?.trim()).toBe(
      'Section content',
    )
  })

  it('omits the count when it is not supplied', () => {
    const container = mountFindingSection({
      label: 'Source',
    })

    expect(container.querySelector('.ui-finding-section__header .ui-text--caption')).toBeNull()
  })

  it.each([0, 1, 12])('renders an explicit count of %i', (count) => {
    const container = mountFindingSection({
      label: 'References',
      count,
    })

    expect(
      container.querySelector('.ui-finding-section__header .ui-text--caption')?.textContent?.trim(),
    ).toBe(String(count))
  })

  it('preserves interactive source locations in the content slot', () => {
    const onNavigate = vi.fn()

    const container = mountFindingSection(
      {
        label: 'References',
        count: 1,
      },
      () =>
        h(UiSourceLocation, {
          label: 'Card.vue:6:19',
          onNavigate,
        }),
    )

    const button = container.querySelector<HTMLButtonElement>('.ui-finding-section__content button')

    expect(button?.textContent?.trim()).toBe('Card.vue:6:19')

    button?.click()

    expect(onNavigate).toHaveBeenCalledExactlyOnceWith()
  })
})
