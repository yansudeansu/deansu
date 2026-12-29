import { describe, expect, it } from 'vitest'

import { resolvePlaygroundStylesheets } from '../src/playground/stylesheets.js'
import {
  addPlaygroundFile,
  addPlaygroundFolder,
  createPlaygroundWorkspace,
  removePlaygroundItem,
  updatePlaygroundFile,
} from '../src/playground/workspace.js'

function uri(name: string): string {
  return `playground:///${name}`
}

function createWorkspace() {
  let workspace = createPlaygroundWorkspace()

  workspace = addPlaygroundFile(workspace, null, 'index.css')
  workspace = addPlaygroundFile(workspace, null, 'tokens.css')

  return addPlaygroundFile(workspace, null, 'buttons.css')
}

describe('Playground stylesheet resolution', () => {
  it('does not invent an entry stylesheet for an empty workspace', () => {
    const result = resolvePlaygroundStylesheets(createPlaygroundWorkspace(), uri('index.css'))

    expect(result.documents).toEqual([])
    expect(result.entry).toBeUndefined()
    expect(result.orderedUris).toEqual([])
  })

  it('keeps unimported files available for exploration', () => {
    const result = resolvePlaygroundStylesheets(createWorkspace(), uri('index.css'))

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
      1,
      "@import './buttons.css';\n@import './tokens.css';",
    )

    const result = resolvePlaygroundStylesheets(workspace, uri('index.css'))

    expect(result.orderedUris).toEqual([uri('buttons.css'), uri('tokens.css'), uri('index.css')])
    expect(result.diagnostics).toEqual([])
  })

  it('resolves nested imports', () => {
    let workspace = updatePlaygroundFile(createWorkspace(), 1, "@import './buttons.css';")

    workspace = updatePlaygroundFile(workspace, 3, "@import './tokens.css';")

    expect(resolvePlaygroundStylesheets(workspace, uri('index.css')).orderedUris).toEqual([
      uri('tokens.css'),
      uri('buttons.css'),
      uri('index.css'),
    ])
  })

  it('resolves imports relative to their containing files', () => {
    let workspace = createPlaygroundWorkspace()

    workspace = addPlaygroundFolder(workspace, null, 'styles')
    workspace = addPlaygroundFolder(workspace, 1, 'components')
    workspace = addPlaygroundFile(workspace, 1, 'tokens.css')
    workspace = addPlaygroundFile(workspace, 2, 'card.css', "@import '../tokens.css';")
    workspace = addPlaygroundFile(
      workspace,
      null,
      'main.css',
      "@import './styles/components/card.css';",
    )

    const result = resolvePlaygroundStylesheets(workspace, uri('main.css'))

    expect(result.orderedUris).toEqual([
      uri('styles/tokens.css'),
      uri('styles/components/card.css'),
      uri('main.css'),
    ])
    expect(result.diagnostics).toEqual([])
  })

  it('supports independent stylesheet entry points', () => {
    const workspace = createWorkspace()

    expect(resolvePlaygroundStylesheets(workspace, uri('tokens.css')).orderedUris).toEqual([
      uri('tokens.css'),
    ])
    expect(resolvePlaygroundStylesheets(workspace, uri('buttons.css')).orderedUris).toEqual([
      uri('buttons.css'),
    ])
  })

  it('reports imports of deleted stylesheets', () => {
    const workspace = updatePlaygroundFile(createWorkspace(), 1, "@import './buttons.css';")
    const updated = removePlaygroundItem(workspace, 3)
    const result = resolvePlaygroundStylesheets(updated, uri('index.css'))

    expect(result.orderedUris).toEqual([uri('index.css')])
    expect(result.diagnostics[0]).toMatchObject({
      code: 'stylesheet-import-missing',
      location: { uri: uri('index.css') },
    })
  })

  it('reports circular imports', () => {
    let workspace = updatePlaygroundFile(createWorkspace(), 1, "@import './buttons.css';")

    workspace = updatePlaygroundFile(workspace, 3, "@import './index.css';")

    const result = resolvePlaygroundStylesheets(workspace, uri('index.css'))

    expect(result.diagnostics[0]?.code).toBe('stylesheet-import-cycle')
  })

  it.each([
    'https://example.com/styles.css',
    '//example.com/styles.css',
    'file:///styles.css',
    'data:text/css,body{}',
    '/tokens.css',
  ])('rejects unsupported import targets %s', (specifier) => {
    const workspace = updatePlaygroundFile(createWorkspace(), 1, `@import "${specifier}";`)
    const result = resolvePlaygroundStylesheets(workspace, uri('index.css'))

    expect(result.orderedUris).toEqual([uri('index.css')])
    expect(result.diagnostics[0]?.code).toBe('stylesheet-import-unsupported')
  })

  it('keeps parent traversal at the virtual workspace root', () => {
    const workspace = updatePlaygroundFile(createWorkspace(), 1, "@import '../tokens.css';")

    const result = resolvePlaygroundStylesheets(workspace, uri('index.css'))

    expect(result.orderedUris).toEqual([uri('tokens.css'), uri('index.css')])
    expect(result.diagnostics).toEqual([])
  })

  it('reports missing nested resources', () => {
    const workspace = updatePlaygroundFile(createWorkspace(), 1, "@import './nested/styles.css';")

    const result = resolvePlaygroundStylesheets(workspace, uri('index.css'))

    expect(result.diagnostics[0]?.code).toBe('stylesheet-import-missing')
  })

  it.each(['tokens.css', './tokens.css'])('resolves relative stylesheet path %s', (specifier) => {
    const workspace = updatePlaygroundFile(createWorkspace(), 1, `@import "${specifier}";`)

    expect(resolvePlaygroundStylesheets(workspace, uri('index.css')).orderedUris).toEqual([
      uri('tokens.css'),
      uri('index.css'),
    ])
  })
})
