import { redo, undo } from '@codemirror/commands'
import { cssLanguage } from '@codemirror/lang-css'
import { htmlLanguage } from '@codemirror/lang-html'
import { EditorState } from '@codemirror/state'
import { EditorView } from '@codemirror/view'
import { describe, expect, it, vi } from 'vitest'
import { createApp, h, nextTick, reactive, shallowRef } from 'vue'
import { UiCodeEditor, type UiCodeEditorLanguage } from '../../src/editor.js'

function mountEditor() {
  const container = document.createElement('div')
  const onUpdate = vi.fn<(value: string) => void>()

  const props = reactive<{
    modelValue: string
    label: string
    language: UiCodeEditorLanguage
    readOnly: boolean
    wrap: boolean
    fill?: boolean
  }>({
    modelValue: 'body {}',
    label: 'CSS source',
    language: 'css',
    readOnly: false,
    wrap: false,
  })

  const editorRef = shallowRef<InstanceType<typeof UiCodeEditor>>()

  const app = createApp({
    render: () =>
      h(UiCodeEditor, {
        ...props,
        ref: editorRef,

        'onUpdate:modelValue': onUpdate,
      }),
  })

  document.body.append(container)
  app.mount(container)

  const editor = container.querySelector<HTMLElement>('.cm-editor')
  const view = editor ? EditorView.findFromDOM(editor) : null

  const instance = editorRef.value

  if (!view || !instance) {
    app.unmount()
    container.remove()
    throw new Error('Editor was not rendered.')
  }

  function unmount(): void {
    app.unmount()
    container.remove()
  }

  return { container, props, view, instance, onUpdate, unmount }
}

describe('UiCodeEditor', () => {
  it('fills its container on demand without recreating the editor', async () => {
    const { container, props, view, onUpdate, unmount } = mountEditor()

    try {
      const host = container.querySelector('.ui-code-editor')

      expect(host?.classList.contains('ui-code-editor--fill')).toBe(false)

      props.fill = true
      await nextTick()

      expect(host?.classList.contains('ui-code-editor--fill')).toBe(true)
      expect(container.querySelector('.cm-editor')).toBe(view.dom)
      expect(view.state.doc.toString()).toBe('body {}')

      props.fill = false
      await nextTick()

      expect(host?.classList.contains('ui-code-editor--fill')).toBe(false)
      expect(container.querySelector('.cm-editor')).toBe(view.dom)
      expect(onUpdate).not.toHaveBeenCalled()
    } finally {
      unmount()
    }
  })

  it('focuses the editor programmatically without changing source or selection', () => {
    const { instance, view, onUpdate, unmount } = mountEditor()

    try {
      const selection = view.state.selection

      expect(view.hasFocus).toBe(false)

      instance.focus()

      expect(view.hasFocus).toBe(true)
      expect(document.activeElement).toBe(view.contentDOM)
      expect(view.state.selection).toEqual(selection)
      expect(view.state.doc.toString()).toBe('body {}')
      expect(onUpdate).not.toHaveBeenCalled()
      expect(undo(view)).toBe(false)
    } finally {
      unmount()
    }
  })

  it('selects source without editing it or adding undo history', () => {
    const { instance, view, onUpdate, unmount } = mountEditor()

    try {
      instance.selectRange(0, 4)

      expect(view.hasFocus).toBe(true)
      expect(view.state.selection.main).toMatchObject({ from: 0, to: 4 })
      expect(view.state.doc.toString()).toBe('body {}')
      expect(onUpdate).not.toHaveBeenCalled()
      expect(undo(view)).toBe(false)

      instance.selectRange(7, 7)

      expect(view.state.selection.main).toMatchObject({ from: 7, to: 7 })
    } finally {
      unmount()
    }
  })

  it('maps UTF-16 offsets across CRLF breaks in read-only source', async () => {
    const { instance, props, view, onUpdate, unmount } = mountEditor()

    try {
      props.readOnly = true
      props.modelValue = '/* \u{1F3A8} */\r\nbody {\r\n  color: purple;\r\n}'

      await nextTick()

      instance.selectRange(props.modelValue.indexOf('color'), props.modelValue.indexOf('}'))

      const { from, to } = view.state.selection.main

      expect(view.state.sliceDoc(from, to)).toBe('color: purple;\n')
      expect(onUpdate).not.toHaveBeenCalled()
    } finally {
      unmount()
    }
  })

  it('ignores invalid ranges and unsynchronized edits without moving focus', async () => {
    const { instance, props, view, unmount } = mountEditor()

    try {
      props.modelValue = 'body\r\n{}'

      await nextTick()

      const selection = view.state.selection

      instance.selectRange(-1, 2)
      instance.selectRange(3, 2)
      instance.selectRange(0, 9)
      instance.selectRange(0.5, 2)
      instance.selectRange(0, 5)

      expect(view.state.selection).toEqual(selection)
      expect(view.hasFocus).toBe(false)

      view.dispatch({
        changes: { from: 0, to: 4, insert: 'main' },
      })

      const afterEdit = view.state.selection

      instance.selectRange(0, 4)

      expect(view.state.selection).toEqual(afterEdit)
      expect(view.hasFocus).toBe(false)
    } finally {
      unmount()
    }
  })

  it('renders the supplied source with an accessible name and line numbers', () => {
    const { container, view, unmount } = mountEditor()

    try {
      expect(view.state.doc.toString()).toBe('body {}')
      expect(view.contentDOM.getAttribute('role')).toBe('textbox')
      expect(view.contentDOM.getAttribute('aria-label')).toBe('CSS source')
      expect(view.contentDOM.getAttribute('aria-multiline')).toBe('true')
      expect(container.querySelector('.cm-lineNumbers')).not.toBeNull()
    } finally {
      unmount()
    }
  })

  it('emits document changes and supports undo and redo', () => {
    const { view, onUpdate, unmount } = mountEditor()

    try {
      view.dispatch({
        changes: {
          from: 6,
          insert: ' color: red; ',
        },
      })

      expect(onUpdate).toHaveBeenLastCalledWith('body { color: red; }')

      expect(undo(view)).toBe(true)
      expect(onUpdate).toHaveBeenLastCalledWith('body {}')

      expect(redo(view)).toBe(true)
      expect(onUpdate).toHaveBeenLastCalledWith('body { color: red; }')
    } finally {
      unmount()
    }
  })

  it('synchronizes external source changes without emitting them again', async () => {
    const { props, view, onUpdate, unmount } = mountEditor()

    try {
      props.modelValue = '.button {}'
      await nextTick()

      expect(view.state.doc.toString()).toBe('.button {}')
      expect(onUpdate).not.toHaveBeenCalled()

      props.modelValue = '.button {}\r\n'
      await nextTick()

      expect(view.state.doc.toString()).toBe('.button {}\n')

      props.modelValue = '.button {}\n'
      await nextTick()

      expect(onUpdate).not.toHaveBeenCalled()
    } finally {
      unmount()
    }
  })

  it('changes languages without recreating the editor', async () => {
    const { props, view, unmount } = mountEditor()

    try {
      await vi.waitFor(() => {
        expect(cssLanguage.isActiveAt(view.state, 0)).toBe(true)
      })

      props.language = 'html'
      await nextTick()

      await vi.waitFor(() => {
        expect(htmlLanguage.isActiveAt(view.state, 0)).toBe(true)
      })
      expect(view.state.doc.toString()).toBe('body {}')

      props.language = 'text'
      await nextTick()

      expect(htmlLanguage.isActiveAt(view.state, 0)).toBe(false)
      expect(cssLanguage.isActiveAt(view.state, 0)).toBe(false)
    } finally {
      unmount()
    }
  })

  it('updates accessibility, editability and wrapping settings', async () => {
    const { props, view, unmount } = mountEditor()

    try {
      props.label = 'Read-only source'
      props.readOnly = true
      props.wrap = true

      await nextTick()

      expect(view.state.facet(EditorState.readOnly)).toBe(true)
      expect(view.contentDOM.getAttribute('contenteditable')).toBe('false')
      expect(view.contentDOM.getAttribute('aria-readonly')).toBe('true')
      expect(view.contentDOM.getAttribute('aria-label')).toBe('Read-only source')
      expect(view.contentDOM.classList.contains('cm-lineWrapping')).toBe(true)

      props.readOnly = false
      props.wrap = false

      await nextTick()

      expect(view.state.facet(EditorState.readOnly)).toBe(false)
      expect(view.contentDOM.getAttribute('contenteditable')).toBe('true')
      expect(view.contentDOM.classList.contains('cm-lineWrapping')).toBe(false)
    } finally {
      unmount()
    }
  })
})
