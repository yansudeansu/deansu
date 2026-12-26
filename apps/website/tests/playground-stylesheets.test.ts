import { describe, expect, it } from 'vitest'

import { playgroundExamples } from '../src/playground/examples.js'
import { resolvePlaygroundStylesheets } from '../src/playground/stylesheets.js'
import {
  addPlaygroundStylesheet,
  createPlaygroundWorkspace,
  movePlaygroundStylesheet,
  removePlaygroundStylesheet,
  updatePlaygroundFile,
} from '../src/playground/workspace.js'

function uri(name: string): string {
  return `playground:///${name}`
}

function createWorkspace() {
  let workspace = createPlaygroundWorkspace()

  workspace = addPlaygroundStylesheet(workspace, 'tokens.css')
  workspace = addPlaygroundStylesheet(workspace, 'buttons.css')

  return workspace
}

describe('Playground stylesheet resolution', () => {
  it('resolves an empty workspace', () => {
    const result = resolvePlaygroundStylesheets(createPlaygroundWorkspace())

    expect(result.orderedUris).toEqual([uri('index.css')])
    expect(result.diagnostics).toEqual([])
  })

  it('keeps unimported files available for exploration', () => {
    const result = resolvePlaygroundStylesheets(createWorkspace())

    expect(result.documents.map((document) => document.uri)).toEqual([
      uri('index.css'),
      uri('tokens.css'),
      uri('buttons.css'),
    ])

    expect(result.orderedUris).toEqual([uri('index.css')])
  })

  it('follows explicitly authored imports', () => {
    const workspace = updatePlaygroundFile(
      createWorkspace(),
      2,
      "@import './buttons.css';\n@import './tokens.css';",
    )

    const result = resolvePlaygroundStylesheets(workspace)

    expect(result.orderedUris).toEqual([uri('buttons.css'), uri('tokens.css'), uri('index.css')])

    expect(result.diagnostics).toEqual([])
  })

  it('keeps import order independent of tab order', () => {
    const workspace = updatePlaygroundFile(
      createWorkspace(),
      2,
      "@import './tokens.css';\n@import './buttons.css';",
    )

    const reordered = movePlaygroundStylesheet(workspace, 4, 'left')

    expect(resolvePlaygroundStylesheets(reordered).orderedUris).toEqual(
      resolvePlaygroundStylesheets(workspace).orderedUris,
    )
  })

  it('resolves nested imports', () => {
    let workspace = updatePlaygroundFile(createWorkspace(), 2, "@import './buttons.css';")

    workspace = updatePlaygroundFile(workspace, 4, "@import './tokens.css';")

    expect(resolvePlaygroundStylesheets(workspace).orderedUris).toEqual([
      uri('tokens.css'),
      uri('buttons.css'),
      uri('index.css'),
    ])
  })

  it('reports imports of deleted stylesheets', () => {
    const workspace = updatePlaygroundFile(createWorkspace(), 2, "@import './buttons.css';")

    const updated = removePlaygroundStylesheet(workspace, 4)
    const result = resolvePlaygroundStylesheets(updated)

    expect(result.orderedUris).toEqual([uri('index.css')])

    expect(result.diagnostics[0]).toMatchObject({
      code: 'stylesheet-import-missing',
      location: { uri: uri('index.css') },
    })
  })

  it('reports circular imports', () => {
    let workspace = updatePlaygroundFile(createWorkspace(), 2, "@import './buttons.css';")

    workspace = updatePlaygroundFile(workspace, 4, "@import './index.css';")

    const result = resolvePlaygroundStylesheets(workspace)

    expect(result.diagnostics[0]?.code).toBe('stylesheet-import-cycle')
  })

  it.each([
    'https://example.com/styles.css',
    '//example.com/styles.css',
    'file:///styles.css',
    'data:text/css,body{}',
    'nested/styles.css',
    '../styles.css',
  ])('rejects unsupported import targets %s', (specifier) => {
    const workspace = updatePlaygroundFile(createWorkspace(), 2, `@import "${specifier}";`)

    const result = resolvePlaygroundStylesheets(workspace)

    expect(result.orderedUris).toEqual([uri('index.css')])

    expect(result.diagnostics[0]?.code).toBe('stylesheet-import-unsupported')
  })

  it.each(['tokens.css', './tokens.css', '/tokens.css'])(
    'resolves virtual stylesheet path %s',
    (specifier) => {
      const workspace = updatePlaygroundFile(createWorkspace(), 2, `@import "${specifier}";`)

      expect(resolvePlaygroundStylesheets(workspace).orderedUris).toEqual([
        uri('tokens.css'),
        uri('index.css'),
      ])
    },
  )

  it.each(playgroundExamples)('resolves the $title example', (example) => {
    const result = resolvePlaygroundStylesheets(example.workspace)

    const expected = example.workspace.files
      .filter((file) => file.languageId === 'css' && file.uri !== uri('index.css'))
      .map((file) => file.uri)

    expect(result.orderedUris).toEqual([...expected, uri('index.css')])

    expect(result.diagnostics).toEqual([])
  })
})
