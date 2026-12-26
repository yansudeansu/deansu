import { describe, expect, it } from 'vitest'
import {
  addPlaygroundStylesheet,
  createPlaygroundWorkspace,
  removePlaygroundStylesheet,
  renamePlaygroundStylesheet,
  updatePlaygroundFile,
} from '../src/playground/workspace.js'

describe('Playground entry points', () => {
  it('starts with an empty index.html and index.css', () => {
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
  })

  it('allows editing both entry points', () => {
    const initial = createPlaygroundWorkspace()
    const html = '<button class="button">Save</button>'
    const css = '.button { color: blue; }'

    const updated = updatePlaygroundFile(updatePlaygroundFile(initial, 1, html), 2, css)

    expect(updated.files[0]?.content).toBe(html)
    expect(updated.files[1]?.content).toBe(css)
    expect(initial.files[0]?.content).toBe('')
    expect(initial.files[1]?.content).toBe('')
  })

  it.each([1, 2])('prevents renaming entry point %i', (id) => {
    const workspace = addPlaygroundStylesheet(createPlaygroundWorkspace(), 'buttons.css')

    expect(() => renamePlaygroundStylesheet(workspace, id, 'other.css')).toThrow(/entry point/i)
  })

  it.each([1, 2])('prevents removing entry point %i', (id) => {
    const workspace = addPlaygroundStylesheet(createPlaygroundWorkspace(), 'buttons.css')

    expect(() => removePlaygroundStylesheet(workspace, id)).toThrow(/entry point/i)
  })

  it.each(['index.css', 'Index.css', 'INDEX.css'])(
    'reserves the entry stylesheet name %s',
    (name) => {
      expect(() => addPlaygroundStylesheet(createPlaygroundWorkspace(), name)).toThrow(
        'A file with this name already exists',
      )
    },
  )

  it('allows styles.css as an additional stylesheet', () => {
    const workspace = addPlaygroundStylesheet(createPlaygroundWorkspace(), 'styles.css')

    expect(workspace.files[2]?.uri).toBe('playground:///styles.css')
  })

  it('does not automatically import new stylesheets', () => {
    const initial = createPlaygroundWorkspace()

    const workspace = addPlaygroundStylesheet(initial, 'buttons.css')

    expect(workspace.files[1]?.content).toBe('')
    expect(workspace.files[1]).toBe(initial.files[1])
  })

  it('preserves authored imports when adding stylesheets', () => {
    const css = `@import './tokens.css';
@import './global.css';

body {
  margin: 0;
}`

    const initial = updatePlaygroundFile(createPlaygroundWorkspace(), 2, css)

    const workspace = addPlaygroundStylesheet(initial, 'buttons.css')

    expect(workspace.files[1]?.content).toBe(css)
  })

  it('allows removing additional stylesheets', () => {
    const initial = createPlaygroundWorkspace()
    const added = addPlaygroundStylesheet(initial, 'buttons.css')
    const removed = removePlaygroundStylesheet(added, 3)

    expect(removed.files).toEqual(initial.files)
    expect(removed.nextFileId).toBe(4)
  })

  it('prevents renaming another stylesheet to index.css', () => {
    const workspace = addPlaygroundStylesheet(createPlaygroundWorkspace(), 'buttons.css')

    expect(() => renamePlaygroundStylesheet(workspace, 3, 'index.css')).toThrow(
      'A file with this name already exists',
    )
  })
})
