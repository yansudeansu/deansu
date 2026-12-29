import { describe, expect, it, onTestFinished, vi } from 'vitest'
import { createApp, h } from 'vue'
import AnalysisPreview from '../src/components/AnalysisPreview.vue'
import { createPlaygroundAnalyzer } from '../src/playground/analysis.js'
import { loadPlaygroundExample } from '../src/playground/examples.js'
import { createPlaygroundWorkspace } from '../src/playground/workspace.js'

vi.mock('../src/playground/analysis.js', async (importOriginal) => {
  const actual = await importOriginal<typeof import('../src/playground/analysis.js')>()

  return {
    ...actual,
    createPlaygroundAnalyzer: vi.fn(actual.createPlaygroundAnalyzer),
  }
})

vi.mock('../src/playground/examples.js', async (importOriginal) => {
  const actual = await importOriginal<typeof import('../src/playground/examples.js')>()

  return {
    ...actual,
    loadPlaygroundExample: vi.fn(actual.loadPlaygroundExample),
  }
})

async function restoreRealDependencies() {
  const analysis = await vi.importActual<typeof import('../src/playground/analysis.js')>(
    '../src/playground/analysis.js',
  )

  const examples = await vi.importActual<typeof import('../src/playground/examples.js')>(
    '../src/playground/examples.js',
  )

  vi.mocked(createPlaygroundAnalyzer).mockImplementation(analysis.createPlaygroundAnalyzer)

  vi.mocked(loadPlaygroundExample).mockImplementation(examples.loadPlaygroundExample)
}

function mountPreview() {
  const container = document.createElement('div')
  document.body.append(container)

  const app = createApp({
    render: () => h(AnalysisPreview),
  })

  app.mount(container)

  onTestFinished(() => {
    app.unmount()
    container.remove()
  })

  return {
    container,
    inspector: () => container.querySelector('.ui-cascade-inspector'),
  }
}

describe('AnalysisPreview lifecycle', () => {
  it('displays a loading state while the example is being acquired', async () => {
    await restoreRealDependencies()

    const workspace = await loadPlaygroundExample('html')

    let resolveExample!: (value: typeof workspace) => void

    vi.mocked(loadPlaygroundExample).mockImplementationOnce(
      () =>
        new Promise((resolve) => {
          resolveExample = resolve
        }),
    )

    const { container, inspector } = mountPreview()

    await vi.waitFor(() => {
      expect(loadPlaygroundExample).toHaveBeenCalledWith('html')
      expect(resolveExample).toBeTypeOf('function')
    })

    expect(container.textContent).toContain('Cascade example')
    expect(container.textContent).toContain('Card - Static analysis')
    expect(container.textContent).toContain('Analyzing example…')
    expect(inspector()).toBeNull()

    resolveExample(workspace)

    await vi.waitFor(() => {
      expect(inspector()).not.toBeNull()
      expect(container.textContent).toContain('article.card')
      expect(container.textContent).not.toContain('Analyzing example…')
    })
  })

  it('renders the actual HTML example cascade after analysis', async () => {
    await restoreRealDependencies()

    const { container, inspector } = mountPreview()

    await vi.waitFor(() => {
      expect(inspector()).not.toBeNull()
      expect(container.textContent).toContain('article.card')
      expect(container.textContent).toContain('src/index.html:10:1')
      expect(container.querySelectorAll('.ui-cascade-declaration').length).toBeGreaterThan(0)
    })

    expect(container.textContent).not.toContain('Cascade example unavailable.')
  })

  it('reports an unavailable preview when the expected target is absent', async () => {
    await restoreRealDependencies()

    vi.mocked(loadPlaygroundExample).mockResolvedValueOnce(createPlaygroundWorkspace())

    const { container, inspector } = mountPreview()

    await vi.waitFor(() => {
      expect(container.textContent).toContain('Cascade example unavailable.')
    })

    expect(inspector()).toBeNull()
    expect(container.textContent).not.toContain('Analyzing example…')
  })

  it('reports an unavailable preview when loading the example fails', async () => {
    await restoreRealDependencies()

    vi.mocked(loadPlaygroundExample).mockRejectedValueOnce(new Error('Example acquisition failed'))

    const { container, inspector } = mountPreview()

    await vi.waitFor(() => {
      expect(container.textContent).toContain('Cascade example unavailable.')
    })

    expect(inspector()).toBeNull()
    expect(container.textContent).not.toContain('Analyzing example…')
    expect(container.textContent).not.toContain('Example acquisition failed')
  })

  it('reports an unavailable preview when analyzer creation fails', async () => {
    await restoreRealDependencies()

    vi.mocked(createPlaygroundAnalyzer).mockImplementationOnce(() => {
      throw new Error('Analyzer initialization failed')
    })

    const { container, inspector } = mountPreview()

    await vi.waitFor(() => {
      expect(container.textContent).toContain('Cascade example unavailable.')
    })

    expect(inspector()).toBeNull()
    expect(container.textContent).not.toContain('Analyzing example…')
  })
})

describe('AnalysisPreview superseded analysis', () => {
  it('reports an unavailable preview when analysis is superseded', async () => {
    await restoreRealDependencies()

    const analyze = vi.fn(async () => ({ kind: 'superseded' as const }))

    vi.mocked(createPlaygroundAnalyzer).mockReturnValueOnce({
      analyze,
    })

    const { container, inspector } = mountPreview()

    await vi.waitFor(() => {
      expect(container.textContent).toContain('Cascade example unavailable.')
    })

    expect(analyze).toHaveBeenCalledTimes(1)
    expect(inspector()).toBeNull()

    expect(container.textContent).not.toContain('Analyzing example…')
  })
})
