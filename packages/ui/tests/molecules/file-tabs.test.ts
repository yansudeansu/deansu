import { afterEach, describe, expect, it, vi } from 'vitest'
import { createApp, h, nextTick, ref, type App as VueApplication } from 'vue'
import { UiFileTabs, UiIconButton, type UiFileTab } from '../../src/index.js'

const files: readonly UiFileTab[] = [
  { id: 2, label: 'tokens.css', closable: true, renamable: true },
  { id: 3, label: 'global.css', closable: true, renamable: true },
  { id: 4, label: 'buttons.css', closable: true, renamable: true },
]

const mountedApplications: {
  readonly app: VueApplication
  readonly container: HTMLDivElement
}[] = []

function mountTabs(
  options: {
    readonly files?: readonly UiFileTab[]
    readonly selected?: number | null
    readonly fill?: boolean
    readonly empty?: boolean
    readonly renderEmpty?: () => ReturnType<typeof h>
    readonly actions?: boolean
    readonly validateRename?: (id: number, name: string) => string | undefined
  } = {},
) {
  const container = document.createElement('div')
  const selection = ref<number | null>(options.selected === undefined ? 2 : options.selected)
  const items = ref<readonly UiFileTab[]>(options.files ?? files)

  const onUpdate = vi.fn<(value: number) => void>()
  const onRename = vi.fn<(value: number) => void>()
  const onCommitRename = vi.fn<(id: number, name: string) => void>()
  const onClose = vi.fn<(value: number) => void>()
  const onAdd = vi.fn<() => void>()

  const app = createApp({
    render: () =>
      h(
        UiFileTabs,
        {
          label: 'Stylesheets',
          files: items.value,
          modelValue: selection.value,
          ...(options.fill === undefined ? {} : { fill: options.fill }),
          'onUpdate:modelValue': (value: number) => {
            selection.value = value
            onUpdate(value)
          },
          onRename,
          'onCommit-rename': onCommitRename,
          onClose,
          ...(options.validateRename ? { validateRename: options.validateRename } : {}),
        },
        {
          default: ({ file }: { file: UiFileTab }) =>
            h('textarea', {
              'aria-label': file.label,
            }),
          ...(options.renderEmpty
            ? { empty: options.renderEmpty }
            : options.empty
              ? { empty: () => h('p', 'Select or create a file.') }
              : {}),
          ...(options.actions
            ? {
                actions: () =>
                  h(UiIconButton, {
                    icon: 'plus',
                    label: 'Add stylesheet',
                    size: 'sm',
                    onClick: onAdd,
                  }),
              }
            : {}),
        },
      ),
  })

  document.body.append(container)
  app.mount(container)

  mountedApplications.push({ app, container })

  function getTabs() {
    return Array.from(container.querySelectorAll<HTMLButtonElement>('[role="tab"]'))
  }

  function getPanels() {
    return Array.from(container.querySelectorAll<HTMLElement>('[role="tabpanel"]'))
  }

  function getTab(label: string): HTMLButtonElement {
    const tab = getTabs().find((item) => item.textContent?.trim() === label)

    if (!tab) {
      throw new Error(`Missing file tab: ${label}`)
    }

    return tab
  }

  return {
    container,
    selection,
    items,
    onUpdate,
    onRename,
    onCommitRename,
    onClose,
    onAdd,
    getTabs,
    getPanels,
    getTab,
  }
}

function pressKey(
  element: HTMLElement,
  key: string,
  modifiers: KeyboardEventInit = {},
): KeyboardEvent {
  const event = new KeyboardEvent('keydown', {
    key,
    bubbles: true,
    cancelable: true,
    ...modifiers,
  })

  element.dispatchEvent(event)

  return event
}

afterEach(() => {
  mountedApplications.splice(0).forEach(({ app, container }) => {
    app.unmount()
    container.remove()
  })

  vi.restoreAllMocks()
})

describe('UiFileTabs', () => {
  it('skips disabled empty state actions when restoring focus', async () => {
    const { container, getTab, items, selection, onClose, onUpdate } = mountTabs({
      files: files.slice(0, 1),
      renderEmpty: () =>
        h('div', [
          h('button', { disabled: true }, 'Unavailable'),
          h('button', { id: 'available-action' }, 'Open file'),
        ]),
    })

    const tab = getTab('tokens.css')
    tab.focus()
    pressKey(tab, 'Delete')

    expect(onClose).toHaveBeenCalledExactlyOnceWith(2)

    items.value = []
    selection.value = null

    await nextTick()
    await nextTick()

    expect(tab.isConnected).toBe(false)
    expect(document.activeElement).toBe(container.querySelector('#available-action'))
    expect(onUpdate).not.toHaveBeenCalled()
  })

  it('skips empty state actions excluded from sequential keyboard navigation', async () => {
    const { container, getTab, items, selection } = mountTabs({
      files: files.slice(0, 1),
      renderEmpty: () =>
        h('div', [
          h('button', { tabindex: -1 }, 'Excluded button'),
          h('a', { href: '#excluded', tabindex: -1 }, 'Excluded link'),
          h('button', { id: 'available-action' }, 'Open file'),
        ]),
    })

    const tab = getTab('tokens.css')
    tab.focus()
    pressKey(tab, 'Delete')

    items.value = []
    selection.value = null

    await nextTick()
    await nextTick()

    expect(tab.isConnected).toBe(false)
    expect(document.activeElement).toBe(container.querySelector('#available-action'))
  })

  it('skips empty state actions inside unavailable containers', async () => {
    const { container, getTab, items, selection } = mountTabs({
      files: files.slice(0, 1),
      renderEmpty: () =>
        h('div', [
          h('div', { hidden: true }, [h('button', 'Hidden action')]),
          h('div', { inert: true }, [h('button', 'Inert action')]),
          h('div', { 'aria-hidden': 'true' }, [h('button', 'Accessibility-hidden action')]),
          h('div', { 'aria-disabled': 'true' }, [h('button', 'Accessibility-disabled action')]),
          h('button', { id: 'available-action' }, 'Open file'),
        ]),
    })

    const tab = getTab('tokens.css')
    tab.focus()
    pressKey(tab, 'Delete')

    items.value = []
    selection.value = null

    await nextTick()
    await nextTick()

    expect(tab.isConnected).toBe(false)
    expect(document.activeElement).toBe(container.querySelector('#available-action'))
  })

  it('focuses the empty state container when every action is unavailable', async () => {
    const { container, getTab, items, selection, onUpdate } = mountTabs({
      files: files.slice(0, 1),
      renderEmpty: () =>
        h('div', [
          h('button', { disabled: true }, 'Disabled action'),
          h('button', { tabindex: -1 }, 'Excluded action'),
          h('div', { hidden: true }, [h('button', 'Hidden action')]),
          h('button', { 'aria-disabled': 'true' }, 'Unavailable action'),
        ]),
    })

    const tab = getTab('tokens.css')
    tab.focus()
    pressKey(tab, 'Delete')

    items.value = []
    selection.value = null

    await nextTick()
    await nextTick()

    const empty = container.querySelector<HTMLElement>('.ui-file-tabs__empty')

    expect(tab.isConnected).toBe(false)
    expect(empty).not.toBeNull()
    expect(empty?.tabIndex).toBe(-1)
    expect(document.activeElement).toBe(empty)
    expect(onUpdate).not.toHaveBeenCalled()
  })

  it('provides a keyboard tab stop when no file is selected', () => {
    const { container, getTabs, getPanels } = mountTabs({
      selected: null,
      empty: true,
    })

    expect(getTabs().map((tab) => tab.tabIndex)).toEqual([0, -1, -1])
    expect(getTabs().map((tab) => tab.getAttribute('aria-selected'))).toEqual([
      'false',
      'false',
      'false',
    ])
    expect(getPanels().every((panel) => panel.hidden)).toBe(true)
    expect(container.querySelector('.ui-file-tabs__empty')?.textContent).toBe(
      'Select or create a file.',
    )
  })

  it('selects a file from an empty selection', async () => {
    const { container, getTab, getPanels, selection, onUpdate } = mountTabs({
      selected: null,
      empty: true,
    })

    getTab('global.css').click()
    await nextTick()

    expect(selection.value).toBe(3)
    expect(onUpdate).toHaveBeenCalledExactlyOnceWith(3)
    expect(getTab('global.css').tabIndex).toBe(0)
    expect(getPanels().map((panel) => panel.hidden)).toEqual([true, false, true])
    expect(container.querySelector('.ui-file-tabs__empty')).toBeNull()
  })

  it('responds to externally cleared selection without unmounting panels', async () => {
    const { container, selection, getTabs, getPanels, onUpdate } = mountTabs({
      empty: true,
    })

    const originalPanels = getPanels()

    selection.value = null
    await nextTick()

    expect(getTabs().map((tab) => tab.tabIndex)).toEqual([0, -1, -1])
    expect(getPanels().every((panel) => panel.hidden)).toBe(true)
    expect(container.querySelector('.ui-file-tabs__empty')).not.toBeNull()
    expect(onUpdate).not.toHaveBeenCalled()

    getPanels().forEach((panel, index) => {
      expect(panel).toBe(originalPanels[index])
    })

    selection.value = 2
    await nextTick()

    expect(getPanels()[0]).toBe(originalPanels[0])
    expect(getPanels()[0]?.hidden).toBe(false)
    expect(container.querySelector('.ui-file-tabs__empty')).toBeNull()
  })

  it('retains file creation actions when no files remain', () => {
    const { container, getTabs, getPanels, onAdd } = mountTabs({
      files: [],
      selected: null,
      actions: true,
      empty: true,
    })

    expect(getTabs()).toHaveLength(0)
    expect(getPanels()).toHaveLength(0)
    expect(container.querySelector('[role="tablist"]')).toBeNull()
    expect(container.querySelector('.ui-file-tabs__header')).not.toBeNull()
    expect(container.querySelector('.ui-file-tabs__empty')?.textContent).toBe(
      'Select or create a file.',
    )

    const add = container.querySelector<HTMLButtonElement>('button[aria-label="Add stylesheet"]')

    expect(add).not.toBeNull()

    add?.click()

    expect(onAdd).toHaveBeenCalledTimes(1)
  })

  it('omits the header when there are neither files nor actions', () => {
    const { container, getTabs, getPanels } = mountTabs({
      files: [],
      selected: null,
      empty: true,
    })

    expect(getTabs()).toHaveLength(0)
    expect(getPanels()).toHaveLength(0)
    expect(container.querySelector('.ui-file-tabs__header')).toBeNull()
    expect(container.querySelector('.ui-file-tabs__empty')?.textContent).toBe(
      'Select or create a file.',
    )
  })

  it('supports optional fill presentation', () => {
    const normal = mountTabs()
    const filled = mountTabs({ fill: true })

    expect(normal.container.querySelector('.ui-file-tabs--fill')).toBeNull()
    expect(filled.container.querySelector('.ui-file-tabs--fill')).not.toBeNull()
  })

  it('renders a labelled tab list with filenames in source order', () => {
    const { container, getTabs } = mountTabs()

    const list = container.querySelector('[role="tablist"]')

    expect(list?.getAttribute('aria-label')).toBe('Stylesheets')

    expect(getTabs().map((tab) => tab.textContent?.trim())).toEqual([
      'tokens.css',
      'global.css',
      'buttons.css',
    ])
  })

  it('provides one selected tab and one tab stop', () => {
    const { getTabs } = mountTabs({ selected: 3 })

    expect(getTabs().map((tab) => tab.getAttribute('aria-selected'))).toEqual([
      'false',
      'true',
      'false',
    ])

    expect(getTabs().map((tab) => tab.tabIndex)).toEqual([-1, 0, -1])
  })

  it('associates every tab with its corresponding panel', () => {
    const { getTabs, getPanels } = mountTabs()

    const tabs = getTabs()
    const panels = getPanels()

    expect(panels).toHaveLength(tabs.length)

    tabs.forEach((tab, index) => {
      const panel = panels[index]

      expect(tab.id).toBeTruthy()
      expect(panel?.id).toBeTruthy()
      expect(tab.getAttribute('aria-controls')).toBe(panel?.id)
      expect(panel?.getAttribute('aria-labelledby')).toBe(tab.id)
    })
  })

  it('shows only the active panel', () => {
    const { getPanels } = mountTabs({ selected: 3 })

    expect(getPanels().map((panel) => panel.hidden)).toEqual([true, false, true])
  })

  it('selects a file when its tab is clicked', async () => {
    const { getTab, getPanels, selection, onUpdate } = mountTabs()

    getTab('buttons.css').click()

    await nextTick()

    expect(selection.value).toBe(4)
    expect(onUpdate).toHaveBeenCalledExactlyOnceWith(4)
    expect(getTab('buttons.css').getAttribute('aria-selected')).toBe('true')

    expect(getPanels().map((panel) => panel.hidden)).toEqual([true, true, false])
  })

  it('avoids redundant selection updates', () => {
    const { getTab, onUpdate } = mountTabs()

    getTab('tokens.css').click()

    expect(onUpdate).not.toHaveBeenCalled()
  })

  it('responds to externally controlled selection changes', async () => {
    const { selection, getTab, getPanels, onUpdate } = mountTabs()

    selection.value = 4

    await nextTick()

    expect(getTab('buttons.css').tabIndex).toBe(0)
    expect(getTab('tokens.css').tabIndex).toBe(-1)
    expect(getPanels()[2]?.hidden).toBe(false)
    expect(onUpdate).not.toHaveBeenCalled()
  })

  it('keeps inactive panel contents mounted', async () => {
    const { getTab, getPanels } = mountTabs()

    const editor = getPanels()[0]?.querySelector('textarea')

    if (!editor) {
      throw new Error('Missing editor')
    }

    editor.value = 'body { color: red; }'
    editor.setSelectionRange(7, 12)

    getTab('buttons.css').click()

    await nextTick()

    expect(getPanels()[0]?.querySelector('textarea')).toBe(editor)
    expect(getPanels()[0]?.hidden).toBe(true)

    getTab('tokens.css').click()

    await nextTick()

    expect(getPanels()[0]?.querySelector('textarea')).toBe(editor)
    expect(editor.value).toBe('body { color: red; }')
    expect(editor.selectionStart).toBe(7)
    expect(editor.selectionEnd).toBe(12)
  })

  it('preserves panel identity when a file is renamed', async () => {
    const { items, getTab, getPanels } = mountTabs()

    const original = getPanels()[0]

    items.value = items.value.map((file) =>
      file.id === 2 ? { ...file, label: 'variables.css' } : file,
    )

    await nextTick()

    expect(getTab('variables.css').getAttribute('aria-selected')).toBe('true')
    expect(getPanels()[0]).toBe(original)
  })

  it('preserves panel identity when files are reordered', async () => {
    const { items, getTabs, getPanels } = mountTabs()

    const original = getPanels()[0]

    items.value = [...items.value].reverse()

    await nextTick()

    expect(getTabs()[2]?.textContent?.trim()).toBe('tokens.css')
    expect(getPanels()[2]).toBe(original)
    expect(getPanels()[2]?.hidden).toBe(false)
  })

  it('requests renaming when a tab is double-clicked', () => {
    const { getTab, onRename } = mountTabs()

    getTab('global.css').dispatchEvent(new MouseEvent('dblclick', { bubbles: true }))

    expect(onRename).toHaveBeenCalledExactlyOnceWith(3)
  })

  it('renders file actions outside the tab list', () => {
    const { container, getTabs, onAdd, onUpdate } = mountTabs({
      actions: true,
    })

    const add = container.querySelector<HTMLButtonElement>('button[aria-label="Add stylesheet"]')

    expect(add).not.toBeNull()
    expect(add?.closest('[role="tablist"]')).toBeNull()
    expect(getTabs()).toHaveLength(3)
    expect(add?.querySelector('svg[aria-hidden="true"]')).not.toBeNull()

    add?.click()

    expect(onAdd).toHaveBeenCalledTimes(1)
    expect(onUpdate).not.toHaveBeenCalled()
  })

  it('omits the actions container when no actions are provided', () => {
    const { container } = mountTabs()

    expect(container.querySelector('.ui-file-tabs__actions')).toBeNull()
  })
})

describe('UiFileTabs keyboard navigation', () => {
  it.each([
    ['ArrowRight', 2, 3, 'tokens.css', 'global.css'],
    ['ArrowLeft', 3, 2, 'global.css', 'tokens.css'],
    ['ArrowRight', 4, 2, 'buttons.css', 'tokens.css'],
    ['ArrowLeft', 2, 4, 'tokens.css', 'buttons.css'],
    ['Home', 4, 2, 'buttons.css', 'tokens.css'],
    ['End', 2, 4, 'tokens.css', 'buttons.css'],
  ] as const)('handles %s from file %i to file %i', async (key, initial, expected, from, to) => {
    const { getTab, selection, onUpdate } = mountTabs({
      selected: initial,
    })

    const current = getTab(from)

    current.focus()

    const event = pressKey(current, key)

    await nextTick()

    expect(event.defaultPrevented).toBe(true)
    expect(selection.value).toBe(expected)
    expect(document.activeElement).toBe(getTab(to))
    expect(getTab(to).tabIndex).toBe(0)
    expect(current.tabIndex).toBe(-1)
    expect(onUpdate).toHaveBeenCalledExactlyOnceWith(expected)
  })

  it.each(['Tab', 'Escape', 'ArrowUp', 'ArrowDown', 'a'])(
    'leaves %s available to the browser',
    (key) => {
      const { getTab, onUpdate } = mountTabs()

      const event = pressKey(getTab('tokens.css'), key)

      expect(event.defaultPrevented).toBe(false)
      expect(onUpdate).not.toHaveBeenCalled()
    },
  )

  it.each(['altKey', 'ctrlKey', 'metaKey', 'shiftKey'] as const)(
    'preserves keyboard shortcuts using %s',
    (modifier) => {
      const { getTab, onUpdate } = mountTabs()

      const event = pressKey(getTab('tokens.css'), 'ArrowRight', {
        [modifier]: true,
      })

      expect(event.defaultPrevented).toBe(false)
      expect(onUpdate).not.toHaveBeenCalled()
    },
  )

  it('handles keyboard navigation with a single file', async () => {
    const { getTab, onUpdate } = mountTabs({
      files: [{ id: 2, label: 'styles.css' }],
    })

    const tab = getTab('styles.css')

    tab.focus()

    pressKey(tab, 'ArrowRight')
    pressKey(tab, 'ArrowLeft')

    await nextTick()

    expect(document.activeElement).toBe(tab)
    expect(tab.tabIndex).toBe(0)
    expect(onUpdate).not.toHaveBeenCalled()
  })
})

describe('UiFileTabs file management', () => {
  it('requests renaming using F2', () => {
    const { getTab, onRename, onUpdate } = mountTabs()

    const tab = getTab('tokens.css')

    tab.focus()

    const event = pressKey(tab, 'F2')

    expect(event.defaultPrevented).toBe(true)
    expect(onRename).toHaveBeenCalledExactlyOnceWith(2)
    expect(onUpdate).not.toHaveBeenCalled()
  })

  it('requests removal using Delete', () => {
    const { getTab, onClose, onUpdate } = mountTabs()

    const tab = getTab('tokens.css')

    tab.focus()

    const event = pressKey(tab, 'Delete')

    expect(event.defaultPrevented).toBe(true)
    expect(onClose).toHaveBeenCalledExactlyOnceWith(2)
    expect(onUpdate).not.toHaveBeenCalled()
  })

  it('does not remove files without confirmation from the consumer', () => {
    const { getTab, getTabs, items, onClose } = mountTabs()

    pressKey(getTab('tokens.css'), 'Delete')

    expect(onClose).toHaveBeenCalledExactlyOnceWith(2)
    expect(items.value).toHaveLength(3)
    expect(getTabs()).toHaveLength(3)
  })

  it.each([
    [2, 'tokens.css', 3, 'global.css'],
    [4, 'buttons.css', 3, 'global.css'],
  ] as const)(
    'restores focus after closing selected file %i',
    async (closedId, closedLabel, nextId, nextLabel) => {
      const { getTab, items, selection, onClose, onUpdate } = mountTabs({
        selected: closedId,
      })

      const tab = getTab(closedLabel)
      tab.focus()

      expect(document.activeElement).toBe(tab)

      pressKey(tab, 'Delete')

      expect(onClose).toHaveBeenCalledExactlyOnceWith(closedId)

      items.value = items.value.filter((file) => file.id !== closedId)
      selection.value = nextId

      await nextTick()
      await nextTick()

      expect(tab.isConnected).toBe(false)
      expect(document.activeElement).toBe(getTab(nextLabel))
      expect(onUpdate).not.toHaveBeenCalled()
    },
  )

  it('restores focus to the selected tab after closing a focused inactive tab', async () => {
    const { getTab, items, selection, onClose, onUpdate } = mountTabs()

    const tab = getTab('global.css')
    tab.focus()

    pressKey(tab, 'Delete')

    expect(onClose).toHaveBeenCalledExactlyOnceWith(3)

    items.value = items.value.filter((file) => file.id !== 3)

    await nextTick()
    await nextTick()

    expect(selection.value).toBe(2)
    expect(tab.isConnected).toBe(false)
    expect(document.activeElement).toBe(getTab('tokens.css'))
    expect(onUpdate).not.toHaveBeenCalled()
  })

  it('retains focus when the consumer does not close the requested file', async () => {
    const { getTab, onClose } = mountTabs()

    const tab = getTab('tokens.css')
    tab.focus()

    pressKey(tab, 'Delete')

    await nextTick()
    await nextTick()

    expect(onClose).toHaveBeenCalledExactlyOnceWith(2)
    expect(tab.isConnected).toBe(true)
    expect(document.activeElement).toBe(tab)
  })

  it('does not steal focus when the consumer closes a file after focus moves elsewhere', async () => {
    const { container, getTab, items, selection, onClose } = mountTabs()

    const outside = document.createElement('button')
    outside.textContent = 'Other action'
    container.append(outside)

    const tab = getTab('tokens.css')
    tab.focus()

    pressKey(tab, 'Delete')

    expect(onClose).toHaveBeenCalledExactlyOnceWith(2)

    outside.focus()

    items.value = items.value.filter((file) => file.id !== 2)
    selection.value = 3

    await nextTick()
    await nextTick()

    expect(tab.isConnected).toBe(false)
    expect(document.activeElement).toBe(outside)
  })

  it('protects files without management permissions', () => {
    const { getTab, onRename, onClose } = mountTabs({
      files: [{ id: 2, label: 'index.html' }],
    })

    const tab = getTab('index.html')

    const rename = pressKey(tab, 'F2')
    const close = pressKey(tab, 'Delete')

    tab.dispatchEvent(new MouseEvent('dblclick', { bubbles: true }))

    expect(rename.defaultPrevented).toBe(false)
    expect(close.defaultPrevented).toBe(false)

    expect(onRename).not.toHaveBeenCalled()
    expect(onClose).not.toHaveBeenCalled()
  })

  it('allows renaming a file that cannot be removed', () => {
    const { getTab, onRename, onClose } = mountTabs({
      files: [
        {
          id: 2,
          label: 'styles.css',
          renamable: true,
          closable: false,
        },
      ],
    })

    const tab = getTab('styles.css')

    pressKey(tab, 'F2')
    pressKey(tab, 'Delete')

    expect(onRename).toHaveBeenCalledExactlyOnceWith(2)
    expect(onClose).not.toHaveBeenCalled()
  })

  it('allows removing a file that cannot be renamed', () => {
    const { getTab, onRename, onClose } = mountTabs({
      files: [
        {
          id: 2,
          label: 'generated.css',
          renamable: false,
          closable: true,
        },
      ],
    })

    const tab = getTab('generated.css')

    pressKey(tab, 'F2')
    pressKey(tab, 'Delete')

    expect(onRename).not.toHaveBeenCalled()
    expect(onClose).toHaveBeenCalledExactlyOnceWith(2)
  })

  it.each(['F2', 'Delete'])('ignores repeated %s requests', (key) => {
    const { getTab, onRename, onClose } = mountTabs()

    const event = pressKey(getTab('tokens.css'), key, {
      repeat: true,
    })

    expect(event.defaultPrevented).toBe(true)
    expect(onRename).not.toHaveBeenCalled()
    expect(onClose).not.toHaveBeenCalled()
  })

  it.each(['F2', 'Delete'])('preserves modified %s shortcuts', (key) => {
    const { getTab, onRename, onClose } = mountTabs()

    const event = pressKey(getTab('tokens.css'), key, {
      metaKey: true,
    })

    expect(event.defaultPrevented).toBe(false)
    expect(onRename).not.toHaveBeenCalled()
    expect(onClose).not.toHaveBeenCalled()
  })
})

function getFilename(container: HTMLElement): HTMLInputElement {
  const input = container.querySelector<HTMLInputElement>('.ui-file-tabs__filename')

  if (!input) {
    throw new Error('Missing inline filename input')
  }

  return input
}

function enterFilename(input: HTMLInputElement, name: string): void {
  input.value = name
  input.dispatchEvent(new Event('input', { bubbles: true }))
}

async function beginRename(
  container: HTMLElement,
  tab: HTMLButtonElement,
): Promise<HTMLInputElement> {
  pressKey(tab, 'F2')

  await nextTick()

  return getFilename(container)
}

describe('UiFileTabs inline rename', () => {
  it('selects the filename without its extension and commits a new name', async () => {
    const { container, getTab, onCommitRename, items } = mountTabs()
    const original = getTab('tokens.css')
    const input = await beginRename(container, original)

    expect(input.value).toBe('tokens.css')
    expect(input.getAttribute('aria-label')).toBe('Rename tokens.css')
    expect(input.selectionStart).toBe(0)
    expect(input.selectionEnd).toBe(6)
    expect(document.activeElement).toBe(input)

    expect(container.querySelector('[role="group"]')).not.toBeNull()
    expect(container.querySelector('[role="tablist"]')).toBeNull()
    expect(container.querySelector('[role="region"][aria-label="tokens.css"]')).not.toBeNull()

    enterFilename(input, 'variables.css')

    const event = pressKey(input, 'Enter')
    await nextTick()

    expect(event.defaultPrevented).toBe(true)
    expect(onCommitRename).toHaveBeenCalledExactlyOnceWith(2, 'variables.css')
    expect(items.value[0]?.label).toBe('tokens.css')
    expect(container.querySelector('input')).toBeNull()
    expect(document.activeElement).toBe(original)
    expect(original.getAttribute('role')).toBe('tab')
  })

  it.each(['README', '.env'])('selects the entire name of %s', async (label) => {
    const { container, getTab } = mountTabs({
      files: [{ id: 2, label, renamable: true }],
    })

    const input = await beginRename(container, getTab(label))

    expect(input.selectionStart).toBe(0)
    expect(input.selectionEnd).toBe(label.length)
  })

  it('requires a filename, reports validation errors and accepts a corrected name', async () => {
    const validateRename = vi.fn<(id: number, name: string) => string | undefined>()
    validateRename.mockReturnValueOnce('A file with this name already exists')
    const { container, getTab, onCommitRename } = mountTabs({ validateRename })
    const input = await beginRename(container, getTab('tokens.css'))

    enterFilename(input, '   ')
    pressKey(input, 'Enter')
    await nextTick()

    const alert = container.querySelector('[role="alert"]')

    expect(alert?.textContent?.trim()).toBe('Enter a filename.')
    expect(input.getAttribute('aria-invalid')).toBe('true')
    expect(input.getAttribute('aria-describedby')).toBe(alert?.id)
    expect(document.activeElement).toBe(input)
    expect(validateRename).not.toHaveBeenCalled()
    expect(onCommitRename).not.toHaveBeenCalled()

    enterFilename(input, 'global.css')
    await nextTick()

    expect(container.querySelector('[role="alert"]')).toBeNull()
    expect(input.hasAttribute('aria-invalid')).toBe(false)

    pressKey(input, 'Enter')
    await nextTick()

    expect(validateRename).toHaveBeenCalledExactlyOnceWith(2, 'global.css')
    expect(container.querySelector('[role="alert"]')?.textContent?.trim()).toBe(
      'A file with this name already exists',
    )
    expect(document.activeElement).toBe(input)
    expect(onCommitRename).not.toHaveBeenCalled()

    enterFilename(input, 'variables.css')
    pressKey(input, 'Enter')
    await nextTick()

    expect(validateRename).toHaveBeenLastCalledWith(2, 'variables.css')
    expect(onCommitRename).toHaveBeenCalledExactlyOnceWith(2, 'variables.css')
    expect(container.querySelector('input')).toBeNull()
    expect(container.querySelector('[role="alert"]')).toBeNull()
  })

  it.each([
    ['Escape', 'draft.css'],
    ['Enter', 'tokens.css'],
  ])('ends renaming with %s without emitting an unchanged or cancelled name', async (key, name) => {
    const { container, getTab, onCommitRename } = mountTabs()
    const tab = getTab('tokens.css')
    const input = await beginRename(container, tab)

    enterFilename(input, name)

    const event = pressKey(input, key)
    await nextTick()

    expect(event.defaultPrevented).toBe(true)
    expect(onCommitRename).not.toHaveBeenCalled()
    expect(container.querySelector('input')).toBeNull()
    expect(document.activeElement).toBe(tab)
  })

  it('does not intercept normal input or Enter during composition', async () => {
    const { container, getTab, onCommitRename } = mountTabs()
    const input = await beginRename(container, getTab('tokens.css'))

    enterFilename(input, 'draft.css')

    expect(pressKey(input, 'ArrowLeft').defaultPrevented).toBe(false)
    expect(pressKey(input, 'Enter', { isComposing: true }).defaultPrevented).toBe(false)
    expect(onCommitRename).not.toHaveBeenCalled()
    expect(getFilename(container)).toBe(input)
  })

  it('cancels the draft when the filename loses focus', async () => {
    const { container, getTab, onCommitRename } = mountTabs()
    const input = await beginRename(container, getTab('tokens.css'))

    enterFilename(input, 'draft.css')
    input.blur()
    await nextTick()

    expect(container.querySelector('input')).toBeNull()
    expect(getTab('tokens.css').getAttribute('aria-selected')).toBe('true')
    expect(onCommitRename).not.toHaveBeenCalled()
  })

  it('cancels the draft when the selected file changes externally', async () => {
    const { container, getTab, selection, onCommitRename } = mountTabs()
    const input = await beginRename(container, getTab('tokens.css'))

    enterFilename(input, 'draft.css')
    selection.value = 4
    await nextTick()

    expect(container.querySelector('input')).toBeNull()
    expect(getTab('buttons.css').getAttribute('aria-selected')).toBe('true')
    expect(onCommitRename).not.toHaveBeenCalled()
  })

  it('does not focus a stale filename if selection changes before the input renders', async () => {
    const { container, getTab, selection, onCommitRename } = mountTabs()

    pressKey(getTab('tokens.css'), 'F2')
    selection.value = 4
    await nextTick()

    expect(container.querySelector('input')).toBeNull()
    expect(getTab('buttons.css').getAttribute('aria-selected')).toBe('true')
    expect(onCommitRename).not.toHaveBeenCalled()
  })

  it.each(['removed', 'protected'])(
    'ends renaming when the file is %s externally',
    async (change) => {
      const { container, getTab, items, onCommitRename } = mountTabs()
      const input = await beginRename(container, getTab('tokens.css'))

      enterFilename(input, 'draft.css')

      items.value =
        change === 'removed'
          ? items.value.filter((file) => file.id !== 2)
          : items.value.map((file) => (file.id === 2 ? { ...file, renamable: false } : file))

      await nextTick()
      await nextTick()

      expect(container.querySelector('input')).toBeNull()
      expect(onCommitRename).not.toHaveBeenCalled()

      if (change === 'protected') {
        expect(document.activeElement).toBe(getTab('tokens.css'))
      }
    },
  )
})

describe('UiFileTabs pointer and scroll behavior', () => {
  it('requests closing an inactive file through its icon without selecting or renaming it', () => {
    const { getTab, onClose, onRename, onUpdate, items, selection } = mountTabs()
    const icon = getTab('global.css').querySelector('.ui-file-tabs__close svg')

    if (!icon) {
      throw new Error('Missing close icon')
    }

    icon.dispatchEvent(new MouseEvent('click', { bubbles: true }))
    icon.dispatchEvent(new MouseEvent('dblclick', { bubbles: true }))

    expect(onClose).toHaveBeenCalledExactlyOnceWith(3)
    expect(onUpdate).not.toHaveBeenCalled()
    expect(onRename).not.toHaveBeenCalled()
    expect(selection.value).toBe(2)
    expect(items.value).toHaveLength(3)
  })

  it.each([
    [80, 80],
    [190, 130],
    [120, 100],
  ])('reveals an externally selected tab at x=%i', async (left, expected) => {
    const { container, getTab, selection, onUpdate } = mountTabs()

    await nextTick()

    const list = container.querySelector<HTMLElement>('.ui-file-tabs__list')

    if (!list) {
      throw new Error('Missing tab list')
    }

    vi.spyOn(list, 'getBoundingClientRect').mockReturnValue(new DOMRect(100, 0, 100, 24))
    vi.spyOn(getTab('buttons.css'), 'getBoundingClientRect').mockReturnValue(
      new DOMRect(left, 0, 40, 24),
    )

    list.scrollLeft = 100
    selection.value = 4

    await nextTick()
    await nextTick()

    expect(list.scrollLeft).toBe(expected)
    expect(onUpdate).not.toHaveBeenCalled()
  })
})
