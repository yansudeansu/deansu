import { undo } from '@codemirror/commands'
import { css, cssLanguage } from '@codemirror/lang-css'
import { html, htmlLanguage } from '@codemirror/lang-html'
import { language } from '@codemirror/language'
import type { Extension } from '@codemirror/state'
import { EditorView } from '@codemirror/view'
import { describe, expect, it, onTestFinished, vi } from 'vitest'
import { createApp, h, nextTick, reactive } from 'vue'
import { UiCodeEditor, type UiCodeEditorLanguage } from '../../src/editor.js'
import { loadEditorLanguage } from '../../src/molecules/code-editor/languages.js'

vi.mock('../../src/molecules/code-editor/languages.js', () => ({
  loadEditorLanguage: vi.fn(),
}))

function deferredLanguage() {
  let resolve!: (extension: Extension) => void
  let reject!: (reason: Error) => void

  const promise = new Promise<Extension>((resolvePromise, rejectPromise) => {
    resolve = resolvePromise
    reject = rejectPromise
  })

  return { promise, resolve, reject }
}

function mountEditor(initialLanguage: UiCodeEditorLanguage = 'css') {
  const container = document.createElement('div')
  const onUpdate = vi.fn<(value: string) => void>()

  const props = reactive({
    modelValue: 'body {}',
    label: 'Source',
    language: initialLanguage,
  })

  const app = createApp({
    render: () =>
      h(UiCodeEditor, {
        ...props,
        'onUpdate:modelValue': onUpdate,
      }),
  })

  document.body.append(container)
  app.mount(container)

  let mounted = true

  function unmount(): void {
    if (mounted) {
      app.unmount()
      container.remove()
      mounted = false
    }
  }

  onTestFinished(unmount)

  const editor = container.querySelector<HTMLElement>('.cm-editor')
  const view = editor ? EditorView.findFromDOM(editor) : null

  if (!view) {
    throw new Error('Editor was not rendered.')
  }

  return { container, props, view, onUpdate, unmount }
}

describe('UiCodeEditor language loading lifecycle', () => {
  it('ignores a language extension superseded by a newer request', async () => {
    const earlier = deferredLanguage()
    const current = deferredLanguage()

    vi.mocked(loadEditorLanguage)
      .mockReturnValueOnce(earlier.promise)
      .mockReturnValueOnce(current.promise)

    const { container, props, view, onUpdate } = mountEditor()

    expect(loadEditorLanguage).toHaveBeenNthCalledWith(1, 'css')
    expect(view.state.facet(language)).toBeNull()

    view.dispatch({ selection: { anchor: 0, head: 4 } })

    props.language = 'html'
    await nextTick()

    expect(loadEditorLanguage).toHaveBeenNthCalledWith(2, 'html')

    current.resolve(html())
    await current.promise
    await nextTick()

    expect(view.state.facet(language)).toBe(htmlLanguage)

    earlier.resolve(css())
    await earlier.promise
    await nextTick()

    expect(view.state.facet(language)).toBe(htmlLanguage)
    expect(container.querySelector('.cm-editor')).toBe(view.dom)
    expect(view.state.doc.toString()).toBe('body {}')
    expect(view.state.selection.main).toMatchObject({ from: 0, to: 4 })
    expect(onUpdate).not.toHaveBeenCalled()
    expect(undo(view)).toBe(false)
  })

  it('invalidates a pending language request when switching to plain text', async () => {
    const pending = deferredLanguage()

    vi.mocked(loadEditorLanguage).mockReturnValueOnce(pending.promise).mockResolvedValueOnce([])

    const { props, view, onUpdate } = mountEditor()

    props.language = 'text'
    await nextTick()

    expect(loadEditorLanguage).toHaveBeenNthCalledWith(2, 'text')

    pending.resolve(css())
    await pending.promise
    await nextTick()

    expect(view.state.facet(language)).toBeNull()
    expect(view.state.doc.toString()).toBe('body {}')
    expect(onUpdate).not.toHaveBeenCalled()
  })

  it('keeps the source editable when language loading fails', async () => {
    const pending = deferredLanguage()

    vi.mocked(loadEditorLanguage).mockReturnValueOnce(pending.promise)

    const { view, onUpdate } = mountEditor()

    pending.reject(new Error('Language module unavailable'))
    await pending.promise.catch(() => undefined)
    await nextTick()

    expect(view.state.facet(language)).toBeNull()
    expect(view.contentDOM.getAttribute('contenteditable')).toBe('true')
    expect(view.state.doc.toString()).toBe('body {}')
    expect(onUpdate).not.toHaveBeenCalled()

    view.dispatch({
      changes: { from: 0, to: 4, insert: 'main' },
    })

    expect(view.state.doc.toString()).toBe('main {}')
    expect(onUpdate).toHaveBeenLastCalledWith('main {}')

    expect(undo(view)).toBe(true)
    expect(view.state.doc.toString()).toBe('body {}')
  })

  it('recovers from a failed language request without recreating the editor', async () => {
    const failed = deferredLanguage()
    const current = deferredLanguage()

    vi.mocked(loadEditorLanguage)
      .mockReturnValueOnce(failed.promise)
      .mockReturnValueOnce(current.promise)

    const { container, props, view, onUpdate } = mountEditor('html')

    failed.reject(new Error('Language module unavailable'))
    await failed.promise.catch(() => undefined)
    await nextTick()

    expect(view.state.facet(language)).toBeNull()

    props.language = 'css'
    await nextTick()

    expect(loadEditorLanguage).toHaveBeenNthCalledWith(2, 'css')

    current.resolve(css())
    await current.promise
    await nextTick()

    expect(view.state.facet(language)).toBe(cssLanguage)
    expect(container.querySelector('.cm-editor')).toBe(view.dom)
    expect(view.state.doc.toString()).toBe('body {}')
    expect(onUpdate).not.toHaveBeenCalled()
  })

  it('does not dispatch a pending language extension after unmounting', async () => {
    const pending = deferredLanguage()

    vi.mocked(loadEditorLanguage).mockReturnValueOnce(pending.promise)

    const { container, view, onUpdate, unmount } = mountEditor()

    const dispatch = vi.spyOn(view, 'dispatch')
    const destroy = vi.spyOn(view, 'destroy')

    unmount()

    expect(destroy).toHaveBeenCalledTimes(1)
    expect(container.isConnected).toBe(false)

    dispatch.mockClear()

    pending.resolve(css())
    await pending.promise
    await nextTick()

    expect(dispatch).not.toHaveBeenCalled()
    expect(onUpdate).not.toHaveBeenCalled()
  })
})
