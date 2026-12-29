import { undo } from '@codemirror/commands'
import { cssLanguage } from '@codemirror/lang-css'
import { htmlLanguage } from '@codemirror/lang-html'
import { EditorState } from '@codemirror/state'
import { EditorView } from '@codemirror/view'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { createApp, h, nextTick, ref, shallowRef, type App as VueApplication } from 'vue'
import UiSourceEditor from '../../src/organisms/source-editor/UiSourceEditor.vue'
import type {
  UiSourceEditorFile,
  UiSourceEditorProps,
} from '../../src/organisms/source-editor/types.js'

const files: readonly UiSourceEditorFile[] = [
  {
    id: 1,
    label: 'index.html',
    content: '<main class="card">Hello</main>',
    language: 'html',
  },
  {
    id: 2,
    label: 'styles.css',
    content: '.card { color: red; }',
    language: 'css',
  },
  {
    id: 3,
    label: 'notes.txt',
    content: 'Workspace notes',
    language: 'text',
  },
]

const mountedApplications: {
  readonly app: VueApplication
  readonly container: HTMLDivElement
}[] = []

function mountSourceEditor(
  overrides: Partial<UiSourceEditorProps> = {},
  options: {
    readonly actions?: boolean
    readonly emptyActions?: boolean
  } = {},
) {
  const container = document.createElement('div')

  const currentProps = ref<UiSourceEditorProps>({
    files,
    modelValue: 1,
    heading: 'Source editor',
    level: 2,
    ...overrides,
  })

  const editorRef = shallowRef<InstanceType<typeof UiSourceEditor>>()

  const onSelect = vi.fn((id: number) => {
    currentProps.value = {
      ...currentProps.value,
      modelValue: id,
    }
  })

  const onContent = vi.fn((id: number, content: string) => {
    currentProps.value = {
      ...currentProps.value,
      files: currentProps.value.files.map((file) => (file.id === id ? { ...file, content } : file)),
    }
  })

  const onClose = vi.fn<(id: number) => void>()
  const onAction = vi.fn<() => void>()
  const onEmptyAction = vi.fn<() => void>()

  const app = createApp({
    render: () =>
      h(
        UiSourceEditor,
        {
          ...currentProps.value,
          ref: editorRef,
          'onUpdate:modelValue': onSelect,
          'onUpdate:content': onContent,
          onClose,
        },
        {
          ...(options.actions
            ? {
                actions: () => h('button', { type: 'button', onClick: onAction }, 'Open example'),
              }
            : {}),
          ...(options.emptyActions
            ? {
                'empty-actions': () =>
                  h('button', { type: 'button', onClick: onEmptyAction }, 'Open file'),
              }
            : {}),
        },
      ),
  })

  document.body.append(container)
  app.mount(container)

  mountedApplications.push({ app, container })

  const instance = editorRef.value

  if (!instance) {
    throw new Error('SourceEditor was not rendered.')
  }

  function get<T extends HTMLElement = HTMLElement>(selector: string): T {
    const element = container.querySelector<T>(selector)

    if (!element) {
      throw new Error(`Missing source editor element: ${selector}`)
    }

    return element
  }

  function tabs(): HTMLButtonElement[] {
    return Array.from(container.querySelectorAll<HTMLButtonElement>('[role="tab"]'))
  }

  function tab(label: string): HTMLButtonElement {
    const element = tabs().find((item) => item.textContent?.trim() === label)

    if (!element) {
      throw new Error(`Missing source editor tab: ${label}`)
    }

    return element
  }

  function panel(label: string): HTMLElement {
    const id = tab(label).getAttribute('aria-controls')

    return get(`[id="${id}"]`)
  }

  function view(label: string): EditorView {
    const element = panel(label).querySelector<HTMLElement>('.cm-editor')
    const editor = element ? EditorView.findFromDOM(element) : null

    if (!editor) {
      throw new Error(`Missing CodeMirror editor: ${label}`)
    }

    return editor
  }

  return {
    container,
    currentProps,
    instance,
    onSelect,
    onContent,
    onClose,
    onAction,
    onEmptyAction,
    get,
    tabs,
    tab,
    panel,
    view,
  }
}

afterEach(() => {
  mountedApplications.splice(0).forEach(({ app, container }) => {
    app.unmount()
    container.remove()
  })
})

describe('UiSourceEditor', () => {
  it('renders the supplied heading and labelled file tabs in order', () => {
    const editor = mountSourceEditor()

    expect(editor.get('h2').textContent?.trim()).toBe('Source editor')

    expect(editor.get('[role="tablist"]').getAttribute('aria-label')).toBe('Open files')

    expect(editor.tabs().map((tab) => tab.textContent?.trim())).toEqual([
      'index.html',
      'styles.css',
      'notes.txt',
    ])

    expect(editor.get('.ui-file-tabs').classList.contains('ui-file-tabs--fill')).toBe(true)
  })

  it('renders each document with its own content and accessible editor name', () => {
    const editor = mountSourceEditor()

    for (const file of files) {
      const view = editor.view(file.label)

      expect(view.state.doc.toString()).toBe(file.content)
      expect(view.contentDOM.getAttribute('role')).toBe('textbox')
      expect(view.contentDOM.getAttribute('aria-label')).toBe(file.label)

      expect(editor.panel(file.label).querySelector('.ui-code-editor--fill')).not.toBeNull()
    }

    expect(editor.view('index.html')).not.toBe(editor.view('styles.css'))
  })

  it('shows only the active document panel', () => {
    const editor = mountSourceEditor({ modelValue: 2 })

    expect(editor.panel('index.html').hidden).toBe(true)
    expect(editor.panel('styles.css').hidden).toBe(false)
    expect(editor.panel('notes.txt').hidden).toBe(true)

    expect(editor.tab('styles.css').getAttribute('aria-selected')).toBe('true')
  })

  it('loads the language supplied for each document', async () => {
    const editor = mountSourceEditor()

    await vi.waitFor(() => {
      expect(htmlLanguage.isActiveAt(editor.view('index.html').state, 0)).toBe(true)

      expect(cssLanguage.isActiveAt(editor.view('styles.css').state, 0)).toBe(true)
    })

    expect(htmlLanguage.isActiveAt(editor.view('notes.txt').state, 0)).toBe(false)

    expect(cssLanguage.isActiveAt(editor.view('notes.txt').state, 0)).toBe(false)
  })

  it('forwards tab selection and updates the active document', async () => {
    const editor = mountSourceEditor()

    editor.tab('styles.css').click()
    await nextTick()

    expect(editor.onSelect).toHaveBeenCalledExactlyOnceWith(2)
    expect(editor.currentProps.value.modelValue).toBe(2)
    expect(editor.panel('index.html').hidden).toBe(true)
    expect(editor.panel('styles.css').hidden).toBe(false)
    expect(editor.onContent).not.toHaveBeenCalled()
  })

  it('responds to externally controlled document selection', async () => {
    const editor = mountSourceEditor()

    editor.currentProps.value = {
      ...editor.currentProps.value,
      modelValue: 3,
    }

    await nextTick()

    expect(editor.panel('notes.txt').hidden).toBe(false)
    expect(editor.panel('index.html').hidden).toBe(true)
    expect(editor.onSelect).not.toHaveBeenCalled()
  })

  it('preserves editor instances and selection across tab switches', async () => {
    const editor = mountSourceEditor()
    const original = editor.view('index.html')

    editor.instance.selectRange(1, 1, 5)

    editor.tab('styles.css').click()
    await nextTick()

    expect(editor.view('index.html')).toBe(original)

    editor.tab('index.html').click()
    await nextTick()

    expect(editor.view('index.html')).toBe(original)
    expect(original.state.selection.main).toMatchObject({
      from: 1,
      to: 5,
    })
  })

  it('forwards document changes with the correct file identity', async () => {
    const editor = mountSourceEditor()
    const view = editor.view('index.html')

    view.dispatch({
      changes: {
        from: 0,
        to: view.state.doc.length,
        insert: '<main>Updated</main>',
      },
    })

    await nextTick()

    expect(editor.onContent).toHaveBeenCalledExactlyOnceWith(1, '<main>Updated</main>')

    expect(editor.currentProps.value.files[0]?.content).toBe('<main>Updated</main>')

    expect(editor.view('styles.css').state.doc.toString()).toBe('.card { color: red; }')
  })

  it('preserves document undo history when switching files', async () => {
    const editor = mountSourceEditor()
    const view = editor.view('index.html')
    const original = view.state.doc.toString()

    view.dispatch({
      changes: { from: 0, insert: '<!-- edited -->' },
    })

    await nextTick()

    editor.tab('styles.css').click()
    await nextTick()

    editor.tab('index.html').click()
    await nextTick()

    expect(editor.view('index.html')).toBe(view)
    expect(undo(view)).toBe(true)

    await nextTick()

    expect(view.state.doc.toString()).toBe(original)
    expect(editor.onContent).toHaveBeenLastCalledWith(1, original)
  })

  it('synchronizes externally supplied content without emitting edits', async () => {
    const editor = mountSourceEditor()
    const view = editor.view('styles.css')

    editor.currentProps.value = {
      ...editor.currentProps.value,
      files: files.map((file) => (file.id === 2 ? { ...file, content: '.card {}' } : file)),
    }

    await nextTick()

    expect(editor.view('styles.css')).toBe(view)
    expect(view.state.doc.toString()).toBe('.card {}')
    expect(editor.onContent).not.toHaveBeenCalled()
  })

  it('preserves editor identity when a document is renamed and reordered', async () => {
    const editor = mountSourceEditor()
    const view = editor.view('index.html')

    editor.currentProps.value = {
      ...editor.currentProps.value,
      files: [...files]
        .reverse()
        .map((file) => (file.id === 1 ? { ...file, label: 'main.html' } : file)),
    }

    await nextTick()

    expect(editor.tabs().map((tab) => tab.textContent?.trim())).toEqual([
      'notes.txt',
      'styles.css',
      'main.html',
    ])

    expect(editor.view('main.html')).toBe(view)
    expect(view.contentDOM.getAttribute('aria-label')).toBe('main.html')
    expect(editor.panel('main.html').hidden).toBe(false)
    expect(editor.onSelect).not.toHaveBeenCalled()
    expect(editor.onContent).not.toHaveBeenCalled()
  })

  it('forwards pointer close requests without selecting or removing the file', () => {
    const editor = mountSourceEditor()

    const close = editor.tab('styles.css').querySelector('.ui-file-tabs__close')

    expect(close).not.toBeNull()

    close?.dispatchEvent(new MouseEvent('click', { bubbles: true }))

    expect(editor.onClose).toHaveBeenCalledExactlyOnceWith(2)
    expect(editor.onSelect).not.toHaveBeenCalled()
    expect(editor.currentProps.value.files).toHaveLength(3)
  })

  it('forwards keyboard close requests', () => {
    const editor = mountSourceEditor()

    const event = new KeyboardEvent('keydown', {
      key: 'Delete',
      bubbles: true,
      cancelable: true,
    })

    editor.tab('index.html').dispatchEvent(event)

    expect(event.defaultPrevented).toBe(true)
    expect(editor.onClose).toHaveBeenCalledExactlyOnceWith(1)
    expect(editor.onSelect).not.toHaveBeenCalled()
  })

  it('removes closed editors and registers reopened documents', async () => {
    const editor = mountSourceEditor()
    const original = editor.view('index.html')
    const retained = editor.view('styles.css')

    editor.currentProps.value = {
      ...editor.currentProps.value,
      files: files.filter((file) => file.id !== 1),
      modelValue: 2,
    }

    await nextTick()

    expect(original.dom.isConnected).toBe(false)
    expect(editor.view('styles.css')).toBe(retained)

    editor.currentProps.value = {
      ...editor.currentProps.value,
      files,
      modelValue: 1,
    }

    await nextTick()

    const reopened = editor.view('index.html')

    expect(reopened).not.toBe(original)
    expect(reopened.state.doc.toString()).toBe(files[0]?.content)

    editor.instance.focusFile(1)

    expect(document.activeElement).toBe(reopened.contentDOM)
  })

  it('focuses the active document without editing or selecting another file', () => {
    const editor = mountSourceEditor()
    const view = editor.view('index.html')
    const selection = view.state.selection

    editor.instance.focusFile(1)

    expect(document.activeElement).toBe(view.contentDOM)
    expect(view.state.selection).toEqual(selection)
    expect(editor.onSelect).not.toHaveBeenCalled()
    expect(editor.onContent).not.toHaveBeenCalled()
  })

  it('selects a source range in the active document', () => {
    const editor = mountSourceEditor({ modelValue: 2 })
    const view = editor.view('styles.css')

    editor.instance.selectRange(2, 0, 5)

    expect(document.activeElement).toBe(view.contentDOM)
    expect(view.state.selection.main).toMatchObject({
      from: 0,
      to: 5,
    })

    expect(view.state.sliceDoc(0, 5)).toBe('.card')
    expect(editor.onContent).not.toHaveBeenCalled()
    expect(editor.onSelect).not.toHaveBeenCalled()
  })

  it('ignores focus and range requests for inactive or unknown documents', () => {
    const editor = mountSourceEditor()
    const active = editor.view('index.html')
    const inactive = editor.view('styles.css')

    editor.instance.focusFile(1)

    const selection = inactive.state.selection

    editor.instance.focusFile(2)
    editor.instance.selectRange(2, 0, 5)
    editor.instance.focusFile(999)
    editor.instance.selectRange(999, 0, 5)

    expect(document.activeElement).toBe(active.contentDOM)
    expect(inactive.state.selection).toEqual(selection)
    expect(editor.onSelect).not.toHaveBeenCalled()
    expect(editor.onContent).not.toHaveBeenCalled()
  })

  it('safely ignores navigation when the selected document has no editor', () => {
    const editor = mountSourceEditor({
      files: [],
      modelValue: 999,
    })

    expect(() => editor.instance.focusFile(999)).not.toThrow()
    expect(() => editor.instance.selectRange(999, 0, 5)).not.toThrow()
    expect(editor.onContent).not.toHaveBeenCalled()
    expect(editor.onSelect).not.toHaveBeenCalled()
  })

  it('defaults to editable documents without line wrapping', () => {
    const editor = mountSourceEditor()

    for (const file of files) {
      const view = editor.view(file.label)

      expect(view.state.facet(EditorState.readOnly)).toBe(false)
      expect(view.contentDOM.getAttribute('aria-readonly')).toBe('false')
      expect(view.contentDOM.classList.contains('cm-lineWrapping')).toBe(false)
    }
  })

  it('forwards read-only and wrapping settings to all document editors', async () => {
    const editor = mountSourceEditor({
      readOnly: true,
      wrap: true,
    })

    for (const file of files) {
      const view = editor.view(file.label)

      expect(view.state.facet(EditorState.readOnly)).toBe(true)
      expect(view.contentDOM.getAttribute('contenteditable')).toBe('false')
      expect(view.contentDOM.classList.contains('cm-lineWrapping')).toBe(true)
    }

    editor.currentProps.value = {
      ...editor.currentProps.value,
      readOnly: false,
      wrap: false,
    }

    await nextTick()

    for (const file of files) {
      const view = editor.view(file.label)

      expect(view.state.facet(EditorState.readOnly)).toBe(false)
      expect(view.contentDOM.getAttribute('contenteditable')).toBe('true')
      expect(view.contentDOM.classList.contains('cm-lineWrapping')).toBe(false)
    }

    expect(editor.onContent).not.toHaveBeenCalled()
  })

  it('supports source navigation in read-only documents', () => {
    const editor = mountSourceEditor({
      modelValue: 2,
      readOnly: true,
    })

    const view = editor.view('styles.css')

    editor.instance.selectRange(2, 0, 5)

    expect(view.state.selection.main).toMatchObject({
      from: 0,
      to: 5,
    })

    expect(document.activeElement).toBe(view.contentDOM)
    expect(view.state.facet(EditorState.readOnly)).toBe(true)
    expect(editor.onContent).not.toHaveBeenCalled()
  })

  it('renders an empty state without open files', () => {
    const editor = mountSourceEditor({
      files: [],
      modelValue: null,
    })

    expect(editor.get('h3').textContent?.trim()).toBe('No open files')

    expect(editor.container.textContent).toContain(
      'Select a file from the workspace to begin editing.',
    )

    expect(editor.container.querySelector('[role="tablist"]')).toBeNull()
    expect(editor.container.querySelector('.cm-editor')).toBeNull()
    expect(editor.container.querySelector('button')).toBeNull()
  })

  it('caps the empty state heading at level six', () => {
    const editor = mountSourceEditor({
      files: [],
      modelValue: null,
      level: 6,
    })

    expect(
      Array.from(editor.container.querySelectorAll('h6')).map((heading) =>
        heading.textContent?.trim(),
      ),
    ).toEqual(['Source editor', 'No open files'])
  })

  it('forwards consumer-provided header actions', () => {
    const editor = mountSourceEditor({}, { actions: true })

    const button = editor.get<HTMLButtonElement>('.ui-panel-header button')

    expect(button.textContent).toBe('Open example')

    button.click()

    expect(editor.onAction).toHaveBeenCalledTimes(1)
    expect(editor.onSelect).not.toHaveBeenCalled()
  })

  it('forwards consumer-provided empty state actions', () => {
    const editor = mountSourceEditor({ files: [], modelValue: null }, { emptyActions: true })

    const button = editor.get<HTMLButtonElement>('.ui-empty-state button')

    expect(button.textContent).toBe('Open file')

    button.click()

    expect(editor.onEmptyAction).toHaveBeenCalledTimes(1)
    expect(editor.onSelect).not.toHaveBeenCalled()
  })

  it('focuses an available empty state action after closing the final tab', async () => {
    const editor = mountSourceEditor({ files: files.slice(0, 1) }, { emptyActions: true })

    const tab = editor.tab('index.html')
    tab.focus()

    expect(document.activeElement).toBe(tab)

    tab.dispatchEvent(
      new KeyboardEvent('keydown', {
        key: 'Delete',
        bubbles: true,
        cancelable: true,
      }),
    )

    expect(editor.onClose).toHaveBeenCalledExactlyOnceWith(1)

    editor.currentProps.value = {
      ...editor.currentProps.value,
      files: [],
      modelValue: null,
    }

    await nextTick()
    await nextTick()

    expect(tab.isConnected).toBe(false)
    expect(document.activeElement).toBe(editor.get('.ui-empty-state button'))
    expect(editor.onEmptyAction).not.toHaveBeenCalled()
    expect(editor.onSelect).not.toHaveBeenCalled()
  })

  it('focuses the empty state container when the final tab closes without actions', async () => {
    const editor = mountSourceEditor({
      files: files.slice(0, 1),
    })

    const tab = editor.tab('index.html')
    tab.focus()

    tab.dispatchEvent(
      new KeyboardEvent('keydown', {
        key: 'Delete',
        bubbles: true,
        cancelable: true,
      }),
    )

    expect(editor.onClose).toHaveBeenCalledExactlyOnceWith(1)

    editor.currentProps.value = {
      ...editor.currentProps.value,
      files: [],
      modelValue: null,
    }

    await nextTick()
    await nextTick()

    const empty = editor.get('.ui-file-tabs__empty')

    expect(tab.isConnected).toBe(false)
    expect(empty.getAttribute('tabindex')).toBe('-1')
    expect(document.activeElement).toBe(empty)
    expect(editor.onSelect).not.toHaveBeenCalled()
  })

  it('preserves unrelated focus when the final close request completes later', async () => {
    const editor = mountSourceEditor(
      { files: files.slice(0, 1) },
      { actions: true, emptyActions: true },
    )

    const tab = editor.tab('index.html')
    tab.focus()

    tab.dispatchEvent(
      new KeyboardEvent('keydown', {
        key: 'Delete',
        bubbles: true,
        cancelable: true,
      }),
    )

    expect(editor.onClose).toHaveBeenCalledExactlyOnceWith(1)

    const action = editor.get('.ui-panel-header button')
    action.focus()

    editor.currentProps.value = {
      ...editor.currentProps.value,
      files: [],
      modelValue: null,
    }

    await nextTick()
    await nextTick()

    expect(tab.isConnected).toBe(false)
    expect(document.activeElement).toBe(action)
  })

  it('does not automatically focus an initially empty editor', async () => {
    const previousFocus = document.activeElement

    const editor = mountSourceEditor({ files: [], modelValue: null }, { emptyActions: true })

    await nextTick()
    await nextTick()

    expect(editor.get('.ui-empty-state button')).toBeTruthy()
    expect(document.activeElement).toBe(previousFocus)
  })

  it('preserves header action focus when all documents are removed externally', async () => {
    const editor = mountSourceEditor({}, { actions: true, emptyActions: true })

    const action = editor.get('.ui-panel-header button')
    action.focus()

    editor.currentProps.value = {
      ...editor.currentProps.value,
      files: [],
      modelValue: null,
    }

    await nextTick()
    await nextTick()

    expect(editor.tabs()).toHaveLength(0)
    expect(document.activeElement).toBe(action)
    expect(editor.onClose).not.toHaveBeenCalled()
    expect(editor.onSelect).not.toHaveBeenCalled()
  })

  it('transitions between populated and empty workspaces', async () => {
    const editor = mountSourceEditor()

    editor.currentProps.value = {
      ...editor.currentProps.value,
      files: [],
      modelValue: null,
    }

    await nextTick()

    expect(editor.container.querySelector('.cm-editor')).toBeNull()
    expect(editor.get('h3').textContent?.trim()).toBe('No open files')

    editor.currentProps.value = {
      ...editor.currentProps.value,
      files,
      modelValue: 3,
    }

    await nextTick()

    expect(editor.container.querySelector('.ui-empty-state')).toBeNull()
    expect(editor.panel('notes.txt').hidden).toBe(false)
    expect(editor.view('notes.txt').state.doc.toString()).toBe('Workspace notes')

    expect(editor.onSelect).not.toHaveBeenCalled()
    expect(editor.onContent).not.toHaveBeenCalled()
  })
})
