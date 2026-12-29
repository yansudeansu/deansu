import { afterEach, describe, expect, it, onTestFinished, vi } from 'vitest'
import { createApp, h, nextTick, ref } from 'vue'
import MarkdownDiagram from '../src/components/MarkdownDiagram.vue'
import { renderMermaid } from '../src/content/mermaid.js'
import type { MermaidImage } from '../src/content/mermaid.js'

vi.mock('../src/content/mermaid.js', () => ({
  renderMermaid: vi.fn(),
}))

const source = 'flowchart TD\n  A --> B'
const replacementSource = 'flowchart TD\n  B --> C'

const firstImage: MermaidImage = {
  src: `data:image/svg+xml,${encodeURIComponent(
    '<svg xmlns="http://www.w3.org/2000/svg"><title>First</title></svg>',
  )}`,
  alt: 'First diagram',
}

const secondImage: MermaidImage = {
  src: `data:image/svg+xml,${encodeURIComponent(
    '<svg xmlns="http://www.w3.org/2000/svg"><title>Second</title></svg>',
  )}`,
  alt: 'Second diagram',
}

function deferredImage() {
  let resolve!: (image: MermaidImage) => void
  let reject!: (reason: Error) => void

  const promise = new Promise<MermaidImage>((resolvePromise, rejectPromise) => {
    resolve = resolvePromise
    reject = rejectPromise
  })

  return { promise, resolve, reject }
}

function mountDiagram(initialSource = source) {
  const container = document.createElement('div')
  const currentSource = ref(initialSource)

  document.body.append(container)

  const app = createApp({
    render: () =>
      h(
        MarkdownDiagram,
        { source: currentSource.value },
        {
          default: () => h('pre', [h('code', currentSource.value)]),
        },
      ),
  })

  app.mount(container)

  let mounted = true

  function unmount() {
    if (mounted) {
      app.unmount()
      mounted = false
    }

    container.remove()
  }

  onTestFinished(unmount)

  return {
    container,
    currentSource,
    unmount,
    image: () => container.querySelector('img'),
    status: () => container.querySelector('[role="status"]')?.textContent?.trim(),
    busy: () => container.querySelector('.ui-diagram')?.getAttribute('aria-busy'),
    fallback: () => container.querySelector('.ui-diagram__fallback pre code')?.textContent,
  }
}

afterEach(() => {
  document.documentElement.removeAttribute('data-theme')
})

describe('MarkdownDiagram rendering lifecycle', () => {
  it('exposes the source while loading and renders the completed image', async () => {
    const pending = deferredImage()

    vi.mocked(renderMermaid).mockReturnValueOnce(pending.promise)

    const diagram = mountDiagram()

    await vi.waitFor(() => {
      expect(renderMermaid).toHaveBeenCalledTimes(1)
    })

    expect(diagram.status()).toBe('Loading diagram…')
    expect(diagram.busy()).toBe('true')
    expect(diagram.image()).toBeNull()
    expect(diagram.fallback()).toBe(source)

    pending.resolve(firstImage)

    await vi.waitFor(() => {
      expect(diagram.image()?.getAttribute('src')).toBe(firstImage.src)
    })

    expect(diagram.image()?.getAttribute('alt')).toBe(firstImage.alt)
    expect(diagram.busy()).toBe('false')
    expect(diagram.status()).toBeUndefined()
    expect(diagram.fallback()).toBeUndefined()
    expect(diagram.container.querySelector('details')?.open).toBe(false)
    expect(diagram.container.querySelector('details pre code')?.textContent).toBe(source)
  })

  it('invalidates the previous image when the diagram source changes', async () => {
    const pending = deferredImage()

    vi.mocked(renderMermaid).mockResolvedValueOnce(firstImage).mockReturnValueOnce(pending.promise)

    const diagram = mountDiagram()

    await vi.waitFor(() => {
      expect(diagram.image()?.getAttribute('src')).toBe(firstImage.src)
    })

    diagram.currentSource.value = replacementSource

    await vi.waitFor(() => {
      expect(renderMermaid).toHaveBeenCalledTimes(2)
    })

    expect(renderMermaid).toHaveBeenLastCalledWith(replacementSource, expect.any(Object))

    expect(diagram.image()).toBeNull()
    expect(diagram.status()).toBe('Loading diagram…')
    expect(diagram.fallback()).toBe(replacementSource)

    pending.resolve(secondImage)

    await vi.waitFor(() => {
      expect(diagram.image()?.getAttribute('src')).toBe(secondImage.src)
    })

    expect(diagram.image()?.getAttribute('alt')).toBe(secondImage.alt)
  })

  it('ignores a successful rendering superseded by newer source', async () => {
    const earlier = deferredImage()
    const current = deferredImage()

    vi.mocked(renderMermaid)
      .mockReturnValueOnce(earlier.promise)
      .mockReturnValueOnce(current.promise)

    const diagram = mountDiagram()

    await vi.waitFor(() => {
      expect(renderMermaid).toHaveBeenCalledTimes(1)
    })

    diagram.currentSource.value = replacementSource

    await vi.waitFor(() => {
      expect(renderMermaid).toHaveBeenCalledTimes(2)
    })

    current.resolve(secondImage)

    await vi.waitFor(() => {
      expect(diagram.image()?.getAttribute('src')).toBe(secondImage.src)
    })

    earlier.resolve(firstImage)

    await earlier.promise
    await nextTick()

    expect(diagram.image()?.getAttribute('src')).toBe(secondImage.src)
    expect(diagram.image()?.getAttribute('alt')).toBe(secondImage.alt)
    expect(diagram.busy()).toBe('false')
  })

  it('ignores a rendering failure superseded by newer source', async () => {
    const earlier = deferredImage()
    const current = deferredImage()

    vi.mocked(renderMermaid)
      .mockReturnValueOnce(earlier.promise)
      .mockReturnValueOnce(current.promise)

    const diagram = mountDiagram()

    await vi.waitFor(() => {
      expect(renderMermaid).toHaveBeenCalledTimes(1)
    })

    diagram.currentSource.value = replacementSource

    await vi.waitFor(() => {
      expect(renderMermaid).toHaveBeenCalledTimes(2)
    })

    current.resolve(secondImage)

    await vi.waitFor(() => {
      expect(diagram.image()?.getAttribute('src')).toBe(secondImage.src)
    })

    earlier.reject(new Error('Superseded rendering failed'))

    await earlier.promise.catch(() => undefined)
    await nextTick()

    expect(diagram.image()?.getAttribute('src')).toBe(secondImage.src)
    expect(diagram.status()).toBeUndefined()
    expect(diagram.busy()).toBe('false')
    expect(diagram.fallback()).toBeUndefined()
  })

  it('exposes the original source when current rendering fails', async () => {
    vi.mocked(renderMermaid).mockRejectedValueOnce(new Error('Internal rendering failure'))

    const diagram = mountDiagram()

    await vi.waitFor(() => {
      expect(diagram.status()).toBe('Diagram unavailable.')
    })

    expect(diagram.image()).toBeNull()
    expect(diagram.busy()).toBe('false')
    expect(diagram.fallback()).toBe(source)
    expect(diagram.container.textContent).not.toContain('Internal rendering failure')
  })

  it('recovers from a rendering failure after the source changes', async () => {
    vi.mocked(renderMermaid)
      .mockRejectedValueOnce(new Error('Invalid diagram'))
      .mockResolvedValueOnce(secondImage)

    const diagram = mountDiagram()

    await vi.waitFor(() => {
      expect(diagram.status()).toBe('Diagram unavailable.')
    })

    diagram.currentSource.value = replacementSource

    await vi.waitFor(() => {
      expect(diagram.image()?.getAttribute('src')).toBe(secondImage.src)
    })

    expect(renderMermaid).toHaveBeenCalledTimes(2)
    expect(diagram.status()).toBeUndefined()
    expect(diagram.fallback()).toBeUndefined()
    expect(diagram.busy()).toBe('false')
    expect(diagram.container.querySelector('details pre code')?.textContent).toBe(replacementSource)
  })

  it('renders again when the explicit theme changes', async () => {
    document.documentElement.dataset.theme = 'light'

    const pending = deferredImage()

    vi.mocked(renderMermaid).mockResolvedValueOnce(firstImage).mockReturnValueOnce(pending.promise)

    const diagram = mountDiagram()

    await vi.waitFor(() => {
      expect(diagram.image()?.getAttribute('src')).toBe(firstImage.src)
    })

    expect(renderMermaid).toHaveBeenNthCalledWith(
      1,
      source,
      expect.objectContaining({ dark: false }),
    )

    document.documentElement.dataset.theme = 'dark'

    await vi.waitFor(() => {
      expect(renderMermaid).toHaveBeenCalledTimes(2)
    })

    expect(renderMermaid).toHaveBeenNthCalledWith(
      2,
      source,
      expect.objectContaining({ dark: true }),
    )

    expect(diagram.image()).toBeNull()
    expect(diagram.status()).toBe('Loading diagram…')
    expect(diagram.fallback()).toBe(source)

    pending.resolve(secondImage)

    await vi.waitFor(() => {
      expect(diagram.image()?.getAttribute('src')).toBe(secondImage.src)
    })
  })

  it('does not render again after unmounting during pending rendering', async () => {
    document.documentElement.dataset.theme = 'light'

    const pending = deferredImage()

    vi.mocked(renderMermaid).mockReturnValueOnce(pending.promise)

    const diagram = mountDiagram()

    await vi.waitFor(() => {
      expect(renderMermaid).toHaveBeenCalledTimes(1)
    })

    diagram.unmount()

    pending.resolve(firstImage)

    await pending.promise
    await nextTick()

    document.documentElement.dataset.theme = 'dark'
    diagram.currentSource.value = replacementSource

    await nextTick()

    expect(renderMermaid).toHaveBeenCalledTimes(1)
    expect(diagram.container.childElementCount).toBe(0)
    expect(diagram.container.isConnected).toBe(false)
  })
})
