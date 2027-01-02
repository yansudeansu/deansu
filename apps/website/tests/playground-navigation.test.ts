import type { ProjectAnalysisUpdate } from '@deansu/core'
import type { UiSourceEditorFile } from '@deansu/ui/editor'
import { afterEach, beforeEach, describe, expect, it, onTestFinished, vi } from 'vitest'
import { createApp, nextTick } from 'vue'
import PlaygroundPage from '../src/pages/PlaygroundPage.vue'
import { createPlaygroundAnalyzer } from '../src/playground/analysis.js'
import {
  collectPlaygroundContextualTargets,
  inspectPlaygroundContextualProperty,
} from '../src/playground/contextual-cascade.js'
import { loadPlaygroundExample, playgroundExampleFrameworks } from '../src/playground/examples.js'
import { usePlaygroundSession } from '../src/playground/session.js'
import { addPlaygroundFile, createPlaygroundWorkspace } from '../src/playground/workspace.js'

vi.mock('../src/playground/analysis.js', async (importOriginal) => {
  const actual = await importOriginal<typeof import('../src/playground/analysis.js')>()

  return {
    ...actual,
    createPlaygroundAnalyzer: vi.fn(actual.createPlaygroundAnalyzer),
  }
})

vi.mock('../src/playground/examples.js', async (importOriginal) => {
  const actual = await importOriginal<typeof import('../src/playground/examples.js')>()

  return {
    ...actual,
    loadPlaygroundExample: vi.fn(actual.loadPlaygroundExample),
  }
})

vi.mock('@deansu/ui/editor', async () => {
  const { defineComponent, h, shallowRef } = await import('vue')

  return {
    UiSourceEditor: defineComponent({
      props: {
        files: {
          type: Array as () => readonly UiSourceEditorFile[],
          required: true,
        },
        modelValue: Number,
      },
      emits: ['update:modelValue', 'update:content', 'close', 'selection-change'],
      setup(props, { expose, emit, slots }) {
        const input = shallowRef<HTMLTextAreaElement>()

        function focusFile(id: number) {
          if (props.modelValue === id) {
            input.value?.focus()
          }
        }

        expose({
          focusFile,
          selectRange(id: number, start: number, end: number) {
            if (props.modelValue === id) {
              focusFile(id)
              input.value?.setSelectionRange(start, end)
            }
          },
        })

        return () => {
          const file = props.files.find(({ id }) => id === props.modelValue)

          return h(
            'div',
            { class: 'test-source-editor' },
            file
              ? [
                  h('textarea', {
                    key: file.id,
                    ref: input,
                    'aria-label': file.label,
                    value: file.content,
                    onInput: () => emit('update:content', file.id, input.value?.value),
                    onSelect: (event: Event) => {
                      const editor = input.value

                      if (editor) {
                        emit('selection-change', file.id, {
                          anchor: editor.selectionStart,
                          head: editor.selectionEnd,
                          content: editor.value,
                          userInitiated:
                            event instanceof CustomEvent && event.detail?.userInitiated === true,
                        })
                      }
                    },
                  }),
                ]
              : slots['empty-actions']?.(),
          )
        }
      },
    }),
  }
})

const session = usePlaygroundSession()

beforeEach(() => {
  vi.useFakeTimers()
  vi.clearAllMocks()
  session.replaceWorkspace(createPlaygroundWorkspace())
})

afterEach(() => {
  vi.useRealTimers()
})

function mountWorkspacePage() {
  const root = document.createElement('div')
  document.body.append(root)

  const app = createApp(PlaygroundPage)
  app.mount(root)

  onTestFinished(() => {
    app.unmount()
    root.remove()
  })

  function get<T extends HTMLElement>(selector: string): T {
    const element = root.querySelector<T>(selector)

    if (!element) {
      throw new Error('Missing ' + selector)
    }

    return element
  }

  async function view(value: string) {
    const option = get<HTMLInputElement>('.ui-inspector-panel input[value="' + value + '"]')

    option.click()
    await nextTick()
    expect(option.checked).toBe(true)
  }

  async function ready() {
    await nextTick()
    await vi.advanceTimersByTimeAsync(200)
    await vi.dynamicImportSettled()
    await nextTick()

    await vi.waitFor(() => {
      expect(get('.ui-inspector-panel__status').textContent?.trim()).toBe('Analysis complete')
    })
  }

  return { root, get, view, ready }
}

it('opens with Preview selected and exposes all five inspector views', async () => {
  const { root, get, view } = mountWorkspacePage()

  expect(
    Array.from(
      root.querySelectorAll<HTMLInputElement>('.ui-inspector-panel input[type="radio"]'),
      ({ value }) => value,
    ),
  ).toEqual(['preview', 'explorer', 'cascade', 'diagnostics', 'graph'])

  expect(get<HTMLInputElement>('input[value="preview"]').checked).toBe(true)
  expect(root.textContent).toContain('Preview is not available yet')
  expect(root.querySelector('iframe')).toBeNull()

  for (const name of ['explorer', 'cascade', 'diagnostics', 'graph']) {
    await view(name)
    expect(root.textContent).toContain('No findings yet')
  }

  await view('preview')
  expect(root.textContent).toContain('Preview is not available yet')
})

it('keeps the source editor available when switching inspector views', async () => {
  session.replaceWorkspace(
    addPlaygroundFile(createPlaygroundWorkspace(), null, 'styles.css', '.card { color: red; }'),
  )

  const { get, view, ready } = mountWorkspacePage()
  await ready()

  const editor = get<HTMLTextAreaElement>('textarea')

  for (const name of ['explorer', 'cascade', 'diagnostics', 'graph', 'preview']) {
    await view(name)
    expect(get('textarea')).toBe(editor)
    expect(editor.value).toBe('.card { color: red; }')
  }
})

it('recovers from an analysis failure after editing a source file', async () => {
  session.createItem('file', null, 'styles.css')

  const actual = createPlaygroundAnalyzer()
  const analyze = vi.fn(actual.analyze).mockRejectedValueOnce(new Error('Analysis failed'))

  vi.mocked(createPlaygroundAnalyzer).mockReturnValueOnce({ analyze })

  const { root, get, view, ready } = mountWorkspacePage()
  await view('explorer')

  await vi.waitFor(() => {
    expect(root.textContent).toContain('Analysis unavailable')
  })

  const editor = get<HTMLTextAreaElement>('textarea')
  editor.value = '.recovered { color: green; }'
  editor.dispatchEvent(new Event('input', { bubbles: true }))

  await ready()

  expect(root.textContent).toContain('.recovered')
  expect(root.textContent).not.toContain('Analysis unavailable')
  expect(analyze).toHaveBeenCalledTimes(2)
})

it.each(['updated', 'rejected'] as const)(
  'ignores an earlier analysis that settles as %s',
  async (outcome) => {
    session.replaceWorkspace(
      addPlaygroundFile(
        createPlaygroundWorkspace(),
        null,
        'styles.css',
        '.outdated { color: red; }',
      ),
    )

    const actual = createPlaygroundAnalyzer()
    const previous = await actual.analyze(session.workspace.value)

    expect(previous.kind).toBe('updated')

    let settle: (() => void) | undefined

    const pending = new Promise<ProjectAnalysisUpdate>((resolve, reject) => {
      settle = () => {
        if (outcome === 'updated') {
          resolve(previous)
        } else {
          reject(new Error('Outdated analysis failed'))
        }
      }
    })

    const analyze = vi.fn(actual.analyze).mockReturnValueOnce(pending)

    vi.mocked(createPlaygroundAnalyzer).mockReturnValueOnce({ analyze })

    const { root, get, view, ready } = mountWorkspacePage()
    await view('explorer')

    await vi.waitFor(() => {
      expect(analyze).toHaveBeenCalledTimes(1)
    })

    const editor = get<HTMLTextAreaElement>('textarea')
    editor.value = '.fresh { color: green; }'
    editor.dispatchEvent(new Event('input', { bubbles: true }))

    await nextTick()

    expect(get('.ui-inspector-panel__content').getAttribute('aria-busy')).toBe('true')

    await ready()

    expect(root.textContent).toContain('.fresh')

    if (!settle) {
      throw new Error('Missing deferred analysis')
    }

    settle()
    await pending.catch(() => undefined)
    await nextTick()

    expect(root.textContent).toContain('.fresh')
    expect(root.textContent).not.toContain('.outdated')
    expect(root.textContent).not.toContain('Analysis unavailable')
    expect(get('.ui-inspector-panel__content').getAttribute('aria-busy')).toBe('false')
    expect(analyze).toHaveBeenCalledTimes(2)
  },
)

it('immediately invalidates previous findings when source content changes', async () => {
  session.replaceWorkspace(
    addPlaygroundFile(createPlaygroundWorkspace(), null, 'styles.css', '.previous { color: red; }'),
  )

  const { root, get, view, ready } = mountWorkspacePage()
  await view('explorer')
  await ready()

  expect(root.textContent).toContain('.previous')

  const editor = get<HTMLTextAreaElement>('textarea')
  editor.value = '.current { color: blue; }'
  editor.dispatchEvent(new Event('input', { bubbles: true }))

  await nextTick()

  expect(root.textContent).not.toContain('.previous')
  expect(get('.ui-inspector-panel__content').getAttribute('aria-busy')).toBe('true')

  await ready()

  expect(root.textContent).toContain('.current')
  expect(root.textContent).not.toContain('.previous')
})

it('navigates to original source ranges from all four analysis views', async () => {
  const html = [
    '<!doctype html>',
    '<html lang="en">',
    '<head><title>Card</title><link rel="stylesheet" href="./styles.css"></head>',
    '<body>',
    '<article class="card">Hello world</article>',
    '</body>',
    '</html>',
  ].join('\n')

  const css = '.card { color: var(--missing); }'

  let workspace = createPlaygroundWorkspace()
  workspace = addPlaygroundFile(workspace, null, 'index.html', html)
  workspace = addPlaygroundFile(workspace, null, 'styles.css', css)

  session.replaceWorkspace(workspace)

  const { root, get, view, ready } = mountWorkspacePage()
  await ready()

  async function jump(filename: string, scope: string, line?: number) {
    const source = Array.from(
      root.querySelectorAll<HTMLButtonElement>(scope + ' button.ui-source-location'),
    ).find((button) =>
      button
        .querySelector('.ui-source-location__label')
        ?.textContent?.trim()
        .startsWith(filename + ':' + (line === undefined ? '' : `${line}:`)),
    )

    if (!source) {
      throw new Error('Missing source location for ' + filename)
    }

    expect(source.disabled).toBe(false)

    const previousEditor = get<HTMLTextAreaElement>('textarea')
    previousEditor.setSelectionRange(0, 0)
    source.focus()
    source.click()

    await vi.waitFor(() => {
      const editor = get<HTMLTextAreaElement>('textarea')
      expect(editor.getAttribute('aria-label')).toBe(filename)
      expect(document.activeElement).toBe(editor)
      expect(editor.selectionEnd).toBeGreaterThan(editor.selectionStart)
    })

    const editor = get<HTMLTextAreaElement>('textarea')

    expect(session.activeFile.value?.name).toBe(filename)

    return editor.value.slice(editor.selectionStart, editor.selectionEnd)
  }

  expect(session.editorFiles.value).toHaveLength(1)

  const originalWorkspace = session.workspace.value

  await view('explorer')

  expect(await jump('styles.css', '.ui-findings-explorer')).toContain('card')

  expect(session.editorFiles.value).toHaveLength(2)

  expect(await jump('index.html', '.ui-findings-explorer', 3)).toContain('./styles.css')
  expect(await jump('index.html', '.ui-findings-explorer', 5)).toContain('card')

  await view('cascade')

  expect(await jump('index.html', '.ui-cascade-inspector__target')).toContain('article')

  expect(await jump('styles.css', '.ui-cascade-inspector__rows')).toContain('color')

  await view('diagnostics')

  expect(root.textContent).toContain('Potentially unresolved custom property: --missing')

  expect(await jump('styles.css', '.ui-diagnostic-item')).toContain('--missing')

  await view('graph')

  get('[data-node-id][aria-label=".card Class definition"]').click()
  await nextTick()

  expect(await jump('styles.css', '[aria-label="Graph relationships"]')).toContain('card')

  expect(session.editorFiles.value).toHaveLength(2)
  expect(session.workspace.value).toBe(originalWorkspace)
  expect(session.workspace.value.applicationEntryId).toBeUndefined()
  expect(session.workspace.value.moduleStylesheetProfile).toBeUndefined()
})

it.each(['explorer', 'graph'] as const)(
  'navigates to original Angular component references from the %s',
  async (inspector) => {
    const componentContent = `
      import { Component } from '@angular/core'

      @Component({ template: '<app-inline />' })
      class InlineComponent {}

      @Component({ templateUrl: './shared.html' })
      class FirstComponent {}

      @Component({ templateUrl: './shared.html' })
      class SecondComponent {}
    `

    const templateContent = '<app-child />'

    let workspace = createPlaygroundWorkspace()
    workspace = addPlaygroundFile(workspace, null, 'components.ts', componentContent)
    workspace = addPlaygroundFile(workspace, null, 'shared.html', templateContent)

    session.replaceWorkspace(workspace)

    const { get, view, ready } = mountWorkspacePage()
    const original = session.workspace.value

    await view(inspector)
    await ready()

    async function jump(filename: string, name: string) {
      let scope: HTMLElement

      if (inspector === 'graph') {
        get('[data-node-id][aria-label="' + name + ' Authored component reference"]').click()

        await nextTick()

        scope = get('[aria-label="Graph relationships"]')
      } else {
        scope = get('.ui-findings-explorer')
      }

      const sources = Array.from(
        scope.querySelectorAll<HTMLButtonElement>('button.ui-source-location'),
      ).filter((button) =>
        button
          .querySelector('.ui-source-location__label')
          ?.textContent?.trim()
          .startsWith(filename + ':'),
      )

      expect(sources.length).toBeGreaterThan(0)

      const expected = inspector === 'graph' ? name : '<' + name + ' />'

      const content = filename === 'components.ts' ? componentContent : templateContent

      const start = content.indexOf(expected)
      const end = start + expected.length

      expect(start).toBeGreaterThanOrEqual(0)

      let matched = false

      for (const source of sources) {
        expect(source.disabled).toBe(false)

        get<HTMLTextAreaElement>('textarea').setSelectionRange(0, 0)
        source.focus()
        source.click()

        await vi.waitFor(() => {
          const editor = get<HTMLTextAreaElement>('textarea')

          expect(editor.getAttribute('aria-label')).toBe(filename)
          expect(document.activeElement).toBe(editor)
          expect(editor.selectionEnd).toBeGreaterThan(editor.selectionStart)
        })

        const editor = get<HTMLTextAreaElement>('textarea')

        if (editor.selectionStart === start && editor.selectionEnd === end) {
          expect(editor.value.slice(start, end)).toBe(expected)
          matched = true
          break
        }
      }

      expect(matched).toBe(true)
      expect(session.activeFile.value?.name).toBe(filename)
      expect(session.workspace.value).toBe(original)
    }

    await jump('shared.html', 'app-child')
    await jump('components.ts', 'app-inline')
    await jump('shared.html', 'app-child')

    expect(session.editorFiles.value).toHaveLength(2)
    expect(get<HTMLInputElement>('input[value="' + inspector + '"]').checked).toBe(true)
  },
)

it('creates, renames and deletes workspace items through dialogs', async () => {
  const { get } = mountWorkspacePage()

  async function action(label: string) {
    get<HTMLButtonElement>('.ui-file-explorer button[aria-label="' + label + '"]').click()

    await nextTick()

    expect(get<HTMLDialogElement>('dialog').open).toBe(true)
  }

  async function confirm(label: string) {
    const button = Array.from(get('dialog').querySelectorAll<HTMLButtonElement>('button')).find(
      (item) => item.textContent?.trim() === label,
    )

    if (!button) {
      throw new Error('Missing dialog action: ' + label)
    }

    button.click()
    await nextTick()
  }

  async function name(value: string) {
    const input = get<HTMLInputElement>('dialog input[aria-label="Item name"]')
    input.value = value
    input.dispatchEvent(new Event('input', { bubbles: true }))
    await nextTick()
    await confirm('Save')
  }

  await action('New folder')
  await name('src')

  expect(get<HTMLDialogElement>('dialog').open).toBe(false)

  await action('New file')
  await name('card.css')

  const file = session.activeFile.value

  if (!file) {
    throw new Error('Expected newly created file')
  }

  expect(file.uri).toBe('playground:///src/card.css')

  const editor = get<HTMLTextAreaElement>('textarea')
  editor.value = '.card { color: red; }'
  editor.dispatchEvent(new Event('input', { bubbles: true }))

  await nextTick()

  await action('Rename selected item')
  await name('styles.css')

  expect(session.activeFile.value?.id).toBe(file.id)
  expect(session.activeFile.value?.uri).toBe('playground:///src/styles.css')
  expect(get<HTMLTextAreaElement>('textarea').value).toBe('.card { color: red; }')

  await action('Delete selected item')
  await confirm('Cancel')

  expect(session.activeFile.value?.id).toBe(file.id)

  await action('Delete selected item')
  await confirm('Delete item')

  expect(session.files.value).toHaveLength(0)
  expect(session.active.value).toBeNull()
  expect(session.workspace.value.items).toHaveLength(1)
  expect(get<HTMLDialogElement>('dialog').open).toBe(false)
})

it('preserves the workspace when reset is cancelled and clears it when confirmed', async () => {
  session.replaceWorkspace(
    addPlaygroundFile(createPlaygroundWorkspace(), null, 'styles.css', '.card { color: red; }'),
  )

  const { root, get, view, ready } = mountWorkspacePage()
  await view('explorer')
  await ready()

  async function clickButton(scope: HTMLElement, label: string) {
    const button = Array.from(scope.querySelectorAll<HTMLButtonElement>('button')).find(
      (item) => item.textContent?.trim() === label,
    )

    if (!button) {
      throw new Error('Missing button: ' + label)
    }

    button.click()
    await nextTick()
  }

  const original = session.workspace.value

  await clickButton(root, 'New workspace')
  expect(get<HTMLDialogElement>('dialog').open).toBe(true)

  await clickButton(get('dialog'), 'Cancel')

  expect(session.workspace.value).toBe(original)
  expect(get<HTMLInputElement>('input[value="explorer"]').checked).toBe(true)

  await clickButton(root, 'New workspace')
  await clickButton(get('dialog'), 'New workspace')

  expect(session.workspace.value.items).toHaveLength(0)
  expect(session.editorFiles.value).toHaveLength(0)
  expect(get<HTMLInputElement>('input[value="preview"]').checked).toBe(true)
  expect(get<HTMLDialogElement>('dialog').open).toBe(false)
})

async function clickWorkspaceButton(scope: HTMLElement, label: string) {
  const button = Array.from(scope.querySelectorAll<HTMLButtonElement>('button')).find(
    (item) => item.textContent?.trim() === label,
  )

  if (!button) {
    throw new Error('Missing button: ' + label)
  }

  button.click()
  await nextTick()
}

async function enterWorkspaceItemName(dialog: HTMLElement, value: string) {
  const input = dialog.querySelector<HTMLInputElement>('input[aria-label="Item name"]')

  if (!input) {
    throw new Error('Missing workspace item name input')
  }

  input.value = value
  input.dispatchEvent(new Event('input', { bubbles: true }))
  await nextTick()
}

it('does not request confirmation when resetting an empty workspace', async () => {
  const { root, get } = mountWorkspacePage()
  const original = session.workspace.value
  const revision = session.editorRevision.value

  await clickWorkspaceButton(root, 'New workspace')

  expect(get<HTMLDialogElement>('dialog').open).toBe(false)
  expect(session.workspace.value).toBe(original)
  expect(session.editorRevision.value).toBe(revision)
})

it('creates a root file through the empty source editor', async () => {
  const { get } = mountWorkspacePage()

  await clickWorkspaceButton(get('.test-source-editor'), 'New file')

  const dialog = get<HTMLDialogElement>('dialog')

  expect(dialog.open).toBe(true)
  expect(dialog.textContent).toContain('New file')
  expect(dialog.textContent).not.toContain('Create at workspace root instead')

  await enterWorkspaceItemName(dialog, 'index.html')
  await clickWorkspaceButton(dialog, 'Save')

  expect(dialog.open).toBe(false)
  expect(session.activeFile.value?.uri).toBe('playground:///index.html')
  expect(get<HTMLTextAreaElement>('textarea').getAttribute('aria-label')).toBe('index.html')
})

it.each(['file', 'folder'] as const)(
  'allows creating a %s at the workspace root instead of the selected folder',
  async (kind) => {
    session.createItem('folder', null, 'src')

    const { get } = mountWorkspacePage()

    get<HTMLButtonElement>('.ui-file-explorer button[aria-label="New ' + kind + '"]').click()

    await nextTick()

    const dialog = get<HTMLDialogElement>('dialog')
    const name = kind === 'file' ? 'styles.css' : 'assets'

    expect(dialog.open).toBe(true)
    expect(dialog.textContent).toContain('Create at workspace root instead')

    await enterWorkspaceItemName(dialog, name)
    await clickWorkspaceButton(dialog, 'Create at workspace root instead')

    expect(dialog.textContent).not.toContain('Create at workspace root instead')
    expect(get<HTMLInputElement>('dialog input[aria-label="Item name"]').value).toBe(name)

    await clickWorkspaceButton(dialog, 'Save')

    expect(dialog.open).toBe(false)
    expect(session.nodes.value).toHaveLength(2)
    expect(session.nodes.value.map((node) => node.label)).toContain(name)
    expect(session.nodes.value.map((node) => node.label)).toContain('src')

    if (kind === 'file') {
      expect(session.activeFile.value?.uri).toBe('playground:///styles.css')
    }
  },
)

it('preserves the workspace after invalid creation and allows correction', async () => {
  const { get } = mountWorkspacePage()

  await clickWorkspaceButton(get('.test-source-editor'), 'New file')

  const dialog = get<HTMLDialogElement>('dialog')
  const original = session.workspace.value

  await enterWorkspaceItemName(dialog, '')
  await clickWorkspaceButton(dialog, 'Save')

  expect(dialog.open).toBe(true)
  expect(session.workspace.value).toBe(original)
  expect(session.files.value).toHaveLength(0)
  expect(dialog.querySelector('[role="status"]')?.textContent?.trim()).toBeTruthy()

  await enterWorkspaceItemName(dialog, 'styles.css')
  await clickWorkspaceButton(dialog, 'Save')

  expect(dialog.open).toBe(false)
  expect(session.files.value).toHaveLength(1)
  expect(session.activeFile.value?.name).toBe('styles.css')
})

it('prefills the current name and preserves the file when rename is cancelled', async () => {
  session.createItem('file', null, 'Card.vue')
  session.updateContent(1, '<template />')

  const { get } = mountWorkspacePage()
  const original = session.workspace.value

  get<HTMLButtonElement>('.ui-file-explorer button[aria-label="Rename selected item"]').click()

  await nextTick()

  const dialog = get<HTMLDialogElement>('dialog')

  expect(dialog.open).toBe(true)
  expect(get<HTMLInputElement>('dialog input[aria-label="Item name"]').value).toBe('Card.vue')

  await enterWorkspaceItemName(dialog, 'Other.vue')
  await clickWorkspaceButton(dialog, 'Cancel')

  expect(dialog.open).toBe(false)
  expect(session.workspace.value).toBe(original)
  expect(session.activeFile.value?.name).toBe('Card.vue')
  expect(get<HTMLTextAreaElement>('textarea').value).toBe('<template />')
})

function getExampleConfirmButton(dialog: HTMLDialogElement): HTMLButtonElement {
  const button = Array.from(dialog.querySelectorAll<HTMLButtonElement>('button')).find(
    (item) => item.textContent?.trim() !== 'Cancel',
  )

  if (!button) {
    throw new Error('Missing example confirmation button')
  }

  return button
}

it('opens the Card example dialog from the empty source editor', async () => {
  const { get } = mountWorkspacePage()

  await clickWorkspaceButton(get('.test-source-editor'), 'Load example')

  const dialog = get<HTMLDialogElement>('dialog')

  expect(dialog.open).toBe(true)
  expect(dialog.textContent).toContain('Load Card example')
  expect(dialog.textContent).toContain('Styling: CSS')
  expect(dialog.textContent).not.toContain('The current workspace and its edits will be replaced.')

  expect(
    Array.from(dialog.querySelectorAll<HTMLInputElement>('input[type="radio"]')).map(
      (input) => input.value,
    ),
  ).toEqual(['html', 'vue', 'react', 'angular', 'svelte'])

  expect(loadPlaygroundExample).not.toHaveBeenCalled()
})

it('preserves existing source edits when example replacement is cancelled', async () => {
  session.createItem('file', null, 'custom.css')
  session.updateContent(1, '.custom { color: red; }')

  const { root, get } = mountWorkspacePage()
  const original = session.workspace.value
  const revision = session.editorRevision.value

  await clickWorkspaceButton(root, 'Load example')

  const dialog = get<HTMLDialogElement>('dialog')

  expect(dialog.open).toBe(true)
  expect(dialog.textContent).toContain('The current workspace and its edits will be replaced.')

  await clickWorkspaceButton(dialog, 'Cancel')

  expect(dialog.open).toBe(false)
  expect(session.workspace.value).toBe(original)
  expect(session.editorRevision.value).toBe(revision)
  expect(get<HTMLTextAreaElement>('textarea').value).toBe('.custom { color: red; }')
  expect(loadPlaygroundExample).not.toHaveBeenCalled()
})

it.each(playgroundExampleFrameworks)(
  'replaces the workspace with the $label example and resets the inspector',
  async ({ value }) => {
    session.createItem('file', null, 'custom.css')
    session.updateContent(1, '.custom { color: red; }')

    const { root, get, view, ready } = mountWorkspacePage()
    const revision = session.editorRevision.value

    await view('explorer')
    await ready()
    await clickWorkspaceButton(root, 'Load example')

    const dialog = get<HTMLDialogElement>('dialog')

    get<HTMLInputElement>('dialog input[value="' + value + '"]').click()

    await nextTick()

    getExampleConfirmButton(dialog).click()

    await vi.waitFor(() => {
      expect(dialog.open).toBe(false)
    })

    expect(loadPlaygroundExample).toHaveBeenCalledExactlyOnceWith(value)
    expect(session.editorRevision.value).toBe(revision + 1)

    const entryNames = {
      html: 'index.html',
      vue: 'App.vue',
      react: 'App.tsx',
      angular: 'app.component.ts',
      svelte: 'App.svelte',
    }

    expect(session.activeFile.value?.name).toBe(entryNames[value])
    expect(session.editorFiles.value).toHaveLength(1)
    expect(session.expanded.value).toEqual(expect.arrayContaining(['1', '2']))

    expect(session.files.value.map((file) => file.uri)).toEqual(
      expect.arrayContaining([
        'playground:///src/' + entryNames[value],
        'playground:///styles/tokens.css',
        'playground:///styles/global.css',
      ]),
    )

    expect(session.files.value.some((file) => file.name === 'custom.css')).toBe(false)

    expect(get<HTMLInputElement>('.ui-inspector-panel input[value="preview"]').checked).toBe(true)

    await ready()
  },
)

it('preserves the current workspace while an example is loading', async () => {
  session.createItem('file', null, 'custom.css')
  session.updateContent(1, '.custom {}')

  const actual = await vi.importActual<typeof import('../src/playground/examples.js')>(
    '../src/playground/examples.js',
  )

  const example = await actual.loadPlaygroundExample('vue')

  const pending = Promise.withResolvers<typeof example>()

  vi.mocked(loadPlaygroundExample).mockReturnValueOnce(pending.promise)

  const { root, get } = mountWorkspacePage()
  const original = session.workspace.value
  const revision = session.editorRevision.value

  await clickWorkspaceButton(root, 'Load example')

  const dialog = get<HTMLDialogElement>('dialog')

  get<HTMLInputElement>('dialog input[value="vue"]').click()
  await nextTick()

  const confirm = getExampleConfirmButton(dialog)

  confirm.click()
  await nextTick()

  expect(dialog.open).toBe(true)
  expect(confirm.disabled).toBe(true)
  expect(session.workspace.value).toBe(original)
  expect(session.editorRevision.value).toBe(revision)

  confirm.click()

  expect(loadPlaygroundExample).toHaveBeenCalledTimes(1)

  pending.resolve(example)

  await vi.waitFor(() => {
    expect(dialog.open).toBe(false)
  })

  expect(session.workspace.value).toBe(example)
  expect(session.editorRevision.value).toBe(revision + 1)
  expect(session.activeFile.value?.name).toBe('App.vue')
})

it.each([
  [new Error('Example loading failed'), 'Example loading failed'],
  ['Unexpected rejection', 'Unable to update the workspace.'],
] as const)(
  'preserves source edits and allows retry after an example loading failure: %s',
  async (cause, message) => {
    session.createItem('file', null, 'custom.css')
    session.updateContent(1, '.custom {}')

    vi.mocked(loadPlaygroundExample).mockRejectedValueOnce(cause)

    const { root, get } = mountWorkspacePage()
    const original = session.workspace.value
    const revision = session.editorRevision.value

    await clickWorkspaceButton(root, 'Load example')

    const dialog = get<HTMLDialogElement>('dialog')

    get<HTMLInputElement>('dialog input[value="html"]').click()
    await nextTick()

    getExampleConfirmButton(dialog).click()

    await vi.waitFor(() => {
      expect(dialog.querySelector('[role="status"]')?.textContent?.trim()).toBe(message)
    })

    expect(dialog.open).toBe(true)
    expect(session.workspace.value).toBe(original)
    expect(session.editorRevision.value).toBe(revision)
    expect(get<HTMLTextAreaElement>('textarea').value).toBe('.custom {}')
    expect(getExampleConfirmButton(dialog).disabled).toBe(false)

    getExampleConfirmButton(dialog).click()

    await vi.waitFor(() => {
      expect(dialog.open).toBe(false)
    })

    expect(loadPlaygroundExample).toHaveBeenCalledTimes(2)
    expect(session.activeFile.value?.name).toBe('index.html')
    expect(session.editorRevision.value).toBe(revision + 1)
  },
)

function findPlaygroundTreeItem(scope: HTMLElement, label: string): HTMLElement {
  const item = Array.from(scope.querySelectorAll<HTMLElement>('[role="treeitem"]')).find(
    (element) => {
      return element.textContent?.trim().includes(label)
    },
  )

  if (!item) {
    throw new Error('Missing tree item: ' + label)
  }

  return item
}

async function toggleWorkspaceFolder(root: HTMLElement, label: string) {
  const explorer = root.querySelector<HTMLElement>('.ui-file-explorer')

  if (!explorer) {
    throw new Error('Missing file explorer')
  }

  const item = findPlaygroundTreeItem(explorer, label)
  const disclosure = item.querySelector<HTMLElement>('.ui-tree-item__disclosure')

  if (!disclosure) {
    throw new Error('Missing folder disclosure: ' + label)
  }

  disclosure.click()
  await nextTick()
}

it('propagates folder expansion and collapse to the playground session', async () => {
  session.createItem('folder', null, 'src')
  session.createItem('file', '1', 'Card.vue')

  const { root, get } = mountWorkspacePage()
  const original = session.workspace.value
  const selected = session.selected.value

  const folder = () => findPlaygroundTreeItem(get('.ui-file-explorer'), 'src')

  expect(session.expanded.value).toContain('1')
  expect(folder().getAttribute('aria-expanded')).toBe('true')

  await toggleWorkspaceFolder(root, 'src')

  expect(session.expanded.value).not.toContain('1')
  expect(folder().getAttribute('aria-expanded')).toBe('false')
  expect(get('.ui-file-explorer').textContent).not.toContain('Card.vue')

  await toggleWorkspaceFolder(root, 'src')

  expect(session.expanded.value).toContain('1')
  expect(folder().getAttribute('aria-expanded')).toBe('true')
  expect(get('.ui-file-explorer').textContent).toContain('Card.vue')
  expect(session.workspace.value).toBe(original)
  expect(session.selected.value).toBe(selected)
})

it('preserves folder expansion when switching inspector views', async () => {
  session.createItem('folder', null, 'src')
  session.createItem('file', '1', 'styles.css')

  const { root, get, view, ready } = mountWorkspacePage()

  await toggleWorkspaceFolder(root, 'src')

  expect(session.expanded.value).not.toContain('1')

  await view('explorer')
  await ready()
  await view('cascade')
  await view('diagnostics')
  await view('graph')
  await view('preview')

  expect(session.expanded.value).not.toContain('1')
  expect(
    findPlaygroundTreeItem(get('.ui-file-explorer'), 'src').getAttribute('aria-expanded'),
  ).toBe('false')

  expect(session.activeFile.value?.name).toBe('styles.css')
})

function prepareInspectorWorkspace() {
  let workspace = createPlaygroundWorkspace()

  workspace = addPlaygroundFile(
    workspace,
    null,
    'index.html',
    [
      '<!doctype html>',
      '<html lang="en">',
      '<head>',
      '<title>Inspector example</title>',
      '<link rel="stylesheet" href="./styles.css">',
      '</head>',
      '<body>',
      '<button class="first">Save</button>',
      '<button class="second">Cancel</button>',
      '</body>',
      '</html>',
    ].join('\n'),
  )

  workspace = addPlaygroundFile(
    workspace,
    null,
    'styles.css',
    '.first { width: 10px; } .second { height: 20px; }',
  )

  session.replaceWorkspace(workspace)
}

async function selectCascadeElement(root: HTMLElement, label: string) {
  const inspector = root.querySelector<HTMLElement>('.ui-cascade-inspector')

  if (!inspector) {
    throw new Error('Missing cascade inspector')
  }

  const browse = inspector.querySelector<HTMLButtonElement>('.ui-cascade-inspector__header button')

  if (!browse) {
    throw new Error('Missing element browser button')
  }

  expect(browse.disabled).toBe(false)
  expect(browse.textContent?.trim()).toBe('Browse elements')

  browse.click()
  await nextTick()

  expect(browse.getAttribute('aria-expanded')).toBe('true')

  const items = Array.from(inspector.querySelectorAll<HTMLElement>('[role="treeitem"]'))

  const item = items.find((element) => {
    const name = element.getAttribute('aria-label')

    return name === label || name?.startsWith(label + ' (')
  })

  if (!item) {
    throw new Error(
      'Missing cascade target: ' +
        label +
        '. Available targets: ' +
        items.map((element) => element.getAttribute('aria-label')).join(', '),
    )
  }

  item.click()
  await nextTick()
  await nextTick()

  expect(browse.getAttribute('aria-expanded')).toBe('false')
}

it('updates cascade declaration evidence when selecting another target', async () => {
  prepareInspectorWorkspace()

  const { root, get, view, ready } = mountWorkspacePage()
  const original = session.workspace.value

  await view('cascade')
  await ready()

  await selectCascadeElement(root, 'button.first')

  expect(get('.ui-cascade-inspector__rows').textContent).toContain('10px')
  expect(get('.ui-cascade-inspector__rows').textContent).not.toContain('20px')

  await selectCascadeElement(root, 'button.second')

  expect(get('.ui-cascade-inspector__rows').textContent).toContain('20px')
  expect(get('.ui-cascade-inspector__rows').textContent).not.toContain('10px')
  expect(session.workspace.value).toBe(original)
})

it('analyzes an independently authored application after resetting the workspace', async () => {
  session.replaceWorkspace(await loadPlaygroundExample('html'))
  vi.mocked(loadPlaygroundExample).mockClear()

  const actual = createPlaygroundAnalyzer({
    moduleStylesheetProfile: 'retained-static-imports',
  })
  const analyze = vi.fn(actual.analyze)

  vi.mocked(createPlaygroundAnalyzer).mockReturnValueOnce({ analyze })

  const { root, get, view, ready } = mountWorkspacePage()
  await ready()

  await clickWorkspaceButton(root, 'New workspace')
  await clickWorkspaceButton(get('dialog'), 'New workspace')

  expect(session.workspace.value.items).toHaveLength(0)
  expect(session.editorFiles.value).toHaveLength(0)

  async function edit(content: string) {
    const editor = get<HTMLTextAreaElement>('textarea')
    editor.value = content
    editor.dispatchEvent(new Event('input', { bubbles: true }))
    await nextTick()
  }

  async function createFile(filename: string, content: string) {
    if (session.files.value.length === 0) {
      await clickWorkspaceButton(get('.test-source-editor'), 'New file')
    } else {
      get<HTMLButtonElement>('.ui-file-explorer button[aria-label="New file"]').click()
      await nextTick()
    }

    const dialog = get<HTMLDialogElement>('dialog')
    expect(dialog.open).toBe(true)

    await enterWorkspaceItemName(dialog, filename)
    await clickWorkspaceButton(dialog, 'Save')

    expect(dialog.open).toBe(false)
    expect(session.activeFile.value?.uri).toBe('playground:///' + filename)

    await edit(content)
  }

  function startup(first: string, last: string) {
    return [
      "import { createRoot } from 'react-dom/client'",
      "import './" + first + "'",
      "import Product from './Product'",
      "import './" + last + "'",
      "createRoot(document.getElementById('root')!).render(<Product />)",
    ].join('\n')
  }

  async function latestAnalysis() {
    const pending = analyze.mock.results.at(-1)?.value

    if (!pending) {
      throw new Error('Expected page analysis')
    }

    const update = await pending

    if (update.kind !== 'updated') {
      throw new Error('Expected completed page analysis')
    }

    return update.result
  }

  async function expectWinner(value: string) {
    const project = await latestAnalysis()

    expect(project.applications).toHaveLength(1)
    expect(project.applicationEntryUri).toBe('playground:///launch.tsx')
    expect(project.moduleStylesheetProfile).toBe('retained-static-imports')

    const entry = collectPlaygroundContextualTargets(project).find(
      ({ target }) => target.element.tagName === 'article',
    )

    if (!entry) {
      throw new Error('Expected independently authored article')
    }

    const { ranking } = inspectPlaygroundContextualProperty(project, entry, 'width')

    expect(ranking.status).toBe('established')
    expect(ranking.orderEstablished).toBe(true)
    expect(ranking.leading?.declaration.value.trim()).toBe(value)
    expect(ranking.lowerPriority[0]?.reason).toBe('source-order')
  }

  await createFile(
    'Product.tsx',
    'export default function Product() { return <article className="product">Product</article> }',
  )
  await createFile('base.css', '.product { width: 200px; }')
  await createFile('overrides.css', '.product { width: 300px; }')
  await createFile('launch.tsx', startup('base.css', 'overrides.css'))

  expect(session.files.value).toHaveLength(4)
  expect(session.workspace.value.applicationEntryId).toBeUndefined()
  expect(session.workspace.value.moduleStylesheetProfile).toBeUndefined()
  expect(loadPlaygroundExample).not.toHaveBeenCalled()

  expect(createPlaygroundAnalyzer).toHaveBeenLastCalledWith({
    moduleStylesheetProfile: 'retained-static-imports',
  })

  await ready()
  await expectWinner('300px')

  await view('cascade')

  const scope = get<HTMLInputElement>('.playground__cascade input[value="application"]')

  scope.click()
  await nextTick()
  expect(scope.checked).toBe(true)

  await selectCascadeElement(root, 'article.product')

  expect(root.textContent).toContain('Assumed static import order')
  expect(root.textContent).toContain('Actual runtime order may differ.')

  async function expectUncertainDependency() {
    const project = await latestAnalysis()

    expect(project.applications).toHaveLength(1)
    expect(project.applicationEntryUri).toBe('playground:///launch.tsx')

    const entry = collectPlaygroundContextualTargets(project).find(
      ({ target }) => target.element.tagName === 'article',
    )

    if (!entry) {
      throw new Error('Expected independently authored article')
    }

    expect(entry.association.moduleStylesheetOrder?.limitations.length).toBeGreaterThan(0)

    const { ranking } = inspectPlaygroundContextualProperty(project, entry, 'width')

    expect(ranking.status).toBe('uncertain')
    expect(ranking.orderEstablished).toBe(false)

    await selectCascadeElement(root, 'article.product')

    expect(root.textContent).toContain('Runtime stylesheet order is unavailable')
    expect(root.textContent).not.toContain('Assumed static import order')

    const rows = get('.ui-cascade-inspector__rows').textContent

    expect(rows).toContain('200px')
    expect(root.textContent).toContain('Provisional')
    expect(rows).not.toContain('Highest priority')
  }

  const uncertainDependencies = [
    "import { type Flags } from './overrides.css'",
    "await import('./overrides.css')",
    'await import(themePath)',
    "await import('./missing.ts')",
  ]

  for (const dependency of uncertainDependencies) {
    await edit(startup('base.css', 'overrides.css').replace("import './overrides.css'", dependency))

    await ready()
    await expectUncertainDependency()

    await edit(startup('base.css', 'overrides.css'))
    await ready()
    await expectWinner('300px')

    await selectCascadeElement(root, 'article.product')

    expect(root.textContent).toContain('Assumed static import order')
    expect(root.textContent).not.toContain('Runtime stylesheet order is unavailable')
  }

  await edit(startup('overrides.css', 'base.css'))
  await ready()
  await expectWinner('200px')

  await edit("import Product from './Product'")
  await ready()

  const withdrawn = await latestAnalysis()

  expect(withdrawn.applications).toHaveLength(0)
  expect(withdrawn.applicationContextId).toBeUndefined()
  expect(withdrawn.applicationEntryUri).toBeUndefined()
  expect(withdrawn.moduleStylesheetProfile).toBeUndefined()
  expect(root.textContent).not.toContain('Assumed static import order')

  await edit(startup('base.css', 'overrides.css'))
  await ready()
  await expectWinner('300px')

  expect(session.workspace.value.applicationEntryId).toBeUndefined()
  expect(session.workspace.value.moduleStylesheetProfile).toBeUndefined()
  expect(loadPlaygroundExample).not.toHaveBeenCalled()
})

it('establishes application context through source inspection rather than editor navigation', async () => {
  let workspace = createPlaygroundWorkspace()

  function document(name: string, stylesheet: string): string {
    return [
      '<!doctype html>',
      '<html lang="en">',
      '<head>',
      '<title>' + name + '</title>',
      '<link rel="stylesheet" href="./' + stylesheet + '">',
      '</head>',
      '<body>',
      '<main class="card">' + name + '</main>',
      '</body>',
      '</html>',
    ].join('\n')
  }

  workspace = addPlaygroundFile(
    workspace,
    null,
    'Storefront.html',
    document('Storefront', 'storefront.css'),
  )
  workspace = addPlaygroundFile(workspace, null, 'storefront.css', '.card { color: red; }')
  workspace = addPlaygroundFile(
    workspace,
    null,
    'Backoffice.html',
    document('Backoffice', 'backoffice.css'),
  )
  workspace = addPlaygroundFile(workspace, null, 'backoffice.css', '.card { color: blue; }')

  session.replaceWorkspace(workspace)

  const { get, view, ready } = mountWorkspacePage()

  async function inspectSource(text: string) {
    const editor = get<HTMLTextAreaElement>('textarea')
    const offset = editor.value.indexOf(text)

    expect(offset).toBeGreaterThanOrEqual(0)

    editor.setSelectionRange(offset, offset)
    editor.dispatchEvent(
      new CustomEvent('select', {
        bubbles: true,
        detail: { userInitiated: true },
      }),
    )

    await nextTick()
    await ready()
  }

  function expectColor(expected: string, excluded: string) {
    const rows = get('.ui-cascade-inspector__rows')

    expect(rows.textContent).toContain('color: ' + expected + ';')
    expect(rows.textContent).not.toContain('color: ' + excluded + ';')
  }

  await view('cascade')
  await ready()

  expect(session.workspace.value.applicationEntryId).toBeUndefined()
  expect(session.workspace.value.moduleStylesheetProfile).toBeUndefined()

  await inspectSource('class="card"')

  expect(session.workspace.value.applicationEntryId).toBe(1)
  expectColor('red', 'blue')

  const storefront = session.workspace.value

  session.selectTab(2)
  await nextTick()

  await inspectSource('color')

  expect(session.workspace.value).toBe(storefront)
  expectColor('red', 'blue')

  get<HTMLInputElement>('input[value="application"]').click()
  await nextTick()

  expectColor('red', 'blue')

  session.selectTab(3)
  await nextTick()

  expect(session.workspace.value).toBe(storefront)
  expectColor('red', 'blue')

  const backofficeEditor = get<HTMLTextAreaElement>('textarea')
  const programmaticOffset = backofficeEditor.value.indexOf('<main')

  expect(programmaticOffset).toBeGreaterThanOrEqual(0)

  backofficeEditor.setSelectionRange(programmaticOffset, programmaticOffset + '<main'.length)
  backofficeEditor.dispatchEvent(new Event('select', { bubbles: true }))

  await nextTick()

  expect(session.workspace.value).toBe(storefront)
  expect(session.workspace.value.applicationEntryId).toBe(1)
  expectColor('red', 'blue')

  await inspectSource('class="card"')

  expect(session.workspace.value.applicationEntryId).toBe(3)
  expect(session.workspace.value.moduleStylesheetProfile).toBeUndefined()
  expectColor('blue', 'red')

  const backoffice = session.workspace.value

  session.selectTab(4)
  await nextTick()

  await inspectSource('color')

  expect(session.workspace.value).toBe(backoffice)
  expectColor('blue', 'red')

  session.selectTab(1)
  await nextTick()

  expect(session.workspace.value).toBe(backoffice)
  expectColor('blue', 'red')

  await inspectSource('<main')

  expect(session.workspace.value.applicationEntryId).toBe(1)
  expect(session.workspace.value.moduleStylesheetProfile).toBeUndefined()
  expectColor('red', 'blue')
})

function prepareApplicationEntryLifecycleWorkspace(): void {
  let workspace = createPlaygroundWorkspace()

  workspace = addPlaygroundFile(
    workspace,
    null,
    'Storefront.html',
    '<html><body><main class="storefront">Storefront</main></body></html>',
  )
  workspace = addPlaygroundFile(
    workspace,
    null,
    'Backoffice.html',
    '<html><body><main class="backoffice">Backoffice</main></body></html>',
  )

  session.replaceWorkspace(workspace)
}

function deliberatelyInspectApplicationSource(editor: HTMLTextAreaElement): void {
  const offset = editor.value.indexOf('<main')

  expect(offset).toBeGreaterThanOrEqual(0)

  editor.setSelectionRange(offset, offset)
  editor.dispatchEvent(
    new CustomEvent('select', {
      bubbles: true,
      detail: { userInitiated: true },
    }),
  )
}

async function settleApplicationEntryAnalysis(
  get: ReturnType<typeof mountWorkspacePage>['get'],
): Promise<void> {
  await nextTick()
  await vi.advanceTimersByTimeAsync(200)

  await vi.waitFor(() => {
    expect(['Analysis complete', 'Analysis limited']).toContain(
      get('.ui-inspector-panel__status').textContent?.trim(),
    )
  })
}

describe('Application identity source selection', () => {
  const script = [
    "import { createRoot } from 'react-dom/client'",
    '',
    'createRoot(firstContainer).render(<main>First</main>)',
    '',
    'createRoot(secondContainer).render(<main>Second</main>)',
  ].join('\n')

  function inspectRange(
    editor: HTMLTextAreaElement,
    start: number,
    end = start,
    userInitiated = true,
  ): void {
    editor.setSelectionRange(start, end)
    editor.dispatchEvent(
      new CustomEvent('select', {
        bubbles: true,
        detail: { userInitiated },
      }),
    )
  }

  async function prepareOperations() {
    session.replaceWorkspace(
      addPlaygroundFile(createPlaygroundWorkspace(), null, 'Launch.tsx', script),
    )

    const update = await createPlaygroundAnalyzer().analyze(session.workspace.value)

    if (update.kind !== 'updated') {
      throw new Error('Expected completed application analysis')
    }

    const applications = [...(update.result.applications ?? [])].sort(
      (left, right) =>
        left.entry.location.range.start.offset - right.entry.location.range.start.offset,
    )

    expect(applications).toHaveLength(2)

    const [first, second] = applications

    if (!first || !second) {
      throw new Error('Expected two authored bootstrap operations')
    }

    const { get } = mountWorkspacePage()
    await settleApplicationEntryAnalysis(get)

    return { get, first, second }
  }

  it('selects distinct authored operations within the same source file', async () => {
    const { get, first, second } = await prepareOperations()

    expect(session.workspace.value.applicationEntryId).toBeUndefined()
    expect(session.workspace.value.applicationContextId).toBeUndefined()

    inspectRange(get<HTMLTextAreaElement>('textarea'), first.entry.location.range.start.offset)

    await settleApplicationEntryAnalysis(get)

    expect(session.workspace.value.applicationEntryId).toBe(1)
    expect(session.workspace.value.applicationContextId).toBe(first.id)
    expect(session.workspace.value.applicationEntryOrigin).toBe('discovered')

    const previous = session.workspace.value

    inspectRange(get<HTMLTextAreaElement>('textarea'), second.entry.location.range.start.offset)

    await settleApplicationEntryAnalysis(get)

    expect(session.workspace.value.applicationEntryId).toBe(1)
    expect(session.workspace.value.applicationContextId).toBe(second.id)
    expect(session.workspace.value.moduleStylesheetProfile).toBeUndefined()
    expect(previous.applicationContextId).toBe(first.id)
  })

  it('does not select an application from source outside ambiguous operations', async () => {
    const { get } = await prepareOperations()
    const previous = session.workspace.value

    inspectRange(get<HTMLTextAreaElement>('textarea'), 1)

    await settleApplicationEntryAnalysis(get)

    expect(session.workspace.value).toBe(previous)
    expect(session.workspace.value.applicationContextId).toBeUndefined()
  })

  it('preserves selection when a source range spans multiple operations', async () => {
    const { get, first, second } = await prepareOperations()

    inspectRange(get<HTMLTextAreaElement>('textarea'), first.entry.location.range.start.offset)

    await settleApplicationEntryAnalysis(get)

    const previous = session.workspace.value

    expect(previous.applicationContextId).toBe(first.id)

    inspectRange(
      get<HTMLTextAreaElement>('textarea'),
      first.entry.location.range.start.offset,
      second.entry.location.range.end.offset,
    )

    await settleApplicationEntryAnalysis(get)

    expect(session.workspace.value).toBe(previous)
  })

  it('does not switch applications through programmatic source selection', async () => {
    const { get, first, second } = await prepareOperations()

    inspectRange(get<HTMLTextAreaElement>('textarea'), first.entry.location.range.start.offset)

    await settleApplicationEntryAnalysis(get)

    const previous = session.workspace.value

    expect(previous.applicationContextId).toBe(first.id)

    const offset = second.entry.location.range.start.offset

    inspectRange(get<HTMLTextAreaElement>('textarea'), offset, offset, false)

    await settleApplicationEntryAnalysis(get)

    expect(session.workspace.value).toBe(previous)
  })

  it('disambiguates shared bootstrap applications through their HTML hosts', async () => {
    let workspace = createPlaygroundWorkspace()

    workspace = addPlaygroundFile(
      workspace,
      null,
      'Launch.tsx',
      [
        "import { createRoot } from 'react-dom/client'",
        'createRoot(container).render(<main>Shared</main>)',
      ].join('\n'),
    )

    const html = [
      '<!doctype html>',
      '<html><head><title>Application</title></head>',
      '<body><main>Host</main>',
      '<script type="module" src="./Launch.tsx"></script>',
      '</body></html>',
    ].join('\n')

    workspace = addPlaygroundFile(workspace, null, 'First.html', html)
    workspace = addPlaygroundFile(workspace, null, 'Second.html', html)

    session.replaceWorkspace(workspace)

    const update = await createPlaygroundAnalyzer().analyze(workspace)

    if (update.kind !== 'updated') {
      throw new Error('Expected completed application analysis')
    }

    const applications = update.result.applications ?? []

    expect(applications).toHaveLength(2)

    const first = applications.find(({ host }) => host?.location.uri === 'playground:///First.html')
    const second = applications.find(
      ({ host }) => host?.location.uri === 'playground:///Second.html',
    )

    if (!first || !second) {
      throw new Error('Expected two independently hosted applications')
    }

    const { get } = mountWorkspacePage()

    await settleApplicationEntryAnalysis(get)

    inspectRange(get<HTMLTextAreaElement>('textarea'), first.entry.location.range.start.offset)

    await settleApplicationEntryAnalysis(get)

    expect(session.workspace.value.applicationContextId).toBeUndefined()

    session.selectTab(2)
    await nextTick()

    deliberatelyInspectApplicationSource(get<HTMLTextAreaElement>('textarea'))

    await settleApplicationEntryAnalysis(get)

    expect(session.workspace.value.applicationEntryId).toBe(2)
    expect(session.workspace.value.applicationContextId).toBe(first.id)

    session.selectTab(3)
    await nextTick()

    expect(session.workspace.value.applicationContextId).toBe(first.id)

    deliberatelyInspectApplicationSource(get<HTMLTextAreaElement>('textarea'))

    await settleApplicationEntryAnalysis(get)

    expect(session.workspace.value.applicationEntryId).toBe(3)
    expect(session.workspace.value.applicationContextId).toBe(second.id)
    expect(session.workspace.value.moduleStylesheetProfile).toBeUndefined()
  })

  describe('S4-02 authored script relationship selection', () => {
    async function prepareHosts(hostCount: number, references = ['./a.tsx', './b.tsx']) {
      let workspace = createPlaygroundWorkspace()

      for (const name of ['a', 'b']) {
        workspace = addPlaygroundFile(
          workspace,
          null,
          `${name}.tsx`,
          [
            "import { createRoot } from 'react-dom/client'",
            `createRoot(container).render(<main>${name}</main>)`,
          ].join('\n'),
        )
      }

      const html = [
        '<!doctype html>',
        '<html><head><title>Application</title>',
        ...references.map((src) => `<script type="module" src="${src}"></script>`),
        '</head><body><main>Host</main></body></html>',
      ].join('\n')

      for (let index = 0; index < hostCount; index += 1) {
        workspace = addPlaygroundFile(workspace, null, `Host${index + 1}.html`, html)
      }

      session.replaceWorkspace(workspace)

      const update = await createPlaygroundAnalyzer().analyze(workspace)

      if (update.kind !== 'updated') {
        throw new Error('Expected completed application analysis')
      }

      const applications = update.result.applications ?? []

      expect(applications).toHaveLength(hostCount * 2)

      const { get } = mountWorkspacePage()
      await settleApplicationEntryAnalysis(get)

      return { get, html, applications }
    }

    it.each([1, 2])(
      'selects the intended bootstrap through a script reference with %i HTML hosts',
      async (hostCount) => {
        const { get, html, applications } = await prepareHosts(hostCount)

        const expected = applications.find(
          ({ entry, host }) =>
            entry.location.uri === 'playground:///b.tsx' &&
            host?.location.uri === `playground:///Host${hostCount}.html`,
        )

        expect(expected).toBeDefined()

        session.selectTab(hostCount + 2)
        await nextTick()

        expect(session.workspace.value.applicationContextId).toBeUndefined()

        const start = html.indexOf('./b.tsx')

        expect(start).toBeGreaterThan(0)

        inspectRange(get<HTMLTextAreaElement>('textarea'), start, start + './b.tsx'.length)

        await settleApplicationEntryAnalysis(get)

        expect(session.workspace.value.applicationEntryId).toBe(hostCount + 2)
        expect(session.workspace.value.applicationContextId).toBe(expected?.id)
      },
    )

    it('does not disambiguate multiple bootstraps through unrelated host markup', async () => {
      const { get } = await prepareHosts(1)

      session.selectTab(3)
      await nextTick()

      deliberatelyInspectApplicationSource(get<HTMLTextAreaElement>('textarea'))

      await settleApplicationEntryAnalysis(get)

      expect(session.workspace.value.applicationContextId).toBeUndefined()
    })

    it('preserves ambiguity when one script reference supports multiple operations', async () => {
      let workspace = createPlaygroundWorkspace()

      workspace = addPlaygroundFile(
        workspace,
        null,
        'Shared.tsx',
        [
          "import { createRoot } from 'react-dom/client'",
          'createRoot(first).render(<main>First</main>)',
          'createRoot(second).render(<main>Second</main>)',
        ].join('\n'),
      )

      const html = [
        '<!doctype html>',
        '<html><head><title>Application</title>',
        '<script type="module" src="./Shared.tsx"></script>',
        '</head><body></body></html>',
      ].join('\n')

      workspace = addPlaygroundFile(workspace, null, 'Host.html', html)

      session.replaceWorkspace(workspace)

      const update = await createPlaygroundAnalyzer().analyze(workspace)

      if (update.kind !== 'updated') {
        throw new Error('Expected completed application analysis')
      }

      expect(update.result.applications).toHaveLength(2)

      for (const application of update.result.applications ?? []) {
        expect(application.scriptRelationships).toHaveLength(1)
        expect(application.scriptRelationships[0]?.reference.specifier).toBe('./Shared.tsx')
      }

      const { get } = mountWorkspacePage()
      await settleApplicationEntryAnalysis(get)

      session.selectTab(2)
      await nextTick()

      const start = html.indexOf('./Shared.tsx')

      expect(start).toBeGreaterThan(0)

      inspectRange(get<HTMLTextAreaElement>('textarea'), start, start + './Shared.tsx'.length)

      await settleApplicationEntryAnalysis(get)

      expect(session.workspace.value.applicationContextId).toBeUndefined()
    })

    it('selects the same application through repeated authored references', async () => {
      const { get, html, applications } = await prepareHosts(1, ['./a.tsx', './b.tsx', './b.tsx'])

      const expected = applications.find(
        ({ entry }) => entry.location.uri === 'playground:///b.tsx',
      )

      expect(expected).toBeDefined()

      session.selectTab(3)
      await nextTick()

      for (const start of [html.indexOf('./b.tsx'), html.lastIndexOf('./b.tsx')]) {
        inspectRange(get<HTMLTextAreaElement>('textarea'), start, start + './b.tsx'.length)

        await settleApplicationEntryAnalysis(get)

        expect(session.workspace.value.applicationContextId).toBe(expected?.id)
      }
    })
  })
})

describe('Application entry lifecycle', () => {
  it('does not let superseded analysis consume a newer source selection', async () => {
    prepareApplicationEntryLifecycleWorkspace()

    const actual = createPlaygroundAnalyzer()
    const original = session.workspace.value
    const previous = await actual.analyze(original)

    expect(previous.kind).toBe('updated')

    const first = Promise.withResolvers<Awaited<ReturnType<typeof actual.analyze>>>()
    const second = Promise.withResolvers<Awaited<ReturnType<typeof actual.analyze>>>()

    const analyze = vi
      .fn(actual.analyze)
      .mockReturnValueOnce(first.promise)
      .mockReturnValueOnce(second.promise)

    vi.mocked(createPlaygroundAnalyzer).mockReturnValueOnce({ analyze })

    const { get } = mountWorkspacePage()

    await vi.advanceTimersByTimeAsync(200)
    expect(analyze).toHaveBeenCalledTimes(1)

    deliberatelyInspectApplicationSource(get<HTMLTextAreaElement>('textarea'))

    session.updateContent(1, '<html><body><main>Updated Storefront</main></body></html>')

    await vi.advanceTimersByTimeAsync(200)
    expect(analyze).toHaveBeenCalledTimes(2)

    session.selectTab(2)
    await nextTick()

    deliberatelyInspectApplicationSource(get<HTMLTextAreaElement>('textarea'))

    const current = session.workspace.value

    first.resolve(previous)
    await first.promise
    await nextTick()

    expect(session.workspace.value).toBe(current)
    expect(get('.ui-inspector-panel__status').textContent?.trim()).toBe('Analyzing')

    second.resolve(await actual.analyze(current))
    await second.promise
    await nextTick()

    await settleApplicationEntryAnalysis(get)

    expect(session.workspace.value.applicationEntryId).toBe(2)
    expect(session.workspace.value.applicationEntryOrigin).toBe('discovered')
    expect(session.workspace.value.moduleStylesheetProfile).toBeUndefined()
    expect(original.applicationEntryId).toBeUndefined()
    expect(analyze).toHaveBeenCalledTimes(3)
  })

  it('rejects obsolete discovered entries independently of page reconciliation', async () => {
    prepareApplicationEntryLifecycleWorkspace()

    session.setApplicationEntry(1, undefined, 'discovered')

    const analyzer = createPlaygroundAnalyzer()
    const established = session.workspace.value
    const previous = await analyzer.analyze(established)

    expect(previous.kind).toBe('updated')

    if (previous.kind !== 'updated') {
      throw new Error('Expected established analysis')
    }

    expect(previous.result.applicationEntryUri).toBe('playground:///Storefront.html')

    session.renameItem('1', 'storefront.css')
    session.updateContent(1, '.storefront { color: red; }')

    const current = session.workspace.value
    const update = await analyzer.analyze(current)

    expect(update.kind).toBe('updated')

    if (update.kind !== 'updated') {
      throw new Error('Expected current analysis')
    }

    expect(update.result.applicationEntryUri).toBe('playground:///Backoffice.html')
    expect(update.result.applicationEntryUris).toEqual(['playground:///Backoffice.html'])
    expect(update.result.moduleStylesheetProfile).toBeUndefined()

    expect(session.workspace.value).toBe(current)
    expect(current.applicationEntryId).toBe(1)

    expect(previous.result.applicationEntryUri).toBe('playground:///Storefront.html')
    expect(established.items[0]?.name).toBe('Storefront.html')
    expect(Object.isFrozen(previous.result)).toBe(true)
    expect(Object.isFrozen(update.result)).toBe(true)
  })

  it('preserves a configured framework entry without discovery evidence', async () => {
    session.replaceWorkspace(
      addPlaygroundFile(
        createPlaygroundWorkspace(),
        null,
        'Storefront.vue',
        '<template><main class="card">Storefront</main></template>',
      ),
    )

    session.setApplicationEntry(1, 'retained-static-imports')

    const configured = session.workspace.value
    const actual = createPlaygroundAnalyzer()
    const { get } = mountWorkspacePage()

    await settleApplicationEntryAnalysis(get)

    expect(session.workspace.value).toBe(configured)

    session.updateContent(1, '<template><main class="card">Updated</main></template>')
    session.renameItem('1', 'Main.vue')

    await settleApplicationEntryAnalysis(get)

    const current = session.workspace.value
    const update = await actual.analyze(current)

    expect(current.applicationEntryId).toBe(1)
    expect(current.moduleStylesheetProfile).toBe('retained-static-imports')
    expect(current.applicationEntryOrigin).toBeUndefined()

    expect(update.kind).toBe('updated')

    if (update.kind !== 'updated') {
      throw new Error('Expected current analysis')
    }

    expect(update.result.applicationEntryUri).toBe('playground:///Main.vue')
    expect(update.result.moduleStylesheetProfile).toBe('retained-static-imports')
    expect(update.result.applicationEntryUris).not.toContain('playground:///Main.vue')
    expect(Object.isFrozen(update.result)).toBe(true)
  })

  it('preserves a discovered entry through an eligible rename', async () => {
    prepareApplicationEntryLifecycleWorkspace()

    const { get } = mountWorkspacePage()

    await settleApplicationEntryAnalysis(get)

    deliberatelyInspectApplicationSource(get<HTMLTextAreaElement>('textarea'))

    await settleApplicationEntryAnalysis(get)

    const established = session.workspace.value

    expect(established.applicationEntryId).toBe(1)
    expect(established.applicationEntryOrigin).toBe('discovered')

    session.renameItem('1', 'Main.html')

    await settleApplicationEntryAnalysis(get)

    expect(session.workspace.value.applicationEntryId).toBe(1)
    expect(session.workspace.value.applicationEntryOrigin).toBe('discovered')
    expect(session.workspace.value.moduleStylesheetProfile).toBeUndefined()
    expect(established.items[0]?.name).toBe('Storefront.html')
    expect(session.activeFile.value?.name).toBe('Main.html')
  })

  it('does not replay a pending selection after its source changes', async () => {
    prepareApplicationEntryLifecycleWorkspace()

    const { get } = mountWorkspacePage()

    session.selectTab(2)
    await nextTick()

    deliberatelyInspectApplicationSource(get<HTMLTextAreaElement>('textarea'))

    session.updateContent(2, '<html><body><main>Updated Backoffice</main></body></html>')

    await settleApplicationEntryAnalysis(get)

    expect(session.workspace.value.applicationEntryId).toBeUndefined()
  })

  it('does not replay a pending selection into a replacement workspace', async () => {
    prepareApplicationEntryLifecycleWorkspace()

    const original = session.workspace.value
    const { get } = mountWorkspacePage()

    session.selectTab(2)
    await nextTick()

    deliberatelyInspectApplicationSource(get<HTMLTextAreaElement>('textarea'))

    prepareApplicationEntryLifecycleWorkspace()

    expect(session.workspace.value).not.toBe(original)
    expect(session.workspace.value).toEqual(original)

    await settleApplicationEntryAnalysis(get)

    expect(session.workspace.value.applicationEntryId).toBeUndefined()
    expect(session.activeFile.value?.id).toBe(1)
  })

  it('does not establish an entry from pending programmatic selection', async () => {
    prepareApplicationEntryLifecycleWorkspace()

    const { get } = mountWorkspacePage()

    session.selectTab(2)
    await nextTick()

    const editor = get<HTMLTextAreaElement>('textarea')

    editor.setSelectionRange(5, 10)
    editor.dispatchEvent(new Event('select', { bubbles: true }))

    await settleApplicationEntryAnalysis(get)

    expect(session.workspace.value.applicationEntryId).toBeUndefined()
    expect(session.workspace.value.moduleStylesheetProfile).toBeUndefined()
  })

  it.each(['debounce', 'outstanding analysis'] as const)(
    'honors deliberate source selection during %s',
    async (phase) => {
      prepareApplicationEntryLifecycleWorkspace()

      const actual = createPlaygroundAnalyzer()
      const pending = Promise.withResolvers<Awaited<ReturnType<typeof actual.analyze>>>()
      const analyze = vi.fn(actual.analyze)

      if (phase === 'outstanding analysis') {
        analyze.mockReturnValueOnce(pending.promise)
      }

      vi.mocked(createPlaygroundAnalyzer).mockReturnValueOnce({ analyze })

      const { get, view } = mountWorkspacePage()
      const original = session.workspace.value

      await view('cascade')

      if (phase === 'outstanding analysis') {
        await vi.advanceTimersByTimeAsync(200)
        expect(analyze).toHaveBeenCalledTimes(1)
      } else {
        expect(analyze).not.toHaveBeenCalled()
      }

      expect(get('.ui-inspector-panel__status').textContent?.trim()).toBe('Analyzing')

      session.selectTab(2)
      await nextTick()

      deliberatelyInspectApplicationSource(get<HTMLTextAreaElement>('textarea'))

      await nextTick()

      if (phase === 'outstanding analysis') {
        pending.resolve(await actual.analyze(original))
        await pending.promise
        await nextTick()
      }

      await settleApplicationEntryAnalysis(get)

      expect(session.workspace.value.applicationEntryId).toBe(2)
      expect(session.workspace.value.moduleStylesheetProfile).toBeUndefined()
      expect(original.applicationEntryId).toBeUndefined()
      expect(session.activeFile.value?.id).toBe(2)
    },
  )

  it.each(['entry evidence removed', 'renamed to stylesheet'] as const)(
    'releases a discovered application entry when %s',
    async (change) => {
      prepareApplicationEntryLifecycleWorkspace()

      const { get, view } = mountWorkspacePage()

      await view('cascade')
      await settleApplicationEntryAnalysis(get)

      deliberatelyInspectApplicationSource(get<HTMLTextAreaElement>('textarea'))

      await settleApplicationEntryAnalysis(get)

      expect(session.workspace.value.applicationEntryId).toBe(1)

      const established = session.workspace.value

      if (change === 'entry evidence removed') {
        session.updateContent(1, '<main class="storefront">Fragment</main>')
      } else {
        session.renameItem('1', 'storefront.css')
        session.updateContent(1, '.storefront { color: red; }')
      }

      await settleApplicationEntryAnalysis(get)

      expect(session.workspace.value.applicationEntryId).toBeUndefined()
      expect(session.workspace.value.moduleStylesheetProfile).toBeUndefined()
      expect(established.applicationEntryId).toBe(1)
      expect(session.activeFile.value?.id).toBe(1)
    },
  )
})

it('preserves a manually selected cascade target across inspector views', async () => {
  prepareInspectorWorkspace()

  const { root, get, view, ready } = mountWorkspacePage()

  await view('cascade')
  await ready()

  await selectCascadeElement(root, 'button.second')

  expect(get('.ui-cascade-inspector__rows').textContent).toContain('20px')

  await view('explorer')
  await view('diagnostics')
  await view('cascade')

  expect(get('.ui-cascade-inspector__rows').textContent).toContain('20px')
  expect(get('.ui-cascade-inspector__rows').textContent).not.toContain('10px')
})

function simulatePlaygroundGraphMeasurements(): void {
  const original = HTMLElement.prototype.getBoundingClientRect

  const measurement = vi
    .spyOn(HTMLElement.prototype, 'getBoundingClientRect')
    .mockImplementation(function (this: HTMLElement) {
      if (this.classList.contains('ui-graph-canvas')) {
        return new DOMRect(0, 0, 640, 480)
      }

      return original.call(this)
    })

  onTestFinished(() => {
    measurement.mockRestore()
  })
}

async function togglePlaygroundGraph(root: HTMLElement, expanded: boolean) {
  const action = expanded ? 'collapse' : 'expand'

  const button = Array.from(
    root.querySelectorAll<HTMLButtonElement>('.ui-dependency-graph button'),
  ).find((element) => element.getAttribute('aria-label')?.toLowerCase().startsWith(action))

  if (!button) {
    throw new Error('Missing graph action: ' + action)
  }

  expect(button.disabled).toBe(false)

  button.click()
  await nextTick()
}

it('expands and collapses the graph without replacing the workspace or editor', async () => {
  simulatePlaygroundGraphMeasurements()

  prepareInspectorWorkspace()

  const { root, get, view, ready } = mountWorkspacePage()

  await view('graph')
  await ready()

  const workspace = session.workspace.value
  const revision = session.editorRevision.value
  const active = session.activeFile.value
  const editor = get<HTMLTextAreaElement>('textarea')
  const layout = get('.ui-workspace-layout')
  const expandedClass = 'ui-workspace-layout--inspector-expanded'

  editor.setSelectionRange(2, 8)

  expect(layout.classList.contains(expandedClass)).toBe(false)

  await togglePlaygroundGraph(root, false)

  expect(layout.classList.contains(expandedClass)).toBe(true)
  expect(get('textarea')).toBe(editor)
  expect(session.workspace.value).toBe(workspace)

  await togglePlaygroundGraph(root, true)

  expect(layout.classList.contains(expandedClass)).toBe(false)
  expect(get('textarea')).toBe(editor)
  expect(editor.selectionStart).toBe(2)
  expect(editor.selectionEnd).toBe(8)
  expect(session.workspace.value).toBe(workspace)
  expect(session.editorRevision.value).toBe(revision)
  expect(session.activeFile.value).toBe(active)
})

it('resets graph expansion when switching to another inspector view', async () => {
  simulatePlaygroundGraphMeasurements()

  prepareInspectorWorkspace()

  const { root, get, view, ready } = mountWorkspacePage()

  await view('graph')
  await ready()

  const layout = get('.ui-workspace-layout')
  const expandedClass = 'ui-workspace-layout--inspector-expanded'

  await togglePlaygroundGraph(root, false)

  expect(layout.classList.contains(expandedClass)).toBe(true)

  await view('explorer')

  expect(layout.classList.contains(expandedClass)).toBe(false)
  expect(get('.ui-findings-explorer')).toBeTruthy()

  await view('graph')

  expect(layout.classList.contains(expandedClass)).toBe(false)
  expect(get('.ui-dependency-graph')).toBeTruthy()
})

it('opens and focuses a document-only diagnostic source without requiring a range', async () => {
  prepareInspectorWorkspace()

  const actual = createPlaygroundAnalyzer()

  const analyze = vi.fn<typeof actual.analyze>(async (workspace) => {
    const update = await actual.analyze(workspace)

    if (update.kind !== 'updated') {
      return update
    }

    return {
      ...update,
      result: {
        ...update.result,
        diagnostics: [
          ...update.result.diagnostics,
          {
            source: 'test-adapter',
            code: 'document-diagnostic',
            message: 'Document-level diagnostic',
            severity: 'warning',
            documentUri: 'playground:///styles.css',
          },
        ],
      },
    }
  })

  vi.mocked(createPlaygroundAnalyzer).mockReturnValueOnce({ analyze })

  const { root, get, view, ready } = mountWorkspacePage()
  const original = session.workspace.value

  await view('diagnostics')
  await ready()

  expect(root.textContent).toContain('Document-level diagnostic')
  expect(session.activeFile.value?.name).toBe('index.html')
  expect(session.editorFiles.value).toHaveLength(1)

  const source = Array.from(
    root.querySelectorAll<HTMLButtonElement>('.ui-diagnostic-item button.ui-source-location'),
  ).find(
    (button) =>
      button.querySelector('.ui-source-location__label')?.textContent?.trim() === 'styles.css',
  )

  if (!source) {
    throw new Error('Missing document-only diagnostic source')
  }

  expect(source.disabled).toBe(false)

  source.focus()
  source.click()

  await vi.waitFor(() => {
    const editor = get<HTMLTextAreaElement>('textarea')

    expect(editor.getAttribute('aria-label')).toBe('styles.css')
    expect(document.activeElement).toBe(editor)
    expect(editor.selectionStart).toBe(editor.selectionEnd)
  })

  expect(session.activeFile.value?.name).toBe('styles.css')
  expect(session.editorFiles.value).toHaveLength(2)
  expect(session.workspace.value).toBe(original)
})

it('reports limited analysis while preserving available findings and source editing', async () => {
  session.replaceWorkspace(
    addPlaygroundFile(createPlaygroundWorkspace(), null, 'styles.css', '.card { color: red; }'),
  )

  const actual = createPlaygroundAnalyzer()

  const analyze = vi.fn<typeof actual.analyze>(async (workspace) => {
    const update = await actual.analyze(workspace)

    if (update.kind !== 'updated') {
      return update
    }

    return {
      ...update,
      result: {
        ...update.result,
        status: 'partial',
      },
    }
  })

  vi.mocked(createPlaygroundAnalyzer).mockReturnValueOnce({ analyze })

  const { root, get, view } = mountWorkspacePage()

  await view('explorer')

  await vi.waitFor(() => {
    expect(get('.ui-inspector-panel__status').textContent?.trim()).toBe('Analysis limited')
  })

  expect(root.textContent).toContain('.card')
  expect(get('.ui-inspector-panel__content').getAttribute('aria-busy')).toBe('false')

  const editor = get<HTMLTextAreaElement>('textarea')

  expect(editor.readOnly).toBe(false)
  expect(editor.value).toBe('.card { color: red; }')

  editor.value = '.updated { color: blue; }'
  editor.dispatchEvent(new Event('input', { bubbles: true }))

  await nextTick()

  expect(root.textContent).not.toContain('.card')
  expect(get('.ui-inspector-panel__status').textContent?.trim()).toBe('Analyzing')

  await vi.waitFor(() => {
    expect(get('.ui-inspector-panel__status').textContent?.trim()).toBe('Analysis limited')

    expect(root.textContent).toContain('.updated')
  })

  expect(get('textarea')).toBe(editor)
  expect(session.activeFile.value?.content).toBe('.updated { color: blue; }')
  expect(analyze).toHaveBeenCalledTimes(2)
})

it('keeps authored HTML inert in the Preview placeholder', async () => {
  session.replaceWorkspace(
    addPlaygroundFile(
      createPlaygroundWorkspace(),
      null,
      'index.html',
      '<!doctype html><html><head><title>Preview</title></head><body><div id="authored-preview-marker">Authored content</div><script>document.body.dataset.playgroundExecuted = "true"</script></body></html>',
    ),
  )

  const { root, get, view, ready } = mountWorkspacePage()

  await ready()

  expect(get<HTMLInputElement>('input[value="preview"]').checked).toBe(true)
  expect(root.textContent).toContain('Preview is not available yet')
  expect(root.querySelector('iframe')).toBeNull()
  expect(root.querySelector('#authored-preview-marker')).toBeNull()
  expect(root.querySelector('script')).toBeNull()
  expect(document.body.dataset.playgroundExecuted).toBeUndefined()

  await view('explorer')
  await view('preview')

  expect(root.textContent).toContain('Preview is not available yet')
  expect(root.querySelector('iframe')).toBeNull()
  expect(root.querySelector('#authored-preview-marker')).toBeNull()
  expect(root.querySelector('script')).toBeNull()
  expect(document.body.dataset.playgroundExecuted).toBeUndefined()
})

it('updates cascade applicability after editing only the markup', async () => {
  const initial =
    '<!doctype html><html><head><title>Cascade</title><link rel="stylesheet" href="./styles.css"></head><body><button class="first">Save</button></body></html>'

  const css = '.first { width: 10px; } .second { width: 20px; }'

  let workspace = createPlaygroundWorkspace()

  workspace = addPlaygroundFile(workspace, null, 'index.html', initial)
  workspace = addPlaygroundFile(workspace, null, 'styles.css', css)

  session.replaceWorkspace(workspace)

  const { root, get, view, ready } = mountWorkspacePage()

  await view('cascade')
  await ready()
  await selectCascadeElement(root, 'button.first')

  const declarationText = () =>
    Array.from(
      get('.ui-cascade-inspector__rows').querySelectorAll('.ui-cascade-declaration'),
      (row) => row.textContent,
    ).join(' ')

  expect(declarationText()).toContain('10px')
  expect(declarationText()).not.toContain('20px')

  const editor = get<HTMLTextAreaElement>('textarea')

  expect(editor.value).toBe(initial)

  editor.value = initial.replace('class="first"', 'class="second"')
  editor.dispatchEvent(new Event('input', { bubbles: true }))

  await nextTick()
  await ready()
  await selectCascadeElement(root, 'button.second')

  expect(declarationText()).toContain('20px')
  expect(declarationText()).not.toContain('10px')

  expect(session.files.value.find(({ name }) => name === 'styles.css')?.content).toBe(css)
})

describe('Playground inspector focus continuity', () => {
  it('restores inspector navigation focus when focused findings are invalidated', async () => {
    session.replaceWorkspace(
      addPlaygroundFile(
        createPlaygroundWorkspace(),
        null,
        'styles.css',
        '.previous { color: red; }',
      ),
    )

    const { get, view, ready } = mountWorkspacePage()

    await view('explorer')
    await ready()

    const source = get<HTMLButtonElement>('.ui-findings-explorer button.ui-source-location')
    const navigation = get<HTMLInputElement>('.ui-inspector-panel input[value="explorer"]')

    source.focus()
    expect(document.activeElement).toBe(source)

    const file = session.activeFile.value

    if (!file) {
      throw new Error('Missing active source file')
    }

    session.updateContent(file.id, '.current { color: blue; }')

    await nextTick()
    await nextTick()

    expect(source.isConnected).toBe(false)
    expect(get('.ui-inspector-panel__content').getAttribute('aria-busy')).toBe('true')
    expect(document.activeElement).toBe(navigation)
    expect(navigation.checked).toBe(true)

    await ready()
  })

  it('preserves source editor focus while analysis results are replaced', async () => {
    session.replaceWorkspace(
      addPlaygroundFile(
        createPlaygroundWorkspace(),
        null,
        'styles.css',
        '.previous { color: red; }',
      ),
    )

    const { get, view, ready } = mountWorkspacePage()

    await view('explorer')
    await ready()

    const editor = get<HTMLTextAreaElement>('textarea')

    editor.focus()
    editor.value = '.current { color: blue; }'
    editor.dispatchEvent(new Event('input', { bubbles: true }))

    await nextTick()
    await nextTick()

    expect(get('.ui-inspector-panel__content').getAttribute('aria-busy')).toBe('true')
    expect(document.activeElement).toBe(editor)

    await ready()

    expect(get('textarea')).toBe(editor)
    expect(document.activeElement).toBe(editor)
  })

  it('preserves inspector navigation focus when fresh analysis results arrive', async () => {
    session.replaceWorkspace(
      addPlaygroundFile(
        createPlaygroundWorkspace(),
        null,
        'styles.css',
        '.previous { color: red; }',
      ),
    )

    const { get, view, ready } = mountWorkspacePage()

    await view('explorer')
    await ready()

    const navigation = get<HTMLInputElement>('.ui-inspector-panel input[value="explorer"]')
    const file = session.activeFile.value

    if (!file) {
      throw new Error('Missing active source file')
    }

    navigation.focus()
    expect(document.activeElement).toBe(navigation)

    session.updateContent(file.id, '.current { color: blue; }')

    await nextTick()

    expect(document.activeElement).toBe(navigation)

    await ready()

    expect(navigation.checked).toBe(true)
    expect(document.activeElement).toBe(navigation)
    expect(get('.ui-findings-explorer').textContent).toContain('.current')
  })
})

describe('Playground graph expansion lifecycle', () => {
  it('collapses an expanded graph when workspace changes invalidate analysis', async () => {
    simulatePlaygroundGraphMeasurements()
    prepareInspectorWorkspace()

    const { root, get, view, ready } = mountWorkspacePage()

    await view('graph')
    await ready()

    const layout = get('.ui-workspace-layout')
    const editor = get<HTMLTextAreaElement>('textarea')
    const revision = session.editorRevision.value
    const expandedClass = 'ui-workspace-layout--inspector-expanded'

    await togglePlaygroundGraph(root, false)

    expect(layout.classList.contains(expandedClass)).toBe(true)

    const file = session.activeFile.value

    if (!file) {
      throw new Error('Missing active workspace file')
    }

    session.updateContent(file.id, file.content + '\n')

    await nextTick()
    await nextTick()

    expect(root.querySelector('.ui-dependency-graph')).toBeNull()
    expect(layout.classList.contains(expandedClass)).toBe(false)
    expect(get('textarea') === editor).toBe(true)
    expect(session.editorRevision.value).toBe(revision)
    expect(session.activeFile.value?.id).toBe(file.id)

    await ready()

    expect(get('.ui-dependency-graph')).toBeTruthy()
    expect(layout.classList.contains(expandedClass)).toBe(false)
  })

  it('allows explicit graph expansion again after analysis is refreshed', async () => {
    simulatePlaygroundGraphMeasurements()
    prepareInspectorWorkspace()

    const { root, get, view, ready } = mountWorkspacePage()

    await view('graph')
    await ready()

    const layout = get('.ui-workspace-layout')
    const editor = get<HTMLTextAreaElement>('textarea')
    const expandedClass = 'ui-workspace-layout--inspector-expanded'

    await togglePlaygroundGraph(root, false)

    expect(layout.classList.contains(expandedClass)).toBe(true)

    const file = session.activeFile.value

    if (!file) {
      throw new Error('Missing active workspace file')
    }

    session.updateContent(file.id, file.content + '\n')

    await nextTick()
    await ready()

    expect(layout.classList.contains(expandedClass)).toBe(false)

    await togglePlaygroundGraph(root, false)

    expect(layout.classList.contains(expandedClass)).toBe(true)
    expect(get('textarea') === editor).toBe(true)

    await togglePlaygroundGraph(root, true)

    expect(layout.classList.contains(expandedClass)).toBe(false)
    expect(get('textarea') === editor).toBe(true)
  })
})

it('reveals the source editor when navigating from an expanded graph', async () => {
  simulatePlaygroundGraphMeasurements()
  prepareInspectorWorkspace()

  const { root, get, view, ready } = mountWorkspacePage()

  await view('graph')
  await ready()

  const layout = get('.ui-workspace-layout')
  const expandedClass = 'ui-workspace-layout--inspector-expanded'
  const workspace = session.workspace.value
  const revision = session.editorRevision.value

  expect(session.activeFile.value?.name).toBe('index.html')

  await togglePlaygroundGraph(root, false)

  expect(layout.classList.contains(expandedClass)).toBe(true)

  get('[data-node-id][aria-label=".first Class definition"]').click()

  await nextTick()

  const source = Array.from(
    root.querySelectorAll<HTMLButtonElement>(
      '[aria-label="Graph relationships"] button.ui-source-location',
    ),
  ).find((button) =>
    button
      .querySelector('.ui-source-location__label')
      ?.textContent?.trim()
      .startsWith('styles.css:'),
  )

  if (!source) {
    throw new Error('Missing graph source location for styles.css')
  }

  expect(source.disabled).toBe(false)

  source.focus()
  source.click()

  await nextTick()
  await nextTick()

  expect(layout.classList.contains(expandedClass)).toBe(false)

  const editor = get<HTMLTextAreaElement>('textarea')

  expect(session.activeFile.value?.name).toBe('styles.css')
  expect(editor.getAttribute('aria-label')).toBe('styles.css')
  expect(document.activeElement === editor).toBe(true)
  expect(editor.selectionEnd).toBeGreaterThan(editor.selectionStart)
  expect(editor.value.slice(editor.selectionStart, editor.selectionEnd)).toContain('first')

  expect(get<HTMLInputElement>('.ui-inspector-panel input[value="graph"]').checked).toBe(true)

  expect(get('.ui-dependency-graph')).toBeTruthy()
  expect(session.workspace.value === workspace).toBe(true)
  expect(session.editorRevision.value).toBe(revision)
})
