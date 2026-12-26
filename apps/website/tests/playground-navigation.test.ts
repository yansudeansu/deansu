import { expect, it, onTestFinished, vi } from 'vitest'
import { createApp, nextTick } from 'vue'
import PlaygroundPage from '../src/pages/PlaygroundPage.vue'
import {
  createPlaygroundAnalysis,
  type PlaygroundAnalysisUpdate,
} from '../src/playground/analysis.js'
import { createPlaygroundWorkspace } from '../src/playground/workspace.js'

vi.mock('../src/playground/analysis.js', async (importOriginal) => {
  const actual = await importOriginal<typeof import('../src/playground/analysis.js')>()

  return {
    ...actual,
    createPlaygroundAnalysis: vi.fn(actual.createPlaygroundAnalysis),
  }
})

vi.mock('@deansu/ui/editor', async () => {
  const { defineComponent, h, shallowRef } = await import('vue')

  return {
    UiCodeEditor: defineComponent({
      props: { modelValue: String, label: String },
      emits: ['update:modelValue'],
      setup(props, { expose, emit }) {
        const input = shallowRef<HTMLTextAreaElement>()

        expose({
          selectRange(start: number, end: number) {
            input.value?.focus()
            input.value?.setSelectionRange(start, end)
          },
        })

        return () =>
          h('textarea', {
            ref: input,
            'aria-label': props.label,
            value: props.modelValue,
            onInput: () => emit('update:modelValue', input.value?.value),
          })
      },
    }),
  }
})

function readPreviewCss(source: string): string {
  const preview = new DOMParser().parseFromString(source, 'text/html')
  const prefix = 'data:text/css;charset=utf-8,'

  return Array.from(preview.querySelectorAll('link[rel="stylesheet"]'), (link) => {
    const href = link.getAttribute('href')

    if (!href?.startsWith(prefix)) {
      throw new Error('Expected an encoded local stylesheet')
    }

    return decodeURIComponent(href.slice(prefix.length))
  }).join('\n')
}

it('navigates from all three panels and disables previous results during edits', async () => {
  const root = document.createElement('div')
  document.body.append(root)

  const app = createApp(PlaygroundPage)
  app.mount(root)

  function get(selector: string) {
    const element = root.querySelector<HTMLElement>(selector)

    if (!element) {
      throw new Error('Missing ' + selector)
    }

    return element
  }

  async function tab(value: string) {
    const option = get('.analysis-results input[type="radio"][value="' + value + '"]')

    option.click()
    await nextTick()

    expect(option.matches(':checked')).toBe(true)
  }

  async function jump(filename: string, label: string) {
    get('button[aria-label^="Go to ' + filename + ':"]').click()
    await nextTick()

    const editor = document.activeElement

    if (!(editor instanceof HTMLTextAreaElement)) {
      throw new Error('Editor did not receive focus.')
    }

    expect(editor.getAttribute('aria-label')).toBe(label)

    expect(
      root.querySelector('.ui-file-tabs__tab[aria-selected="true"]')?.textContent?.trim(),
    ).toBe(filename)

    expect(editor.closest('[role="tabpanel"]')?.hasAttribute('hidden')).toBe(false)

    return editor.value.slice(editor.selectionStart, editor.selectionEnd)
  }

  try {
    get('.playground__actions input[value="cascade"]').click()
    await nextTick()

    await vi.waitFor(() => {
      expect(root.querySelector('summary')).not.toBeNull()
    })

    expect(
      Array.from(
        root.querySelectorAll('.playground__workspace .playground__panel-heading'),
        (heading) => heading.textContent?.trim(),
      ),
    ).toEqual(['Preview', 'Static analysis', 'Source'])

    expect(get('input[value="explorer"]').matches(':checked')).toBe(true)

    const input = get('.analysis-results input[type="search"]')

    if (!(input instanceof HTMLInputElement)) {
      throw new Error('Missing Explorer filter')
    }

    const filterNames = async (value: string) => {
      input.value = value
      input.dispatchEvent(new Event('input', { bubbles: true }))
      await nextTick()
    }

    const names = () =>
      Array.from(root.querySelectorAll('.analysis-results__name'), (item) =>
        item.textContent?.trim(),
      )

    expect(names()).toContain('.actions')
    expect(names()).toContain('--color-primary')

    await filterNames(' .ACTIONS ')

    expect(names()).toEqual(['.actions'])

    get('.analysis-results__finding summary').click()

    expect(await jump('global.css', 'CSS source: global.css')).toContain('actions')
    expect(await jump('index.html', 'HTML source')).toContain('actions')

    await filterNames('no-such-name')

    expect(names()).toEqual([])
    expect(root.textContent).toContain('No names match this filter.')

    await filterNames('--color-primary')

    expect(names()).toContain('--color-primary')
    expect(names()).not.toContain('.actions')

    get('.analysis-results__finding summary').click()

    expect(await jump('tokens.css', 'CSS source: tokens.css')).toContain('--color-primary')

    await filterNames('')

    expect(names()).toContain('.actions')

    await tab('cascade')

    expect(await jump('index.html', 'HTML source')).toContain('button')

    expect(await jump('buttons.css', 'CSS source: buttons.css')).toContain('background-color')

    const html = get('textarea[aria-label="HTML source"]')

    if (!(html instanceof HTMLTextAreaElement)) {
      throw new Error('Missing HTML editor.')
    }

    html.value = '<p id="one" id="two">Project settings</p>'
    html.dispatchEvent(new Event('input', { bubbles: true }))

    await nextTick()

    expect(get('button[aria-label^="Go to index.html:"]').hasAttribute('disabled')).toBe(true)
    expect(get('button[aria-label^="Go to buttons.css:"]').hasAttribute('disabled')).toBe(true)

    await tab('diagnostics')

    await vi.waitFor(() => {
      expect(root.textContent).toContain('html-duplicate-attribute')
    })

    await jump('index.html', 'HTML source')
  } finally {
    app.unmount()
    root.remove()
  }
})

it('preserves independent project drafts and resets only the active project', async () => {
  const root = document.createElement('div')
  document.body.append(root)

  const app = createApp(PlaygroundPage)
  app.mount(root)

  function get<T extends HTMLElement>(selector: string): T {
    const element = root.querySelector<T>(selector)

    if (!element) {
      throw new Error('Missing ' + selector)
    }

    return element
  }

  function editor(language: 'HTML' | 'CSS') {
    const label = language === 'HTML' ? 'HTML source' : 'CSS source: index.css'
    return get<HTMLTextAreaElement>('textarea[aria-label="' + label + '"]')
  }

  function resetButton() {
    return get<HTMLButtonElement>('.playground__actions button')
  }

  async function reset() {
    resetButton().click()
    await nextTick()

    const confirm = Array.from(root.querySelectorAll<HTMLButtonElement>('dialog button')).find(
      (button) => button.textContent?.trim() === 'Reset workspace',
    )

    expect(confirm).toBeDefined()
    confirm?.click()
    await nextTick()
  }

  async function select(id: string) {
    const option = get<HTMLInputElement>('.playground__actions input[value="' + id + '"]')

    option.click()
    await nextTick()

    expect(option.checked).toBe(true)
  }

  async function edit(language: 'HTML' | 'CSS', value: string) {
    const input = editor(language)

    input.value = value
    input.dispatchEvent(new Event('input', { bubbles: true }))

    await nextTick()
  }

  try {
    expect(get<HTMLInputElement>('.playground__actions input[value="blank"]').checked).toBe(true)
    expect(editor('HTML').value).toBe('')
    expect(editor('CSS').value).toBe('')
    expect(root.querySelectorAll('.playground__actions input[type="radio"]')).toHaveLength(4)

    await select('cascade')

    expect(resetButton().disabled).toBe(true)

    const originalHtml = editor('HTML').value
    const originalCss = editor('CSS').value

    await edit('HTML', '<p class="custom">Custom project</p>')
    await edit('CSS', '.custom { color: purple; }')

    expect(resetButton().disabled).toBe(false)

    await select('notifications')

    expect(editor('HTML').value).toContain('Changes saved.')
    expect(editor('CSS').value).toContain('./variants.css')
    expect(resetButton().disabled).toBe(true)

    expect(get<HTMLIFrameElement>('iframe').srcdoc).toContain('Changes saved.')
    expect(get<HTMLIFrameElement>('iframe').srcdoc).not.toContain('Custom project')

    const notificationHtml = editor('HTML').value
    const notificationCss = editor('CSS').value

    await edit('HTML', '<p>Edited notification</p>')
    await edit('CSS', 'p { color: green; }')

    await select('theme')

    expect(editor('HTML').value).toContain('Colour palette')
    expect(editor('CSS').value).toContain('./tokens.css')
    expect(resetButton().disabled).toBe(true)

    await select('cascade')

    expect(editor('HTML').value).toBe('<p class="custom">Custom project</p>')
    expect(editor('CSS').value).toBe('.custom { color: purple; }')
    expect(resetButton().disabled).toBe(false)

    await vi.waitFor(() => {
      expect(root.textContent).toContain('.custom')
    })

    expect(root.textContent).not.toContain('.notification')

    await reset()

    expect(editor('HTML').value).toBe(originalHtml)
    expect(editor('CSS').value).toBe(originalCss)
    expect(resetButton().disabled).toBe(true)

    await select('notifications')

    expect(editor('HTML').value).toBe('<p>Edited notification</p>')
    expect(editor('CSS').value).toBe('p { color: green; }')

    await reset()

    expect(editor('HTML').value).toBe(notificationHtml)
    expect(editor('CSS').value).toBe(notificationCss)
    expect(resetButton().disabled).toBe(true)

    await select('cascade')

    expect(editor('HTML').value).toBe(originalHtml)
    expect(editor('CSS').value).toBe(originalCss)
  } finally {
    app.unmount()
    root.remove()
  }
})

it('creates, imports, renames and removes virtual stylesheets', async () => {
  const root = document.createElement('div')
  document.body.append(root)
  const app = createApp(PlaygroundPage)
  app.mount(root)

  function get<T extends HTMLElement>(selector: string): T {
    const element = root.querySelector<T>(selector)

    if (!element) {
      throw new Error('Missing ' + selector)
    }

    return element
  }

  function editor(filename: string) {
    const label = filename === 'index.html' ? 'HTML source' : 'CSS source: ' + filename

    return get<HTMLTextAreaElement>('textarea[aria-label="' + label + '"]')
  }

  function fileTab(filename: string) {
    const tab = Array.from(root.querySelectorAll<HTMLButtonElement>('.ui-file-tabs__tab')).find(
      (item) => item.textContent?.trim() === filename,
    )

    if (!tab) {
      throw new Error('Missing tab ' + filename)
    }

    return tab
  }

  async function openFile(filename: string) {
    fileTab(filename).click()
    await nextTick()
    expect(fileTab(filename).getAttribute('aria-selected')).toBe('true')
  }

  async function edit(filename: string, value: string) {
    const input = editor(filename)
    input.value = value
    input.dispatchEvent(new Event('input', { bubbles: true }))
    await nextTick()
  }

  async function select(id: string) {
    get('.playground__actions input[value="' + id + '"]').click()
    await nextTick()
  }

  function preview() {
    return get<HTMLIFrameElement>('iframe').srcdoc
  }

  function dialogButton(name: string) {
    const button = Array.from(root.querySelectorAll<HTMLButtonElement>('dialog button')).find(
      (item) => item.textContent?.trim() === name,
    )

    if (!button) {
      throw new Error('Missing dialog button ' + name)
    }

    return button
  }

  function key(element: HTMLElement, value: string) {
    element.dispatchEvent(
      new KeyboardEvent('keydown', {
        key: value,
        bubbles: true,
        cancelable: true,
      }),
    )
  }

  async function add() {
    get('button[aria-label="Add stylesheet"]').click()
    await nextTick()
    await nextTick()

    return get<HTMLInputElement>('.ui-file-tabs__filename')
  }

  async function rename(input: HTMLInputElement, value: string) {
    input.value = value
    input.dispatchEvent(new Event('input', { bubbles: true }))
    key(input, 'Enter')
    await nextTick()
  }

  try {
    expect(fileTab('index.html').getAttribute('aria-selected')).toBe('true')
    expect(fileTab('index.html').querySelector('.ui-file-tabs__close')).toBeNull()
    expect(fileTab('index.html').hasAttribute('aria-keyshortcuts')).toBe(false)
    expect(fileTab('index.css').querySelector('.ui-file-tabs__close')).toBeNull()
    expect(fileTab('index.css').hasAttribute('aria-keyshortcuts')).toBe(false)

    const input = await add()

    await rename(input, 'index.css')
    expect(input.getAttribute('aria-invalid')).toBe('true')

    await rename(input, 'buttons.css')
    expect(fileTab('buttons.css').getAttribute('aria-selected')).toBe('true')

    await edit('index.html', '<button class="demo">Example</button>')
    await edit('buttons.css', '.demo { color: red; }')

    await vi.waitFor(() => {
      expect(preview()).toContain('Example')
      expect(readPreviewCss(preview())).not.toContain('.demo { color: red; }')
    })

    await openFile('index.css')
    await edit('index.css', "@import './buttons.css';")

    await vi.waitFor(() => {
      expect(readPreviewCss(preview())).toContain('.demo { color: red; }')
    })

    await openFile('buttons.css')
    key(fileTab('buttons.css'), 'F2')
    await nextTick()

    await rename(get<HTMLInputElement>('.ui-file-tabs__filename'), 'controls.css')

    expect(editor('controls.css').value).toBe('.demo { color: red; }')
    expect(editor('index.css').value).toBe("@import './buttons.css';")

    await vi.waitFor(() => {
      expect(readPreviewCss(preview())).not.toContain('.demo { color: red; }')
    })

    await openFile('index.css')
    await edit('index.css', "@import './controls.css';")

    await vi.waitFor(() => {
      expect(readPreviewCss(preview())).toContain('.demo { color: red; }')
    })

    await openFile('controls.css')
    await select('cascade')
    await select('blank')

    expect(fileTab('controls.css').getAttribute('aria-selected')).toBe('true')
    expect(editor('controls.css').value).toBe('.demo { color: red; }')
    expect(editor('index.css').value).toBe("@import './controls.css';")

    const extra = await add()
    await rename(extra, 'empty.css')

    fileTab('empty.css').querySelector<HTMLElement>('.ui-file-tabs__close')?.click()
    await nextTick()

    expect(root.querySelector('textarea[aria-label="CSS source: empty.css"]')).toBeNull()
    expect(get<HTMLDialogElement>('dialog').open).toBe(false)

    await openFile('controls.css')
    key(fileTab('controls.css'), 'Delete')
    await nextTick()

    expect(get<HTMLDialogElement>('dialog').open).toBe(true)

    dialogButton('Cancel').click()
    await nextTick()

    expect(editor('controls.css').value).toBe('.demo { color: red; }')

    fileTab('controls.css').querySelector<HTMLElement>('.ui-file-tabs__close')?.click()
    await nextTick()

    dialogButton('Remove file').click()
    await nextTick()

    expect(root.querySelector('textarea[aria-label="CSS source: controls.css"]')).toBeNull()
    expect(fileTab('index.css').getAttribute('aria-selected')).toBe('true')
    expect(editor('index.css').value).toBe("@import './controls.css';")

    await vi.waitFor(() => {
      expect(readPreviewCss(preview())).not.toContain('.demo { color: red; }')
    })

    get('.playground__actions button').click()
    await nextTick()

    dialogButton('Cancel').click()
    await nextTick()

    expect(editor('index.html').value).toContain('Example')

    get('.playground__actions button').click()
    await nextTick()

    dialogButton('Reset workspace').click()
    await nextTick()

    expect(editor('index.html').value).toBe('')
    expect(editor('index.css').value).toBe('')
    expect(root.querySelectorAll('.ui-file-tabs__tab')).toHaveLength(2)
    expect(fileTab('index.html').getAttribute('aria-selected')).toBe('true')
  } finally {
    app.unmount()
    root.remove()
  }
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

  return { root, get }
}

it('recovers from an analysis failure without confirming a reset of an unchanged workspace', async () => {
  const actual = createPlaygroundAnalysis()
  const analyze = vi.fn(actual.analyze).mockRejectedValueOnce(new Error('Analysis failed'))
  vi.mocked(createPlaygroundAnalysis).mockReturnValueOnce({ analyze })

  const { root, get } = mountWorkspacePage()
  const reset = get<HTMLButtonElement>('.playground__actions button')

  await vi.waitFor(() => {
    expect(root.textContent).toContain('Analysis could not complete.')
  })

  expect(reset.disabled).toBe(false)

  reset.click()
  await nextTick()

  expect(get<HTMLDialogElement>('dialog').open).toBe(false)

  await vi.waitFor(() => {
    expect(root.textContent).toContain('2 documents, 0 style rules')
    expect(reset.disabled).toBe(true)
  })

  expect(analyze).toHaveBeenCalledTimes(2)
  expect(get<HTMLTextAreaElement>('textarea[aria-label="HTML source"]').value).toBe('')
  expect(get<HTMLTextAreaElement>('textarea[aria-label="CSS source: index.css"]').value).toBe('')
})

it.each(['completed', 'rejected'] as const)(
  'ignores a %s analysis from an earlier workspace',
  async (outcome) => {
    const actual = createPlaygroundAnalysis()
    const previous = await actual.analyze(createPlaygroundWorkspace())
    expect(previous.kind).toBe('completed')

    let settle: (() => void) | undefined
    const pending = new Promise<PlaygroundAnalysisUpdate>((resolve, reject) => {
      settle = () => {
        if (outcome === 'completed') {
          resolve(previous)
        } else {
          reject(new Error('Outdated analysis failed'))
        }
      }
    })
    const analyze = vi.fn(actual.analyze).mockReturnValueOnce(pending)

    vi.mocked(createPlaygroundAnalysis).mockReturnValueOnce({ analyze })

    const { root, get } = mountWorkspacePage()

    await vi.waitFor(() => {
      expect(analyze).toHaveBeenCalledTimes(1)
    })

    const editor = get<HTMLTextAreaElement>('textarea[aria-label="HTML source"]')
    editor.value = '<p class="fresh">Current document</p>'
    editor.dispatchEvent(new Event('input', { bubbles: true }))

    await vi.waitFor(() => {
      expect(root.textContent).toContain('.fresh')
      expect(get('.analysis-results__body').getAttribute('aria-busy')).toBe('false')
    })

    if (!settle) {
      throw new Error('Missing deferred analysis')
    }

    settle()
    await pending.catch(() => undefined)
    await nextTick()

    expect(root.textContent).toContain('.fresh')
    expect(root.textContent).not.toContain('Analysis could not complete.')
    expect(get('.analysis-results__body').getAttribute('aria-busy')).toBe('false')
    expect(analyze).toHaveBeenCalledTimes(2)
  },
)

it('avoids filename collisions and preserves the active editor when removing an inactive file', async () => {
  const { root, get } = mountWorkspacePage()

  async function add() {
    get('button[aria-label="Add stylesheet"]').click()
    await nextTick()
    await nextTick()

    return get<HTMLInputElement>('.ui-file-tabs__filename')
  }

  async function rename(input: HTMLInputElement, name: string) {
    input.value = name
    input.dispatchEvent(new Event('input', { bubbles: true }))
    input.dispatchEvent(
      new KeyboardEvent('keydown', {
        key: 'Enter',
        bubbles: true,
        cancelable: true,
      }),
    )

    await nextTick()
  }

  function activeTab() {
    return get<HTMLButtonElement>('.ui-file-tabs__tab[aria-selected="true"]')
  }

  await rename(await add(), 'STYLESHEET-4.css')

  const second = await add()
  expect(second.value).toBe('stylesheet-5.css')
  await rename(second, 'controls.css')

  const editor = get<HTMLTextAreaElement>('textarea[aria-label="CSS source: controls.css"]')
  editor.value = '.control { color: red; }'
  editor.dispatchEvent(new Event('input', { bubbles: true }))
  await nextTick()

  const inactive = Array.from(root.querySelectorAll<HTMLButtonElement>('.ui-file-tabs__tab')).find(
    (tab) => tab.textContent?.trim() === 'STYLESHEET-4.css',
  )
  const close = inactive?.querySelector<HTMLElement>('.ui-file-tabs__close')

  if (!inactive || !close) {
    throw new Error('Missing close control for inactive file')
  }

  expect(activeTab().textContent?.trim()).toBe('controls.css')

  inactive.focus()
  close.click()
  await nextTick()

  expect(root.querySelector('textarea[aria-label="CSS source: STYLESHEET-4.css"]')).toBeNull()
  expect(get<HTMLDialogElement>('dialog').open).toBe(false)
  expect(activeTab().textContent?.trim()).toBe('controls.css')
  expect(document.activeElement).toBe(activeTab())
  expect(get<HTMLTextAreaElement>('textarea[aria-label="CSS source: controls.css"]').value).toBe(
    '.control { color: red; }',
  )
})

it('navigates graph relationships and protects source navigation during edits', async () => {
  const { root, get } = mountWorkspacePage()

  get('.playground__actions input[value="cascade"]').click()
  await nextTick()

  await vi.waitFor(() => {
    expect(root.textContent).toContain('.button')
    expect(get('.analysis-results__body').getAttribute('aria-busy')).toBe('false')
  })

  get('.analysis-results input[value="graph"]').click()
  await nextTick()

  const graph = get('.playground-dependency-graph')

  const selectPresentation = async (value: 'graph' | 'list') => {
    get('.playground-dependency-graph input[value="' + value + '"]').click()
    await nextTick()
  }

  const selection = () => graph.querySelector<HTMLElement>('[aria-label="Selected graph node"]')

  const symbol = Array.from(graph.querySelectorAll<HTMLButtonElement>('[data-node-id]')).find(
    (button) => button.getAttribute('aria-label') === '.button, Class',
  )

  if (!symbol) {
    throw new Error('Missing button class symbol')
  }

  symbol.click()
  await nextTick()

  expect(selection()?.textContent).toContain('.button')
  expect(selection()?.textContent).toContain('Relationships')
  expect(selection()?.textContent).toContain('Defines')
  expect(selection()?.textContent).toContain('References')

  await selectPresentation('list')

  expect(selection()?.textContent).toContain('.button')

  await selectPresentation('graph')

  expect(selection()?.textContent).toContain('.button')

  const source = get<HTMLButtonElement>(
    '[aria-label="Selected graph node"] button[aria-label^="Go to buttons.css:"]',
  )

  source.click()
  await nextTick()

  const editor = get<HTMLTextAreaElement>('textarea[aria-label="CSS source: buttons.css"]')

  expect(document.activeElement).toBe(editor)
  expect(editor.value.slice(editor.selectionStart, editor.selectionEnd)).toContain('button')

  expect(root.querySelector('.ui-file-tabs__tab[aria-selected="true"]')?.textContent?.trim()).toBe(
    'buttons.css',
  )

  editor.value = '.replacement { color: purple; }'
  editor.dispatchEvent(new Event('input', { bubbles: true }))
  await nextTick()

  expect(source.disabled).toBe(true)
  expect(get('.analysis-results__body').getAttribute('aria-busy')).toBe('true')

  await vi.waitFor(() => {
    expect(get('.analysis-results__body').getAttribute('aria-busy')).toBe('false')
  })

  expect(selection()?.textContent).toContain('.button')

  expect(selection()?.querySelector('button[aria-label^="Go to buttons.css:"]')).toBeNull()
})
