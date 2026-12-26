import { describe, expect, it } from 'vitest'
import {
  createPlaygroundAnalysis,
  type PlaygroundAnalysisUpdate,
} from '../src/playground/analysis.js'
import { inspectCascade } from '../src/playground/cascade.js'
import { buildPlaygroundTargets } from '../src/playground/targets.js'
import {
  addPlaygroundStylesheet,
  createPlaygroundWorkspace,
  movePlaygroundStylesheet,
  removePlaygroundStylesheet,
  renamePlaygroundStylesheet,
  updatePlaygroundFile,
} from '../src/playground/workspace.js'

function completed(update: PlaygroundAnalysisUpdate) {
  if (update.kind !== 'completed') {
    throw new Error('Expected completed playground analysis')
  }

  return update.result
}

describe('Playground analysis', () => {
  it('analyzes HTML and CSS together using the shared engine', async () => {
    const analysis = createPlaygroundAnalysis()

    const result = completed(
      await analysis.analyze({
        html: '<div class="card">Example</div>',
        css: ':root { --accent: blue; } .card { color: var(--accent); }',
      }),
    )

    expect(result.mode).toBe('static')
    expect(result.documents).toHaveLength(2)
    expect(result.documents.every(({ result }) => result.status === 'complete')).toBe(true)
    expect(result.diagnostics).toEqual([])
    expect(result.findings.classes.definitions).toHaveLength(1)
    expect(result.findings.classes.references).toHaveLength(1)
    expect(result.findings.classes.relationships).toHaveLength(1)
    expect(result.findings.customProperties.definitions).toHaveLength(1)
    expect(result.findings.customProperties.references).toHaveLength(1)
  })

  it('reuses unchanged document analysis when CSS is edited', async () => {
    const analysis = createPlaygroundAnalysis()
    const html = '<div class="card">Example</div>'

    const first = completed(
      await analysis.analyze({
        html,
        css: '.card { color: blue; }',
      }),
    )

    const second = completed(
      await analysis.analyze({
        html,
        css: '',
      }),
    )

    const firstHtml = first.documents.find(({ document }) => document.languageId === 'html')
    const secondHtml = second.documents.find(({ document }) => document.languageId === 'html')

    expect(firstHtml).toBeDefined()
    expect(secondHtml).toBe(firstHtml)

    expect(first.findings.classes.definitions).toHaveLength(1)
    expect(second.findings.classes.definitions).toEqual([])
    expect(second.findings.classes.references).toHaveLength(1)
    expect(second.findings.classes.relationships).toEqual([])
  })

  it('replaces HTML findings when markup is edited', async () => {
    const analysis = createPlaygroundAnalysis()
    const css = '.card { color: blue; }'

    await analysis.analyze({
      html: '<div class="card">Example</div>',
      css,
    })

    const result = completed(
      await analysis.analyze({
        html: '<div>Example</div>',
        css,
      }),
    )

    expect(result.findings.classes.definitions).toHaveLength(1)
    expect(result.findings.classes.references).toEqual([])
    expect(result.findings.classes.relationships).toEqual([])
  })

  it('reports parser diagnostics with their originating document URI', async () => {
    const analysis = createPlaygroundAnalysis()

    const result = completed(
      await analysis.analyze({
        html: '<div class="card" class="other"></div>',
        css: '',
      }),
    )

    expect(result.diagnostics).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          code: 'html-duplicate-attribute',
          uri: 'playground:///index.html',
          severity: 'error',
        }),
      ]),
    )
  })

  it('does not publish results superseded by a newer analysis', async () => {
    const analysis = createPlaygroundAnalysis()

    const previous = analysis.analyze({
      html: '<div class="card">Example</div>',
      css: '.card { color: blue; }',
    })

    const current = analysis.analyze({
      html: '',
      css: '',
    })

    expect(await previous).toEqual({ kind: 'superseded' })

    const result = completed(await current)

    expect(result.findings.classes.definitions).toEqual([])
    expect(result.findings.classes.references).toEqual([])
  })

  it('keeps individual analysis sessions isolated', async () => {
    const first = createPlaygroundAnalysis()
    const second = createPlaygroundAnalysis()

    await first.analyze({
      html: '<div class="card">Example</div>',
      css: '.card { color: blue; }',
    })

    const result = completed(
      await second.analyze({
        html: '',
        css: '',
      }),
    )

    expect(result.findings.classes.definitions).toEqual([])
    expect(result.findings.classes.references).toEqual([])
  })
})

describe('Multi-file playground analysis', () => {
  function createWorkspace() {
    let workspace = createPlaygroundWorkspace()

    workspace = updatePlaygroundFile(workspace, 1, '<button class="button">Save</button>')

    workspace = updatePlaygroundFile(
      workspace,
      2,
      "@import './buttons.css';\n:root { --accent: blue; }",
    )

    workspace = addPlaygroundStylesheet(workspace, 'buttons.css')

    return updatePlaygroundFile(workspace, 3, '.button { color: var(--accent); }')
  }

  it('analyzes every workspace document', async () => {
    const analysis = createPlaygroundAnalysis()
    const result = completed(await analysis.analyze(createWorkspace()))

    expect(result.documents.map(({ document }) => document.uri)).toEqual([
      'playground:///index.html',
      'playground:///index.css',
      'playground:///buttons.css',
    ])

    expect(result.diagnostics).toEqual([])
    expect(result.findings.styleRules).toHaveLength(2)
    expect(result.findings.classes.definitions).toHaveLength(1)
    expect(result.findings.classes.references).toHaveLength(1)
    expect(result.findings.classes.relationships).toHaveLength(1)
  })

  it('preserves source locations across stylesheets', async () => {
    const analysis = createPlaygroundAnalysis()
    const result = completed(await analysis.analyze(createWorkspace()))

    const { definitions, references } = result.findings.customProperties

    expect(definitions).toHaveLength(1)
    expect(references).toHaveLength(1)

    expect(definitions[0]?.location.uri).toBe('playground:///index.css')
    expect(references[0]?.location.uri).toBe('playground:///buttons.css')
  })

  it('reuses unchanged documents when editing one stylesheet', async () => {
    const analysis = createPlaygroundAnalysis()
    const workspace = createWorkspace()

    const initial = completed(await analysis.analyze(workspace))

    const updated = updatePlaygroundFile(workspace, 3, '.button { color: green; }')

    const result = completed(await analysis.analyze(updated))

    expect(result.documents[0]).toBe(initial.documents[0])
    expect(result.documents[1]).toBe(initial.documents[1])
    expect(result.documents[2]).not.toBe(initial.documents[2])

    expect(result.findings.customProperties.references).toEqual([])
  })

  it('removes findings belonging to deleted stylesheets', async () => {
    const analysis = createPlaygroundAnalysis()
    const workspace = createWorkspace()

    await analysis.analyze(workspace)

    const updated = removePlaygroundStylesheet(workspace, 3)
    const result = completed(await analysis.analyze(updated))

    expect(result.documents).toHaveLength(2)
    expect(result.findings.styleRules).toHaveLength(1)
    expect(result.diagnostics[0]).toMatchObject({
      code: 'stylesheet-import-missing',
      uri: 'playground:///index.css',
    })
    expect(result.findings.classes.definitions).toEqual([])
    expect(result.findings.classes.references).toHaveLength(1)
    expect(result.findings.classes.relationships).toEqual([])
    expect(result.findings.customProperties.references).toEqual([])
  })

  it('replaces findings when a stylesheet is renamed', async () => {
    const analysis = createPlaygroundAnalysis()
    const workspace = createWorkspace()

    await analysis.analyze(workspace)

    const renamed = renamePlaygroundStylesheet(workspace, 3, 'controls.css')
    const unresolved = completed(await analysis.analyze(renamed))
    expect(unresolved.diagnostics[0]?.code).toBe('stylesheet-import-missing')

    const updated = updatePlaygroundFile(
      renamed,
      2,
      "@import './controls.css';\n:root { --accent: blue; }",
    )

    const result = completed(await analysis.analyze(updated))
    expect(result.diagnostics).toEqual([])

    expect(result.documents.map(({ document }) => document.uri)).toEqual([
      'playground:///index.html',
      'playground:///index.css',
      'playground:///controls.css',
    ])

    expect(result.findings.classes.definitions).toHaveLength(1)
    expect(result.findings.classes.relationships).toHaveLength(1)

    expect(result.findings.customProperties.references[0]?.location.uri).toBe(
      'playground:///controls.css',
    )
  })

  it('detects potential conflicts across stylesheets', async () => {
    const analysis = createPlaygroundAnalysis()

    const workspace = updatePlaygroundFile(
      createWorkspace(),
      2,
      "@import './buttons.css';\n.button { color: red; }",
    )

    const result = completed(await analysis.analyze(workspace))
    const conflicts = result.findings.potentialStyleConflicts

    expect(conflicts).toHaveLength(1)

    expect(conflicts[0]?.first.declaration.location.uri).toBe('playground:///buttons.css')

    expect(conflicts[0]?.second.declaration.location.uri).toBe('playground:///index.css')
  })

  it('uses import order when declaration priorities are equal', async () => {
    const analysis = createPlaygroundAnalysis()

    let workspace = addPlaygroundStylesheet(createWorkspace(), 'overrides.css')

    workspace = updatePlaygroundFile(workspace, 3, '.button { color: blue; }')
    workspace = updatePlaygroundFile(workspace, 4, '.button { color: red; }')

    workspace = updatePlaygroundFile(
      workspace,
      2,
      "@import './buttons.css';\n@import './overrides.css';",
    )

    const initial = completed(await analysis.analyze(workspace))

    const target = buildPlaygroundTargets(initial.documents).targets.find(
      (item) => item.element.tagName === 'button',
    )

    if (!target) {
      throw new Error('Expected a button target')
    }

    const leadingUri = (result: typeof initial) => {
      return inspectCascade(result.findings.styleRules, target, 'color').rows.find(
        (row) => row.kind === 'leading',
      )?.candidate.declaration.location.uri
    }

    expect(leadingUri(initial)).toBe('playground:///overrides.css')

    const moved = movePlaygroundStylesheet(workspace, 4, 'left')
    const afterMove = completed(await analysis.analyze(moved))

    expect(afterMove.documents[2]).toBe(initial.documents[3])
    expect(afterMove.documents[3]).toBe(initial.documents[2])
    expect(leadingUri(afterMove)).toBe('playground:///overrides.css')

    const reordered = updatePlaygroundFile(
      moved,
      2,
      "@import './overrides.css';\n@import './buttons.css';",
    )

    const updated = completed(await analysis.analyze(reordered))

    expect(leadingUri(updated)).toBe('playground:///buttons.css')
  })

  it('indexes unimported files without including their declarations in the cascade', async () => {
    const workspace = updatePlaygroundFile(createWorkspace(), 2, '.button { color: red; }')

    const result = completed(await createPlaygroundAnalysis().analyze(workspace))

    expect(result.documents).toHaveLength(3)

    expect(result.findings.styleRules.map((rule) => rule.location.uri)).toEqual([
      'playground:///index.css',
    ])

    expect(
      result.findings.classes.definitions.some(
        (definition) => definition.location.uri === 'playground:///buttons.css',
      ),
    ).toBe(true)

    expect(result.findings.potentialStyleConflicts).toEqual([])
  })

  it('discards pending analysis for removed documents', async () => {
    const analysis = createPlaygroundAnalysis()
    const workspace = createWorkspace()

    const previous = analysis.analyze(workspace)
    const current = analysis.analyze(removePlaygroundStylesheet(workspace, 3))

    expect(await previous).toEqual({ kind: 'superseded' })

    const result = completed(await current)

    expect(result.documents).toHaveLength(2)
    expect(result.findings.classes.definitions).toEqual([])
    expect(result.findings.customProperties.references).toEqual([])

    const repeated = completed(await analysis.analyze(removePlaygroundStylesheet(workspace, 3)))

    expect(repeated.findings.classes.definitions).toEqual([])
    expect(repeated.findings.customProperties.references).toEqual([])
  })

  it('clears previous findings when returning to an empty workspace', async () => {
    const analysis = createPlaygroundAnalysis()

    await analysis.analyze(createWorkspace())

    const result = completed(await analysis.analyze(createPlaygroundWorkspace()))

    expect(result.documents).toHaveLength(2)
    expect(result.findings.styleRules).toEqual([])
    expect(result.findings.classes.definitions).toEqual([])
    expect(result.findings.classes.references).toEqual([])
    expect(result.findings.customProperties.definitions).toEqual([])
    expect(result.findings.customProperties.references).toEqual([])
    expect(result.findings.potentialStyleConflicts).toEqual([])
    expect(result.diagnostics).toEqual([])
  })
})
