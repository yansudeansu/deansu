import { describe, expect, it } from 'vitest'
import {
  addPlaygroundStylesheet,
  createPlaygroundWorkspace,
  movePlaygroundStylesheet,
  removePlaygroundStylesheet,
  renamePlaygroundStylesheet,
  updatePlaygroundFile,
} from '../src/playground/workspace.js'

describe('Playground workspace', () => {
  it('starts with empty HTML and CSS files', () => {
    const workspace = createPlaygroundWorkspace()

    expect(workspace.files).toEqual([
      {
        id: 1,
        uri: 'playground:///index.html',
        languageId: 'html',
        content: '',
      },
      {
        id: 2,
        uri: 'playground:///index.css',
        languageId: 'css',
        content: '',
      },
    ])

    expect(workspace.nextFileId).toBe(3)
  })

  it('creates independent workspaces', () => {
    const first = createPlaygroundWorkspace()
    const second = createPlaygroundWorkspace()

    expect(first).toEqual(second)
    expect(first).not.toBe(second)
    expect(first.files).not.toBe(second.files)
    expect(first.files[0]).not.toBe(second.files[0])
    expect(first.files[1]).not.toBe(second.files[1])
  })

  it('updates HTML without modifying the previous workspace', () => {
    const workspace = createPlaygroundWorkspace()
    const updated = updatePlaygroundFile(workspace, 1, '<button>Save</button>')

    expect(updated).not.toBe(workspace)
    expect(updated.files[0]).toEqual({
      ...workspace.files[0],
      content: '<button>Save</button>',
    })

    expect(updated.files[1]).toBe(workspace.files[1])
    expect(workspace.files[0]?.content).toBe('')
    expect(updated.nextFileId).toBe(workspace.nextFileId)
  })

  it('updates CSS independently of HTML', () => {
    const workspace = createPlaygroundWorkspace()
    const updated = updatePlaygroundFile(workspace, 2, '.button { color: red; }')

    expect(updated.files[0]).toBe(workspace.files[0])
    expect(updated.files[1]).toEqual({
      ...workspace.files[1],
      content: '.button { color: red; }',
    })

    expect(workspace.files[1]?.content).toBe('')
  })

  it('preserves the workspace when content is unchanged', () => {
    const workspace = createPlaygroundWorkspace()

    expect(updatePlaygroundFile(workspace, 1, '')).toBe(workspace)
  })

  it('rejects unknown file identities', () => {
    const workspace = createPlaygroundWorkspace()

    expect(() => updatePlaygroundFile(workspace, 99, 'Example')).toThrow(
      'Unknown playground file: 99',
    )
  })
})

describe('Playground stylesheet creation', () => {
  it('appends an empty stylesheet', () => {
    const workspace = createPlaygroundWorkspace()
    const updated = addPlaygroundStylesheet(workspace, 'buttons.css')

    expect(updated.files).toHaveLength(3)
    expect(updated.files[2]).toEqual({
      id: 3,
      uri: 'playground:///buttons.css',
      languageId: 'css',
      content: '',
    })

    expect(updated.nextFileId).toBe(4)
    expect(workspace.files).toHaveLength(2)
    expect(updated.files[0]).toBe(workspace.files[0])
    expect(updated.files[1]).toBe(workspace.files[1])
  })

  it.each(['global.css', 'button-group.css', 'theme.dark.css', '_variables.css', 'layout2.css'])(
    'accepts %s',
    (name) => {
      const workspace = addPlaygroundStylesheet(createPlaygroundWorkspace(), name)

      expect(workspace.files[2]?.uri).toBe(`playground:///${name}`)
    },
  )

  it.each([
    '',
    '.css',
    'styles',
    'styles.scss',
    'component.vue',
    'index.html',
    'script.js',
    '../styles.css',
    '/styles.css',
    'folder/styles.css',
    'folder\\styles.css',
    'https://example.com/styles.css',
    'styles.css?query',
    'styles.css#fragment',
    ' styles.css',
    'styles.css ',
    'my styles.css',
    'theme..dark.css',
  ])('rejects invalid filename "%s"', (name) => {
    expect(() => addPlaygroundStylesheet(createPlaygroundWorkspace(), name)).toThrow(
      'Enter a valid CSS filename',
    )
  })

  it.each(['index.css', 'Index.css', 'INDEX.css'])('rejects duplicate filename %s', (name) => {
    expect(() => addPlaygroundStylesheet(createPlaygroundWorkspace(), name)).toThrow(
      'A file with this name already exists',
    )
  })
})

describe('Playground stylesheet renaming', () => {
  function withStylesheet() {
    return addPlaygroundStylesheet(createPlaygroundWorkspace(), 'styles.css')
  }

  it('preserves identity, content and position', () => {
    const workspace = updatePlaygroundFile(withStylesheet(), 3, '.button { color: red; }')

    const updated = renamePlaygroundStylesheet(workspace, 3, 'buttons.css')

    expect(updated.files[2]).toEqual({
      id: 3,
      uri: 'playground:///buttons.css',
      languageId: 'css',
      content: '.button { color: red; }',
    })

    expect(updated.files[0]).toBe(workspace.files[0])
    expect(updated.nextFileId).toBe(workspace.nextFileId)
    expect(workspace.files[2]?.uri).toBe('playground:///styles.css')
  })

  it('preserves the workspace when the name is unchanged', () => {
    const workspace = withStylesheet()

    expect(renamePlaygroundStylesheet(workspace, 3, 'styles.css')).toBe(workspace)
  })

  it('allows changing filename casing', () => {
    const workspace = renamePlaygroundStylesheet(withStylesheet(), 3, 'Styles.css')

    expect(workspace.files[2]?.uri).toBe('playground:///Styles.css')
  })

  it('rejects a name belonging to another file', () => {
    const workspace = addPlaygroundStylesheet(withStylesheet(), 'buttons.css')

    expect(() => renamePlaygroundStylesheet(workspace, 3, 'buttons.css')).toThrow(
      'A file with this name already exists',
    )
  })

  it('rejects invalid filenames', () => {
    expect(() => renamePlaygroundStylesheet(withStylesheet(), 3, '../a.css')).toThrow(
      'Enter a valid CSS filename',
    )
  })
})

describe('Playground stylesheet removal', () => {
  it('removes only the requested stylesheet', () => {
    const workspace = addPlaygroundStylesheet(createPlaygroundWorkspace(), 'buttons.css')

    const updated = removePlaygroundStylesheet(workspace, 3)

    expect(updated.files.map((file) => file.id)).toEqual([1, 2])
    expect(updated.files[1]).toBe(workspace.files[1])
    expect(updated.nextFileId).toBe(4)
    expect(workspace.files).toHaveLength(3)
  })

  it('prevents removal of the final stylesheet', () => {
    expect(() => removePlaygroundStylesheet(createPlaygroundWorkspace(), 2)).toThrow(
      'The CSS entry point cannot be renamed or removed',
    )
  })

  it('does not reuse deleted file identities', () => {
    const initial = addPlaygroundStylesheet(createPlaygroundWorkspace(), 'buttons.css')

    const removed = removePlaygroundStylesheet(initial, 3)
    const recreated = addPlaygroundStylesheet(removed, 'buttons.css')

    expect(recreated.files[2]?.id).toBe(4)
    expect(recreated.nextFileId).toBe(5)
  })
})

describe('Playground stylesheet ordering', () => {
  function createWorkspace() {
    const workspace = addPlaygroundStylesheet(createPlaygroundWorkspace(), 'buttons.css')

    return addPlaygroundStylesheet(workspace, 'overrides.css')
  }

  it('moves a stylesheet left', () => {
    const workspace = createWorkspace()
    const updated = movePlaygroundStylesheet(workspace, 3, 'left')

    expect(updated.files.map((file) => file.id)).toEqual([1, 3, 2, 4])
    expect(workspace.files.map((file) => file.id)).toEqual([1, 2, 3, 4])
    expect(updated.files[1]).toBe(workspace.files[2])
    expect(updated.files[2]).toBe(workspace.files[1])
  })

  it('moves a stylesheet right', () => {
    const workspace = createWorkspace()
    const updated = movePlaygroundStylesheet(workspace, 3, 'right')

    expect(updated.files.map((file) => file.id)).toEqual([1, 2, 4, 3])
    expect(updated.nextFileId).toBe(workspace.nextFileId)
  })

  it('keeps the first stylesheet within its boundary', () => {
    const workspace = createWorkspace()

    expect(movePlaygroundStylesheet(workspace, 2, 'left')).toBe(workspace)
  })

  it('keeps the last stylesheet within its boundary', () => {
    const workspace = createWorkspace()

    expect(movePlaygroundStylesheet(workspace, 4, 'right')).toBe(workspace)
  })
})

describe('Playground stylesheet restrictions', () => {
  it('protects the HTML entry point from file management operations', () => {
    const workspace = createPlaygroundWorkspace()

    expect(() => renamePlaygroundStylesheet(workspace, 1, 'other.css')).toThrow(
      'The HTML entry point cannot be changed',
    )

    expect(() => removePlaygroundStylesheet(workspace, 1)).toThrow(
      'The HTML entry point cannot be changed',
    )

    expect(() => movePlaygroundStylesheet(workspace, 1, 'right')).toThrow(
      'The HTML entry point cannot be changed',
    )
  })

  it('rejects unknown stylesheet identities', () => {
    const workspace = createPlaygroundWorkspace()

    expect(() => renamePlaygroundStylesheet(workspace, 99, 'other.css')).toThrow(
      'Unknown playground file: 99',
    )

    expect(() => removePlaygroundStylesheet(workspace, 99)).toThrow('Unknown playground file: 99')

    expect(() => movePlaygroundStylesheet(workspace, 99, 'left')).toThrow(
      'Unknown playground file: 99',
    )
  })
})
