import { afterEach, describe, expect, it } from 'vitest'
import { createApp, h, nextTick, ref, type App as VueApplication } from 'vue'
import UiDiagram from '../../src/molecules/diagram/UiDiagram.vue'
import type { UiDiagramProps } from '../../src/molecules/diagram/types.js'

const mountedApplications: {
  readonly app: VueApplication
  readonly container: HTMLDivElement
}[] = []

const source = 'flowchart TD\n  A --> B'

const image = `data:image/svg+xml,${encodeURIComponent(
  '<svg xmlns="http://www.w3.org/2000/svg" width="100" height="100"/>',
)}`

const replacementImage = `data:image/svg+xml,${encodeURIComponent(
  '<svg xmlns="http://www.w3.org/2000/svg" width="200" height="100"/>',
)}`

const readyDiagram = {
  status: 'ready',
  src: image,
  alt: 'Source flows through analysis.',
} satisfies UiDiagramProps

function mountDiagram(props: UiDiagramProps) {
  const container = document.createElement('div')
  const currentProps = ref(props)

  const app = createApp({
    render: () =>
      h(UiDiagram, currentProps.value, {
        source: () => h('pre', [h('code', source)]),
      }),
  })

  document.body.append(container)
  app.mount(container)
  mountedApplications.push({ app, container })

  return { container, currentProps }
}

afterEach(() => {
  mountedApplications.splice(0).forEach(({ app, container }) => {
    app.unmount()
    container.remove()
  })
})

describe('UiDiagram', () => {
  it('renders the supplied image with accessible alternative text', () => {
    const { container } = mountDiagram(readyDiagram)

    const diagram = container.querySelector('.ui-diagram')
    const renderedImage = container.querySelector('img')

    expect(renderedImage?.getAttribute('src')).toBe(image)
    expect(renderedImage?.getAttribute('alt')).toBe(readyDiagram.alt)
    expect(diagram?.getAttribute('aria-busy')).toBe('false')
    expect(container.querySelector('[role="status"]')).toBeNull()
    expect(container.querySelector('.ui-diagram__fallback')).toBeNull()
  })

  it('provides the original source through a collapsed disclosure', () => {
    const { container } = mountDiagram(readyDiagram)

    const details = container.querySelector('details')

    expect(details).not.toBeNull()
    expect(details?.open).toBe(false)
    expect(details?.querySelector('summary')?.textContent?.trim()).toBe('Diagram source')
    expect(details?.querySelector('pre code')?.textContent).toBe(source)
  })

  it('reports loading and exposes the original source', () => {
    const { container } = mountDiagram({
      ...readyDiagram,
      status: 'loading',
    })

    expect(container.querySelector('.ui-diagram')?.getAttribute('aria-busy')).toBe('true')

    expect(container.querySelector('[role="status"]')?.textContent?.trim()).toBe('Loading diagram…')

    expect(container.querySelector('img')).toBeNull()
    expect(container.querySelector('details')).toBeNull()
    expect(container.querySelector('.ui-diagram__fallback pre code')?.textContent).toBe(source)
  })

  it('reports unavailable diagrams even when an image source is supplied', () => {
    const { container } = mountDiagram({
      ...readyDiagram,
      status: 'unavailable',
    })

    expect(container.querySelector('.ui-diagram')?.getAttribute('aria-busy')).toBe('false')

    expect(container.querySelector('[role="status"]')?.textContent?.trim()).toBe(
      'Diagram unavailable.',
    )

    expect(container.querySelector('img')).toBeNull()
    expect(container.querySelector('details')).toBeNull()
    expect(container.querySelector('.ui-diagram__fallback pre code')?.textContent).toBe(source)
  })

  it.each([undefined, ''])('provides a fallback for a ready diagram with source %s', (src) => {
    const { container } = mountDiagram({
      status: 'ready',
      alt: readyDiagram.alt,
      ...(src === undefined ? {} : { src }),
    })

    expect(container.querySelector('img')).toBeNull()

    expect(container.querySelector('[role="status"]')?.textContent?.trim()).toBe(
      'Diagram unavailable.',
    )

    expect(container.querySelector('.ui-diagram__fallback pre code')?.textContent).toBe(source)
  })

  it('exposes the original source when an image fails to load', async () => {
    const { container } = mountDiagram(readyDiagram)

    const renderedImage = container.querySelector('img')

    expect(renderedImage).not.toBeNull()

    renderedImage?.dispatchEvent(new Event('error'))

    await nextTick()

    expect(container.querySelector('img')).toBeNull()
    expect(container.querySelector('details')).toBeNull()

    expect(container.querySelector('[role="status"]')?.textContent?.trim()).toBe(
      'Diagram unavailable.',
    )

    expect(container.querySelector('.ui-diagram__fallback pre code')?.textContent).toBe(source)

    expect(container.querySelector('.ui-diagram')?.getAttribute('aria-busy')).toBe('false')
  })

  it('recovers from an image failure when the source changes', async () => {
    const { container, currentProps } = mountDiagram(readyDiagram)

    container.querySelector('img')?.dispatchEvent(new Event('error'))

    await nextTick()

    expect(container.querySelector('img')).toBeNull()

    currentProps.value = {
      ...readyDiagram,
      src: replacementImage,
      alt: 'Updated analysis diagram.',
    }

    await nextTick()

    expect(container.querySelector('img')?.getAttribute('src')).toBe(replacementImage)

    expect(container.querySelector('img')?.getAttribute('alt')).toBe('Updated analysis diagram.')

    expect(container.querySelector('[role="status"]')).toBeNull()
    expect(container.querySelector('.ui-diagram__fallback')).toBeNull()
    expect(container.querySelector('details')?.open).toBe(false)
    expect(container.querySelector('details pre code')?.textContent).toBe(source)
  })

  it.each(['loading', 'unavailable'] as const)(
    'retries a failed image after transitioning through %s',
    async (status) => {
      const { container, currentProps } = mountDiagram(readyDiagram)

      container.querySelector('img')?.dispatchEvent(new Event('error'))

      await nextTick()

      expect(container.querySelector('img')).toBeNull()

      currentProps.value = {
        ...readyDiagram,
        status,
      }

      await nextTick()

      expect(container.querySelector('img')).toBeNull()
      expect(container.querySelector('.ui-diagram__fallback pre code')?.textContent).toBe(source)

      currentProps.value = readyDiagram

      await nextTick()

      expect(container.querySelector('img')?.getAttribute('src')).toBe(readyDiagram.src)
      expect(container.querySelector('img')?.getAttribute('alt')).toBe(readyDiagram.alt)
      expect(container.querySelector('[role="status"]')).toBeNull()
      expect(container.querySelector('.ui-diagram__fallback')).toBeNull()
      expect(container.querySelector('details pre code')?.textContent).toBe(source)
    },
  )

  it('responds to changing rendering states', async () => {
    const { container, currentProps } = mountDiagram({
      status: 'loading',
      alt: 'Diagram',
    })

    expect(container.querySelector('img')).toBeNull()

    currentProps.value = readyDiagram

    await nextTick()

    expect(container.querySelector('img')).not.toBeNull()
    expect(container.querySelector('[role="status"]')).toBeNull()

    currentProps.value = {
      ...readyDiagram,
      status: 'unavailable',
    }

    await nextTick()

    expect(container.querySelector('img')).toBeNull()
    expect(container.querySelector('[role="status"]')?.textContent?.trim()).toBe(
      'Diagram unavailable.',
    )

    currentProps.value = {
      status: 'loading',
      alt: 'Diagram',
    }

    await nextTick()

    expect(container.querySelector('[role="status"]')?.textContent?.trim()).toBe('Loading diagram…')

    expect(container.querySelector('.ui-diagram')?.getAttribute('aria-busy')).toBe('true')
  })
})
