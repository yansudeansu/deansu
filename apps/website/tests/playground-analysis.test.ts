import { describe, expect, it } from 'vitest'
import type { ProjectAnalysisUpdate } from '@deansu/core'
import { createPlaygroundAnalyzer } from '../src/playground/analysis.js'
import {
  addPlaygroundFile,
  addPlaygroundFolder,
  createPlaygroundWorkspace,
  removePlaygroundItem,
  renamePlaygroundItem,
  updatePlaygroundFile,
} from '../src/playground/workspace.js'

function completed(update: ProjectAnalysisUpdate) {
  if (update.kind !== 'updated') {
    throw new Error('Expected updated playground analysis')
  }

  return update.result
}

function createWorkspace() {
  let workspace = createPlaygroundWorkspace()
  workspace = addPlaygroundFolder(workspace, null, 'styles')
  workspace = addPlaygroundFile(
    workspace,
    null,
    'index.html',
    '<!doctype html><article class="card">Example</article>',
  )
  workspace = addPlaygroundFile(
    workspace,
    1,
    'global.css',
    "@import './card.css';\n:root { --accent: blue; }",
  )

  return addPlaygroundFile(workspace, 1, 'card.css', '.card { color: var(--accent); }')
}

describe('Playground analysis', () => {
  it('analyzes nested workspace documents using the shared engine', async () => {
    const result = completed(await createPlaygroundAnalyzer().analyze(createWorkspace()))

    expect(result.status).toBe('complete')
    expect(result.sourceDocuments).toHaveLength(3)
    expect(result.diagnostics).toEqual([])
    expect(result.findings.classes.definitions).toHaveLength(1)
    expect(result.findings.classes.references).toHaveLength(1)
    expect(result.findings.customProperties.definitions).toHaveLength(1)
    expect(result.findings.customProperties.references).toHaveLength(1)

    expect(result.findings.customProperties.definitions[0]?.location.uri).toBe(
      'playground:///styles/global.css',
    )
    expect(result.findings.customProperties.references[0]?.location.uri).toBe(
      'playground:///styles/card.css',
    )
  })

  it('reuses unchanged document analysis after editing CSS', async () => {
    const analyzer = createPlaygroundAnalyzer()
    const workspace = createWorkspace()
    const initial = completed(await analyzer.analyze(workspace))
    const updated = completed(
      await analyzer.analyze(updatePlaygroundFile(workspace, 4, '.card { color: green; }')),
    )

    const html = initial.documents.find(({ document }) => document.languageId === 'html')

    expect(html).toBeDefined()
    expect(updated.documents.find(({ document }) => document.languageId === 'html')).toBe(html)
    expect(updated.findings.customProperties.references).toEqual([])
  })

  it('replaces findings when markup changes', async () => {
    const analyzer = createPlaygroundAnalyzer()
    const workspace = createWorkspace()

    await analyzer.analyze(workspace)

    const result = completed(
      await analyzer.analyze(updatePlaygroundFile(workspace, 2, '<article />')),
    )

    expect(result.findings.classes.definitions).toHaveLength(1)
    expect(result.findings.classes.references).toEqual([])
  })

  it('reports parser diagnostics with original source locations', async () => {
    const workspace = updatePlaygroundFile(
      createWorkspace(),
      2,
      '<div class="card" class="other"></div>',
    )
    const result = completed(await createPlaygroundAnalyzer().analyze(workspace))

    expect(result.diagnostics).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          code: 'html-duplicate-attribute',
          location: expect.objectContaining({
            uri: 'playground:///index.html',
          }),
        }),
      ]),
    )
  })

  it('removes findings and reports missing resources after deletion', async () => {
    const analyzer = createPlaygroundAnalyzer()
    const workspace = createWorkspace()

    await analyzer.analyze(workspace)

    const result = completed(await analyzer.analyze(removePlaygroundItem(workspace, 4)))

    expect(result.sourceDocuments).toHaveLength(2)
    expect(result.findings.classes.definitions).toEqual([])
    expect(result.findings.customProperties.references).toEqual([])
    expect(result.diagnostics).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          code: 'core-resource-missing',
        }),
      ]),
    )
  })

  it('resolves renamed resources after authored imports are updated', async () => {
    const analyzer = createPlaygroundAnalyzer()
    const workspace = createWorkspace()

    await analyzer.analyze(workspace)

    const renamed = renamePlaygroundItem(workspace, 4, 'controls.css')
    const unresolved = completed(await analyzer.analyze(renamed))

    expect(unresolved.diagnostics).toEqual(
      expect.arrayContaining([expect.objectContaining({ code: 'core-resource-missing' })]),
    )

    const updated = updatePlaygroundFile(
      renamed,
      3,
      "@import './controls.css';\n:root { --accent: blue; }",
    )
    const result = completed(await analyzer.analyze(updated))

    expect(result.diagnostics).toEqual([])
    expect(result.findings.customProperties.references[0]?.location.uri).toBe(
      'playground:///styles/controls.css',
    )
  })

  it('indexes stylesheets without requiring an HTML entry point', async () => {
    const workspace = addPlaygroundFile(
      createPlaygroundWorkspace(),
      null,
      'standalone.css',
      '.card { color: blue; }',
    )
    const result = completed(await createPlaygroundAnalyzer().analyze(workspace))

    expect(result.findings.classes.definitions).toHaveLength(1)
    expect(result.findings.classes.references).toEqual([])
  })

  it('discards superseded analysis across adapter configurations', async () => {
    const analyzer = createPlaygroundAnalyzer()
    const previous = analyzer.analyze(createWorkspace())
    const current = analyzer.analyze(createPlaygroundWorkspace())

    expect(await previous).toEqual({ kind: 'superseded' })
    expect(completed(await current).sourceDocuments).toEqual([])
  })

  it('publishes only the latest workspace during overlapping incremental analysis', async () => {
    const analyzer = createPlaygroundAnalyzer()
    const workspace = createWorkspace()

    const initial = completed(await analyzer.analyze(workspace))

    const previous = analyzer.analyze(updatePlaygroundFile(workspace, 4, '.card { color: red; }'))
    const current = analyzer.analyze(updatePlaygroundFile(workspace, 4, '.card { color: green; }'))

    expect(await previous).toEqual({ kind: 'superseded' })

    const result = completed(await current)

    expect(
      result.sourceDocuments.find(({ uri }) => uri === 'playground:///styles/card.css')?.content,
    ).toBe('.card { color: green; }')

    expect(
      initial.sourceDocuments.find(({ uri }) => uri === 'playground:///styles/card.css')?.content,
    ).toBe('.card { color: var(--accent); }')

    expect(result.findings.customProperties.references).toEqual([])
  })

  it('keeps analysis sessions independent', async () => {
    const first = createPlaygroundAnalyzer()
    const second = createPlaygroundAnalyzer()

    await first.analyze(createWorkspace())

    const result = completed(await second.analyze(createPlaygroundWorkspace()))

    expect(result.sourceDocuments).toEqual([])
    expect(result.findings.classes.definitions).toEqual([])
  })

  it('clears findings when resetting the workspace', async () => {
    const analyzer = createPlaygroundAnalyzer()

    await analyzer.analyze(createWorkspace())

    const result = completed(await analyzer.analyze(createPlaygroundWorkspace()))

    expect(result.sourceDocuments).toEqual([])
    expect(result.findings.styleRules).toEqual([])
    expect(result.findings.classes.definitions).toEqual([])
    expect(result.findings.classes.references).toEqual([])
    expect(result.findings.customProperties.definitions).toEqual([])
    expect(result.findings.customProperties.references).toEqual([])
    expect(result.diagnostics).toEqual([])
  })
})
