import { EditorView } from '@codemirror/view'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { createApp, h, nextTick, ref, type App } from 'vue'
import UiCodeEditor from '../../src/molecules/code-editor/UiCodeEditor.vue'
import UiSourceEditor from '../../src/organisms/source-editor/UiSourceEditor.vue'

let app: App | undefined
let host: HTMLDivElement | undefined

function mount(render: () => ReturnType<typeof h>): EditorView {
  host = document.createElement('div')
  document.body.append(host)

  app = createApp({ render })
  app.mount(host)

  const element = host.querySelector<HTMLElement>('.cm-editor')
  const editor = element ? EditorView.findFromDOM(element) : null

  if (!editor) {
    throw new Error('Expected mounted CodeMirror editor')
  }

  return editor
}

afterEach(() => {
  app?.unmount()
  host?.remove()
  app = undefined
  host = undefined
})

describe('Source editor selection evidence', () => {
  it('reports cursor movement without changing document content', () => {
    const selection = vi.fn()
    const content = vi.fn()

    const editor = mount(() =>
      h(UiCodeEditor, {
        modelValue: '.card {}',
        label: 'card.css',
        onSelectionChange: selection,
        'onUpdate:modelValue': content,
      }),
    )

    editor.dispatch({ selection: { anchor: 3 } })

    expect(selection).toHaveBeenLastCalledWith({
      anchor: 3,
      head: 3,
      content: '.card {}',
      userInitiated: false,
    })

    expect(content).not.toHaveBeenCalled()
  })

  it.each(['select.pointer', 'select.keyboard'])(
    'reports user-initiated selection for %s',
    (userEvent) => {
      const selection = vi.fn()
      const content = vi.fn()

      const editor = mount(() =>
        h(UiCodeEditor, {
          modelValue: '.card {}',
          label: 'card.css',
          onSelectionChange: selection,
          'onUpdate:modelValue': content,
        }),
      )

      editor.dispatch({
        selection: { anchor: 2, head: 5 },
        userEvent,
      })

      expect(selection).toHaveBeenLastCalledWith({
        anchor: 2,
        head: 5,
        content: '.card {}',
        userInitiated: true,
      })

      expect(content).not.toHaveBeenCalled()
    },
  )

  it('preserves original offsets for CRLF documents', () => {
    const selection = vi.fn()
    const content = 'one\r\ntwo\r\nthree'

    const editor = mount(() =>
      h(UiCodeEditor, {
        modelValue: content,
        label: 'source.css',
        onSelectionChange: selection,
      }),
    )

    editor.dispatch({
      selection: { anchor: 4, head: 8 },
    })

    expect(selection).toHaveBeenLastCalledWith({
      anchor: 5,
      head: 10,
      content,
      userInitiated: false,
    })
  })

  it('reports selection against the updated document revision', () => {
    const selection = vi.fn()
    const content = ref('abc')

    const editor = mount(() =>
      h(UiCodeEditor, {
        modelValue: content.value,
        label: 'source.css',
        onSelectionChange: selection,
        'onUpdate:modelValue': (value: string) => {
          content.value = value
        },
      }),
    )

    editor.dispatch({
      changes: { from: 0, insert: 'x' },
      selection: { anchor: 1 },
    })

    expect(content.value).toBe('xabc')

    expect(selection).toHaveBeenLastCalledWith({
      anchor: 1,
      head: 1,
      content: 'xabc',
      userInitiated: false,
    })
  })

  it('does not publish selection evidence for external document updates', async () => {
    const selection = vi.fn()
    const content = ref('abc')

    mount(() =>
      h(UiCodeEditor, {
        modelValue: content.value,
        label: 'source.css',
        onSelectionChange: selection,
      }),
    )

    selection.mockClear()
    content.value = 'replacement'

    await nextTick()

    expect(selection).not.toHaveBeenCalled()
  })

  it('forwards selection with the active source file identity', () => {
    const selection = vi.fn()

    const editor = mount(() =>
      h(UiSourceEditor, {
        files: [
          {
            id: 7,
            label: 'card.css',
            content: '.card {}',
            language: 'css',
          },
        ],
        modelValue: 7,
        heading: 'Source editor',
        level: 2,
        onSelectionChange: selection,
      }),
    )

    editor.dispatch({ selection: { anchor: 2 } })

    expect(selection).toHaveBeenLastCalledWith(7, {
      anchor: 2,
      head: 2,
      content: '.card {}',
      userInitiated: false,
    })

    editor.dispatch({
      selection: { anchor: 4 },
      userEvent: 'select.pointer',
    })

    expect(selection).toHaveBeenLastCalledWith(7, {
      anchor: 4,
      head: 4,
      content: '.card {}',
      userInitiated: true,
    })
  })
})
