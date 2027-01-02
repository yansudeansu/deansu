import { describe, expect, it } from 'vitest'
import {
  addPlaygroundFile,
  addPlaygroundFolder,
  createPlaygroundWorkspace,
  getPlaygroundApplicationEntryUri,
  getPlaygroundFiles,
  getPlaygroundItemPath,
  removePlaygroundItem,
  renamePlaygroundItem,
  setPlaygroundApplicationEntry,
  updatePlaygroundFile,
} from '../src/playground/workspace.js'

describe('Playground workspace', () => {
  it('starts empty with independent workspace state', () => {
    const first = createPlaygroundWorkspace()
    const second = createPlaygroundWorkspace()

    expect(first).toEqual({ items: [], nextId: 1 })
    expect(first).not.toBe(second)
    expect(first.items).not.toBe(second.items)
  })

  it('creates nested folders and files with stable identities', () => {
    let workspace = createPlaygroundWorkspace()
    workspace = addPlaygroundFolder(workspace, null, 'src')
    workspace = addPlaygroundFolder(workspace, 1, 'components')
    workspace = addPlaygroundFile(workspace, 2, 'Card.vue', '<template />')

    expect(getPlaygroundItemPath(workspace, 3)).toBe('src/components/Card.vue')
    expect(getPlaygroundFiles(workspace)).toEqual([
      {
        id: 3,
        parentId: 2,
        name: 'Card.vue',
        kind: 'file',
        uri: 'playground:///src/components/Card.vue',
        languageId: 'vue',
        content: '<template />',
      },
    ])
    expect(workspace.nextId).toBe(4)
  })

  it.each([
    ['index.html', 'html'],
    ['global.css', 'css'],
    ['Card.vue', 'vue'],
    ['Card.jsx', 'javascriptreact'],
    ['Card.tsx', 'typescriptreact'],
    ['card.component.ts', 'typescript'],
    ['Card.svelte', 'svelte'],
    ['styles.scss', 'scss'],
    ['styles.sass', 'sass'],
    ['styles.less', 'less'],
    ['script.js', 'javascript'],
    ['script.JS', 'javascript'],
    ['script.ts', 'typescript'],
    ['script.TS', 'typescript'],
    ['script.jsx', 'javascriptreact'],
    ['script.JSX', 'javascriptreact'],
    ['script.tsx', 'typescriptreact'],
    ['script.TSX', 'typescriptreact'],
    ['script.js.map', 'plaintext'],
    ['README.md', 'plaintext'],
    ['theme.dark.CSS', 'css'],
  ])('detects the language of %s', (name, languageId) => {
    const workspace = addPlaygroundFile(createPlaygroundWorkspace(), null, name)

    expect(getPlaygroundFiles(workspace)[0]?.languageId).toBe(languageId)
  })

  it('updates content without changing unrelated items', () => {
    let workspace = createPlaygroundWorkspace()
    workspace = addPlaygroundFile(workspace, null, 'index.html')
    workspace = addPlaygroundFile(workspace, null, 'global.css')

    const updated = updatePlaygroundFile(workspace, 1, '<article />')

    expect(getPlaygroundFiles(updated)[0]?.content).toBe('<article />')
    expect(getPlaygroundFiles(workspace)[0]?.content).toBe('')
    expect(updated.items[1]).toBe(workspace.items[1])
    expect(updated.nextId).toBe(workspace.nextId)
    expect(updatePlaygroundFile(updated, 1, '<article />')).toBe(updated)
  })

  it.each([
    '',
    '.',
    '..',
    '../styles.css',
    '/styles.css',
    'folder/styles.css',
    'folder\\styles.css',
    'https://example.com/styles.css',
    'styles.css?query',
    'styles.css#fragment',
    'styles%20.css',
    ' styles.css',
    'styles.css ',
    'my styles.css',
  ])('rejects invalid item names: %s', (name) => {
    const workspace = createPlaygroundWorkspace()

    expect(() => addPlaygroundFile(workspace, null, name)).toThrow()
    expect(() => addPlaygroundFolder(workspace, null, name)).toThrow()
  })

  it('rejects sibling name collisions across item kinds', () => {
    const workspace = addPlaygroundFile(createPlaygroundWorkspace(), null, 'Card.vue')

    expect(() => addPlaygroundFile(workspace, null, 'card.vue')).toThrow()
    expect(() => addPlaygroundFolder(workspace, null, 'CARD.vue')).toThrow()
  })

  it('allows identical filenames in different folders', () => {
    let workspace = createPlaygroundWorkspace()
    workspace = addPlaygroundFolder(workspace, null, 'src')
    workspace = addPlaygroundFile(workspace, null, 'Card.vue')
    workspace = addPlaygroundFile(workspace, 1, 'Card.vue')

    expect(getPlaygroundFiles(workspace).map((file) => file.uri)).toEqual([
      'playground:///Card.vue',
      'playground:///src/Card.vue',
    ])
  })

  it('rejects invalid parent and item identities', () => {
    const workspace = addPlaygroundFile(createPlaygroundWorkspace(), null, 'index.html')

    expect(() => addPlaygroundFile(workspace, 1, 'Card.vue')).toThrow()
    expect(() => addPlaygroundFolder(workspace, 99, 'src')).toThrow()
    expect(() => updatePlaygroundFile(workspace, 99, '')).toThrow()
    expect(() => renamePlaygroundItem(workspace, 99, 'other.html')).toThrow()
    expect(() => removePlaygroundItem(workspace, 99)).toThrow()
  })

  it('renames files and updates their language without changing identity', () => {
    const workspace = addPlaygroundFile(
      createPlaygroundWorkspace(),
      null,
      'Card.jsx',
      'export const Card = () => null',
    )

    const updated = renamePlaygroundItem(workspace, 1, 'Card.tsx')

    expect(getPlaygroundFiles(updated)[0]).toEqual({
      ...getPlaygroundFiles(workspace)[0],
      name: 'Card.tsx',
      uri: 'playground:///Card.tsx',
      languageId: 'typescriptreact',
    })
    expect(updated.nextId).toBe(workspace.nextId)
    expect(renamePlaygroundItem(updated, 1, 'Card.tsx')).toBe(updated)
  })

  it('updates descendant URIs when renaming a folder', () => {
    let workspace = createPlaygroundWorkspace()
    workspace = addPlaygroundFolder(workspace, null, 'src')
    workspace = addPlaygroundFolder(workspace, 1, 'components')
    workspace = addPlaygroundFile(workspace, 2, 'Card.vue')
    workspace = addPlaygroundFile(workspace, null, 'global.css')

    const updated = renamePlaygroundItem(workspace, 1, 'app')

    expect(getPlaygroundFiles(updated)[0]?.uri).toBe('playground:///app/components/Card.vue')
    expect(updated.items[3]).toBe(workspace.items[3])
    expect(getPlaygroundFiles(workspace)[0]?.uri).toBe('playground:///src/components/Card.vue')
  })

  it('removes descendants without reusing identities', () => {
    let workspace = createPlaygroundWorkspace()
    workspace = addPlaygroundFolder(workspace, null, 'src')
    workspace = addPlaygroundFolder(workspace, 1, 'components')
    workspace = addPlaygroundFile(workspace, 2, 'Card.vue')
    workspace = addPlaygroundFile(workspace, null, 'global.css')

    const removed = removePlaygroundItem(workspace, 1)

    expect(removed.items.map((item) => item.id)).toEqual([4])
    expect(removed.items[0]).toBe(workspace.items[3])

    const recreated = addPlaygroundFolder(removed, null, 'src')

    expect(recreated.items.map((item) => item.id)).toEqual([4, 5])
  })

  it('allows renaming and removing every source file', () => {
    let workspace = createPlaygroundWorkspace()
    workspace = addPlaygroundFile(workspace, null, 'index.html')
    workspace = addPlaygroundFile(workspace, null, 'index.css')
    workspace = renamePlaygroundItem(workspace, 1, 'page.html')
    workspace = renamePlaygroundItem(workspace, 2, 'global.css')
    workspace = removePlaygroundItem(workspace, 1)
    workspace = removePlaygroundItem(workspace, 2)

    expect(workspace.items).toEqual([])
  })

  it('never rewrites authored imports during file management', () => {
    const content = "@import './tokens.css';"
    let workspace = createPlaygroundWorkspace()
    workspace = addPlaygroundFile(workspace, null, 'global.css', content)
    workspace = addPlaygroundFile(workspace, null, 'tokens.css')
    workspace = renamePlaygroundItem(workspace, 2, 'theme.css')
    workspace = removePlaygroundItem(workspace, 2)

    expect(getPlaygroundFiles(workspace)[0]?.content).toBe(content)
  })
})

describe('Playground application entry', () => {
  it('preserves application entry identity through workspace edits', () => {
    let workspace = createPlaygroundWorkspace()
    workspace = addPlaygroundFolder(workspace, null, 'src')
    workspace = addPlaygroundFile(workspace, 1, 'App.vue')

    expect(getPlaygroundApplicationEntryUri(workspace)).toBeUndefined()

    workspace = setPlaygroundApplicationEntry(workspace, 2)
    expect(getPlaygroundApplicationEntryUri(workspace)).toBe('playground:///src/App.vue')

    workspace = addPlaygroundFolder(workspace, null, 'styles')
    workspace = addPlaygroundFile(workspace, 3, 'global.css')
    workspace = updatePlaygroundFile(workspace, 2, '<template><article /></template>')
    workspace = renamePlaygroundItem(workspace, 2, 'Main.vue')
    workspace = renamePlaygroundItem(workspace, 1, 'app')

    expect(workspace.applicationEntryId).toBe(2)
    expect(getPlaygroundApplicationEntryUri(workspace)).toBe('playground:///app/Main.vue')
    expect(setPlaygroundApplicationEntry(workspace, 2)).toBe(workspace)

    workspace = removePlaygroundItem(workspace, 3)

    expect(workspace.applicationEntryId).toBe(2)

    workspace = removePlaygroundItem(workspace, 1)

    expect(workspace.applicationEntryId).toBeUndefined()
    expect(getPlaygroundApplicationEntryUri(workspace)).toBeUndefined()
  })

  it('requires an existing file for explicit entry selection', () => {
    let workspace = createPlaygroundWorkspace()
    workspace = addPlaygroundFolder(workspace, null, 'src')
    workspace = addPlaygroundFile(workspace, 1, 'App.vue')

    expect(() => setPlaygroundApplicationEntry(workspace, 1)).toThrow()
    expect(() => setPlaygroundApplicationEntry(workspace, 99)).toThrow()

    const selected = setPlaygroundApplicationEntry(workspace, 2)
    const cleared = setPlaygroundApplicationEntry(selected, undefined)

    expect(cleared).toEqual(workspace)
    expect(selected.applicationEntryId).toBe(2)
  })
})

describe('Playground stylesheet profile', () => {
  it('preserves the selected stylesheet profile until the application entry changes', () => {
    let workspace = createPlaygroundWorkspace()
    workspace = addPlaygroundFolder(workspace, null, 'src')
    workspace = addPlaygroundFile(workspace, 1, 'App.tsx')
    workspace = addPlaygroundFile(workspace, 1, 'Other.tsx')

    workspace = setPlaygroundApplicationEntry(workspace, 2, 'retained-static-imports')

    expect(workspace.moduleStylesheetProfile).toBe('retained-static-imports')

    workspace = renamePlaygroundItem(workspace, 1, 'app')
    workspace = updatePlaygroundFile(workspace, 2, 'export default function App() {}')

    expect(workspace.moduleStylesheetProfile).toBe('retained-static-imports')
    expect(setPlaygroundApplicationEntry(workspace, 2)).toBe(workspace)

    const changed = setPlaygroundApplicationEntry(workspace, 3)

    expect(changed.applicationEntryId).toBe(3)
    expect(changed.moduleStylesheetProfile).toBeUndefined()

    const removed = removePlaygroundItem(workspace, 2)

    expect(removed.applicationEntryId).toBeUndefined()
    expect(removed.moduleStylesheetProfile).toBeUndefined()
  })
})
