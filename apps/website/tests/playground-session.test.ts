import { beforeEach, describe, expect, it } from 'vitest'
import { usePlaygroundSession } from '../src/playground/session.js'
import {
  addPlaygroundFile,
  addPlaygroundFolder,
  createPlaygroundWorkspace,
} from '../src/playground/workspace.js'

describe('Playground session', () => {
  const session = usePlaygroundSession()

  beforeEach(() => {
    session.replaceWorkspace(createPlaygroundWorkspace())
  })

  it('opens new files and reveals their parent folders', () => {
    session.createItem('folder', null, 'src')
    session.createItem('folder', '1', 'components')
    session.createItem('file', '2', 'Card.vue')

    expect(session.selected.value).toBe('3')
    expect(session.active.value).toBe(3)
    expect(session.expanded.value).toEqual(['1', '2'])
    expect(session.editorFiles.value.map((file) => file.id)).toEqual([3])
  })

  it('switches tabs without duplicating them', () => {
    session.createItem('file', null, 'Card.vue')
    session.createItem('file', null, 'global.css')
    session.selectTab(1)

    expect(session.active.value).toBe(1)
    expect(session.selected.value).toBe('1')
    expect(session.editorFiles.value.map((file) => file.id)).toEqual([1, 2])
  })

  it('closes tabs without deleting source files or edits', () => {
    session.createItem('file', null, 'Card.vue')
    session.updateContent(1, '<template />')
    session.createItem('file', null, 'global.css')
    session.closeFile(1)

    expect(session.active.value).toBe(2)
    expect(session.files.value).toHaveLength(2)

    session.selectItem('1')

    expect(session.activeFile.value?.content).toBe('<template />')
  })

  it('removes descendant tabs and selects a remaining file', () => {
    session.createItem('file', null, 'global.css')
    session.createItem('folder', null, 'src')
    session.createItem('file', '2', 'Card.vue')
    session.removeItem('2')

    expect(session.active.value).toBe(1)
    expect(session.selected.value).toBe('1')
    expect(session.expanded.value).toEqual([])
    expect(session.editorFiles.value.map((file) => file.id)).toEqual([1])
  })

  it('selects the next tab when closing the active middle tab', () => {
    session.createItem('file', null, 'index.html')
    session.createItem('file', null, 'global.css')
    session.createItem('file', null, 'Card.vue')
    session.selectTab(2)

    session.closeFile(2)

    expect(session.active.value).toBe(3)
    expect(session.selected.value).toBe('3')
    expect(session.editorFiles.value.map((file) => file.id)).toEqual([1, 3])
    expect(session.files.value).toHaveLength(3)
  })

  it('selects the previous tab when closing the active last tab', () => {
    session.createItem('file', null, 'index.html')
    session.createItem('file', null, 'global.css')
    session.createItem('file', null, 'Card.vue')

    session.closeFile(3)

    expect(session.active.value).toBe(2)
    expect(session.selected.value).toBe('2')
    expect(session.editorFiles.value.map((file) => file.id)).toEqual([1, 2])
    expect(session.files.value).toHaveLength(3)
  })

  it('clears the active editor when closing the final tab without deleting the file', () => {
    session.createItem('file', null, 'Card.vue')
    session.updateContent(1, '<template><article /></template>')

    session.closeFile(1)

    expect(session.active.value).toBeNull()
    expect(session.activeFile.value).toBeUndefined()
    expect(session.editorFiles.value).toEqual([])
    expect(session.selected.value).toBe('1')
    expect(session.files.value).toHaveLength(1)

    session.selectItem('1')

    expect(session.active.value).toBe(1)
    expect(session.activeFile.value?.content).toBe('<template><article /></template>')
  })

  it('ignores selection of an unknown workspace item', () => {
    session.createItem('file', null, 'Card.vue')

    const workspace = session.workspace.value

    session.selectItem('99')

    expect(session.workspace.value).toBe(workspace)
    expect(session.selected.value).toBe('1')
    expect(session.active.value).toBe(1)
    expect(session.editorFiles.value.map((file) => file.id)).toEqual([1])
  })

  it('ignores selection of a removed tab identity', () => {
    session.createItem('file', null, 'index.html')
    session.createItem('file', null, 'global.css')
    session.removeItem('2')

    session.selectTab(2)

    expect(session.selected.value).toBe('1')
    expect(session.active.value).toBe(1)
    expect(session.editorFiles.value.map((file) => file.id)).toEqual([1])
  })

  it('ignores closing unknown and already closed files', () => {
    session.createItem('file', null, 'index.html')
    session.createItem('file', null, 'global.css')
    session.closeFile(1)

    const workspace = session.workspace.value

    session.closeFile(1)
    session.closeFile(99)

    expect(session.workspace.value).toBe(workspace)
    expect(session.selected.value).toBe('2')
    expect(session.active.value).toBe(2)
    expect(session.editorFiles.value.map((file) => file.id)).toEqual([2])
    expect(session.files.value).toHaveLength(2)
  })

  it('selects folders without replacing the active editor document', () => {
    session.createItem('folder', null, 'src')
    session.createItem('file', '1', 'Card.vue')
    session.updateContent(2, '<template />')

    session.selectItem('1')

    expect(session.selected.value).toBe('1')
    expect(session.active.value).toBe(2)
    expect(session.activeFile.value?.content).toBe('<template />')
    expect(session.editorFiles.value.map((file) => file.id)).toEqual([2])
  })

  it('reveals collapsed ancestor folders when selecting an open tab', () => {
    session.createItem('folder', null, 'src')
    session.createItem('folder', '1', 'components')
    session.createItem('file', '2', 'Card.vue')
    session.createItem('folder', null, 'assets')
    session.createItem('file', null, 'global.css')

    session.expanded.value = ['4']

    session.selectTab(3)

    expect(session.selected.value).toBe('3')
    expect(session.active.value).toBe(3)
    expect(session.expanded.value).toEqual(['4', '2', '1'])
    expect(session.editorFiles.value.map((file) => file.id)).toEqual([3, 5])
  })

  it('updates open editor presentation when renaming a file', () => {
    session.createItem('file', null, 'Card.jsx')
    session.updateContent(1, 'export const Card = () => null')

    const revision = session.editorRevision.value

    session.renameItem('1', 'Card.tsx')

    expect(session.selected.value).toBe('1')
    expect(session.active.value).toBe(1)
    expect(session.editorRevision.value).toBe(revision)
    expect(session.nodes.value).toEqual([{ id: '1', label: 'Card.tsx', kind: 'file' }])
    expect(session.editorFiles.value).toEqual([
      {
        id: 1,
        label: 'Card.tsx',
        content: 'export const Card = () => null',
        language: 'tsx',
      },
    ])
  })

  it('removes an inactive file without disturbing the active editor', () => {
    session.createItem('file', null, 'index.html')
    session.createItem('file', null, 'global.css')

    session.removeItem('1')

    expect(session.active.value).toBe(2)
    expect(session.selected.value).toBe('2')
    expect(session.files.value.map((file) => file.id)).toEqual([2])
    expect(session.editorFiles.value.map((file) => file.id)).toEqual([2])
  })

  it('selects the first remaining open file when removing the active file', () => {
    session.createItem('file', null, 'index.html')
    session.createItem('file', null, 'global.css')
    session.createItem('file', null, 'Card.vue')
    session.selectTab(2)

    session.removeItem('2')

    expect(session.active.value).toBe(1)
    expect(session.selected.value).toBe('1')
    expect(session.files.value.map((file) => file.id)).toEqual([1, 3])
    expect(session.editorFiles.value.map((file) => file.id)).toEqual([1, 3])
  })

  it('clears editor and explorer selection when removing the final file', () => {
    session.createItem('file', null, 'Card.vue')

    session.removeItem('1')

    expect(session.active.value).toBeNull()
    expect(session.selected.value).toBeNull()
    expect(session.activeFile.value).toBeUndefined()
    expect(session.editorFiles.value).toEqual([])
    expect(session.files.value).toEqual([])
    expect(session.nodes.value).toEqual([])
  })

  it('opens the first file and expands folders when replacing the workspace', () => {
    session.createItem('file', null, 'old.css')
    session.updateContent(1, '.old {}')

    const revision = session.editorRevision.value

    let next = createPlaygroundWorkspace()
    next = addPlaygroundFolder(next, null, 'src')
    next = addPlaygroundFolder(next, 1, 'components')
    next = addPlaygroundFile(next, 2, 'Card.vue', '<template />')
    next = addPlaygroundFile(next, null, 'global.css', '.card {}')

    session.replaceWorkspace(next)

    expect(session.workspace.value).toBe(next)
    expect(session.editorRevision.value).toBe(revision + 1)
    expect(session.expanded.value).toEqual(['1', '2'])
    expect(session.selected.value).toBe('3')
    expect(session.active.value).toBe(3)
    expect(session.files.value.map((file) => file.id)).toEqual([3, 4])
    expect(session.editorFiles.value).toEqual([
      {
        id: 3,
        label: 'Card.vue',
        content: '<template />',
        language: 'vue',
      },
    ])
  })

  it('expands folders without opening an editor in a folder-only workspace', () => {
    session.createItem('file', null, 'old.css')

    const revision = session.editorRevision.value

    let next = createPlaygroundWorkspace()
    next = addPlaygroundFolder(next, null, 'src')
    next = addPlaygroundFolder(next, 1, 'components')

    session.replaceWorkspace(next)

    expect(session.editorRevision.value).toBe(revision + 1)
    expect(session.expanded.value).toEqual(['1', '2'])
    expect(session.selected.value).toBeNull()
    expect(session.active.value).toBeNull()
    expect(session.activeFile.value).toBeUndefined()
    expect(session.files.value).toEqual([])
    expect(session.editorFiles.value).toEqual([])
  })

  it('retains workspace state across session consumers', () => {
    session.createItem('file', null, 'Card.vue')
    session.updateContent(1, '<template />')

    expect(usePlaygroundSession().activeFile.value?.content).toBe('<template />')
  })

  it('clears editor state when replacing the workspace', () => {
    session.createItem('file', null, 'Card.vue')

    const revision = session.editorRevision.value

    session.replaceWorkspace(createPlaygroundWorkspace())

    expect(session.editorRevision.value).toBe(revision + 1)
    expect(session.active.value).toBeNull()
    expect(session.selected.value).toBeNull()
    expect(session.editorFiles.value).toEqual([])
    expect(session.expanded.value).toEqual([])
  })
})

describe('Playground session analysis invalidation boundaries', () => {
  const session = usePlaygroundSession()

  beforeEach(() => {
    session.replaceWorkspace(createPlaygroundWorkspace())
  })

  it('preserves workspace identity during interface-only interactions', () => {
    session.createItem('folder', null, 'src')
    session.createItem('file', '1', 'Card.vue')
    session.createItem('file', null, 'global.css')

    const workspace = session.workspace.value
    const revision = session.editorRevision.value

    session.expanded.value = []
    session.selectItem('1')

    expect(session.workspace.value).toBe(workspace)

    session.selectTab(2)

    expect(session.workspace.value).toBe(workspace)
    expect(session.expanded.value).toContain('1')

    session.closeFile(2)

    expect(session.workspace.value).toBe(workspace)
    expect(session.active.value).toBe(3)

    session.selectItem('2')

    expect(session.workspace.value).toBe(workspace)
    expect(session.active.value).toBe(2)

    session.closeFile(3)
    session.closeFile(2)

    expect(session.workspace.value).toBe(workspace)
    expect(session.editorRevision.value).toBe(revision)
    expect(session.active.value).toBeNull()
    expect(session.editorFiles.value).toEqual([])
    expect(session.files.value).toHaveLength(2)
  })

  it('replaces workspace identity only for actual source mutations', () => {
    session.createItem('file', null, 'Card.vue')
    session.updateContent(1, '<template />')

    const original = session.workspace.value
    const revision = session.editorRevision.value

    session.updateContent(1, '<template />')

    expect(session.workspace.value).toBe(original)

    session.renameItem('1', 'Card.vue')

    expect(session.workspace.value).toBe(original)

    session.updateContent(1, '<template><article /></template>')

    const edited = session.workspace.value

    expect(edited).not.toBe(original)

    session.renameItem('1', 'Article.vue')

    const renamed = session.workspace.value

    expect(renamed).not.toBe(edited)
    expect(session.activeFile.value?.name).toBe('Article.vue')
    expect(session.activeFile.value?.content).toBe('<template><article /></template>')
    expect(session.active.value).toBe(1)
    expect(session.editorRevision.value).toBe(revision)
  })
})

describe('Playground session application context', () => {
  const session = usePlaygroundSession()

  beforeEach(() => {
    session.replaceWorkspace(createPlaygroundWorkspace())
  })

  it('preserves the selected application context during editor navigation', () => {
    session.createItem('file', null, 'Storefront.tsx')
    session.createItem('file', null, 'Backoffice.tsx')

    session.setApplicationEntry(1, 'retained-static-imports')

    const workspace = session.workspace.value
    const revision = session.editorRevision.value

    session.selectTab(1)
    session.selectTab(2)
    session.closeFile(1)

    expect(session.active.value).toBe(2)
    expect(session.workspace.value).toBe(workspace)
    expect(session.workspace.value.applicationEntryId).toBe(1)
    expect(session.workspace.value.moduleStylesheetProfile).toBe('retained-static-imports')

    session.closeFile(2)

    expect(session.active.value).toBeNull()
    expect(session.workspace.value).toBe(workspace)
    expect(session.editorRevision.value).toBe(revision)
  })

  it('keeps explicit entry selection independent of stylesheet profile assumptions', () => {
    session.createItem('file', null, 'Storefront.tsx')
    session.createItem('file', null, 'Backoffice.tsx')

    expect(session.workspace.value.applicationEntryId).toBeUndefined()
    expect(session.workspace.value.moduleStylesheetProfile).toBeUndefined()

    session.setApplicationEntry(1)

    expect(session.workspace.value.applicationEntryId).toBe(1)
    expect(session.workspace.value.moduleStylesheetProfile).toBeUndefined()

    session.setApplicationEntry(1, 'retained-static-imports')

    expect(session.workspace.value.moduleStylesheetProfile).toBe('retained-static-imports')

    session.setApplicationEntry(2)

    expect(session.workspace.value.applicationEntryId).toBe(2)
    expect(session.workspace.value.moduleStylesheetProfile).toBeUndefined()

    session.setApplicationEntry(2, 'retained-static-imports')
    session.setApplicationEntry(undefined)

    expect(session.workspace.value.applicationEntryId).toBeUndefined()
    expect(session.workspace.value.moduleStylesheetProfile).toBeUndefined()
  })

  it('clears the stylesheet profile without changing the application entry', () => {
    session.createItem('file', null, 'Storefront.tsx')
    session.createItem('file', null, 'Backoffice.tsx')
    session.setApplicationEntry(1, 'retained-static-imports')

    const profiled = session.workspace.value
    const revision = session.editorRevision.value

    session.setApplicationEntry(1, null)

    const unprofiled = session.workspace.value

    expect(unprofiled).not.toBe(profiled)
    expect(unprofiled.applicationEntryId).toBe(1)
    expect(unprofiled.moduleStylesheetProfile).toBeUndefined()
    expect(profiled.moduleStylesheetProfile).toBe('retained-static-imports')
    expect(session.active.value).toBe(2)
    expect(session.editorRevision.value).toBe(revision)

    session.setApplicationEntry(1, null)

    expect(session.workspace.value).toBe(unprofiled)
  })

  it('invalidates analysis only when the application context changes', () => {
    session.createItem('file', null, 'Storefront.tsx')

    const original = session.workspace.value
    const revision = session.editorRevision.value

    session.setApplicationEntry(1)

    const rooted = session.workspace.value

    expect(rooted).not.toBe(original)

    session.setApplicationEntry(1)

    expect(session.workspace.value).toBe(rooted)

    session.setApplicationEntry(1, 'retained-static-imports')

    const profiled = session.workspace.value

    expect(profiled).not.toBe(rooted)

    session.setApplicationEntry(1, 'retained-static-imports')
    session.setApplicationEntry(1)

    expect(session.workspace.value).toBe(profiled)
    expect(session.editorRevision.value).toBe(revision)
  })

  it('does not inherit application context when replacing the workspace', () => {
    session.createItem('file', null, 'Storefront.tsx')
    session.setApplicationEntry(1, 'retained-static-imports')

    const next = addPlaygroundFile(createPlaygroundWorkspace(), null, 'Backoffice.tsx')

    session.replaceWorkspace(next)

    expect(session.workspace.value).toBe(next)
    expect(session.active.value).toBe(1)
    expect(session.workspace.value.applicationEntryId).toBeUndefined()
    expect(session.workspace.value.moduleStylesheetProfile).toBeUndefined()
  })
})
