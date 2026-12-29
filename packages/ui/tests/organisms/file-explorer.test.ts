import { afterEach, describe, expect, it, vi } from 'vitest'
import { createApp, h, nextTick, ref, type App as VueApplication } from 'vue'
import UiFileExplorer from '../../src/organisms/file-explorer/UiFileExplorer.vue'
import type {
  UiFileExplorerProps,
  UiFileTreeNode,
} from '../../src/organisms/file-explorer/types.js'

const mountedApplications: {
  readonly app: VueApplication
  readonly container: HTMLDivElement
}[] = []

const nodes: readonly UiFileTreeNode[] = [
  {
    id: 'readme',
    label: 'README.md',
    kind: 'file',
  },
  {
    id: 'src',
    label: 'src',
    kind: 'folder',
    children: [
      {
        id: 'app',
        label: 'App.vue',
        kind: 'file',
      },
      {
        id: 'components',
        label: 'components',
        kind: 'folder',
        children: [
          {
            id: 'card',
            label: 'Card.vue',
            kind: 'file',
          },
        ],
      },
    ],
  },
  {
    id: 'styles',
    label: 'styles',
    kind: 'folder',
    children: [
      {
        id: 'tokens',
        label: 'tokens.css',
        kind: 'file',
      },
    ],
  },
  {
    id: 'empty',
    label: 'empty',
    kind: 'folder',
    children: [],
  },
]

function mountExplorer(overrides: Partial<UiFileExplorerProps> = {}) {
  const container = document.createElement('div')

  const currentProps = ref<UiFileExplorerProps>({
    nodes,
    modelValue: null,
    expanded: ['src', 'components', 'styles'],
    label: 'Files',
    level: 2,
    ...overrides,
  })

  const onSelect = vi.fn((id: string) => {
    currentProps.value = {
      ...currentProps.value,
      modelValue: id,
    }
  })

  const onExpand = vi.fn((ids: readonly string[]) => {
    currentProps.value = {
      ...currentProps.value,
      expanded: ids,
    }
  })

  const onCreateFile = vi.fn<(parentId: string | null) => void>()
  const onCreateFolder = vi.fn<(parentId: string | null) => void>()
  const onRename = vi.fn<(id: string) => void>()
  const onRemove = vi.fn<(id: string) => void>()

  const app = createApp({
    render: () =>
      h(UiFileExplorer, {
        ...currentProps.value,
        'onUpdate:modelValue': onSelect,
        'onUpdate:expanded': onExpand,
        onCreateFile,
        onCreateFolder,
        onRename,
        onRemove,
      }),
  })

  document.body.append(container)
  app.mount(container)
  mountedApplications.push({ app, container })

  function get<T extends HTMLElement = HTMLElement>(selector: string): T {
    const element = container.querySelector<T>(selector)

    if (!element) {
      throw new Error(`Missing explorer element: ${selector}`)
    }

    return element
  }

  function action(label: string): HTMLButtonElement {
    return get<HTMLButtonElement>(`button[aria-label="${label}"]`)
  }

  function item(id: string): HTMLElement {
    return get(`[role="treeitem"][data-node-id="${id}"]`)
  }

  function visibleIds(): (string | undefined)[] {
    return Array.from(
      container.querySelectorAll<HTMLElement>('[role="treeitem"]'),
      (element) => element.dataset.nodeId,
    )
  }

  return {
    container,
    currentProps,
    onSelect,
    onExpand,
    onCreateFile,
    onCreateFolder,
    onRename,
    onRemove,
    get,
    action,
    item,
    visibleIds,
  }
}

afterEach(() => {
  mountedApplications.splice(0).forEach(({ app, container }) => {
    app.unmount()
    container.remove()
  })
})

describe('UiFileExplorer', () => {
  it('renders the supplied heading and accessible file tree', () => {
    const explorer = mountExplorer()

    expect(explorer.get('h2').textContent?.trim()).toBe('Files')

    expect(explorer.get('[role="tree"]').getAttribute('aria-label')).toBe('Files')

    expect(explorer.visibleIds()).toEqual([
      'readme',
      'src',
      'app',
      'components',
      'card',
      'styles',
      'tokens',
      'empty',
    ])

    expect(explorer.container.querySelector('.ui-empty-state')).toBeNull()
  })

  it('distinguishes folders from files in the tree', () => {
    const explorer = mountExplorer()

    expect(explorer.item('src').getAttribute('aria-expanded')).toBe('true')

    expect(explorer.item('components').getAttribute('aria-expanded')).toBe('true')

    expect(explorer.item('empty').getAttribute('aria-expanded')).toBe('false')

    expect(explorer.item('card').hasAttribute('aria-expanded')).toBe(false)

    expect(explorer.item('readme').hasAttribute('aria-expanded')).toBe(false)

    expect(explorer.item('src').querySelectorAll('svg')).toHaveLength(2)
    expect(explorer.item('card').querySelectorAll('svg')).toHaveLength(1)
  })

  it('presents the controlled selection', () => {
    const explorer = mountExplorer({ modelValue: 'card' })

    expect(explorer.item('card').getAttribute('aria-selected')).toBe('true')

    expect(explorer.item('app').getAttribute('aria-selected')).toBe('false')

    expect(explorer.onSelect).not.toHaveBeenCalled()
  })

  it('forwards selection from a deeply nested tree node', async () => {
    const explorer = mountExplorer()

    explorer.item('card').click()

    await nextTick()
    await nextTick()

    expect(explorer.onSelect).toHaveBeenCalledExactlyOnceWith('card')

    expect(explorer.item('card').getAttribute('aria-selected')).toBe('true')

    expect(explorer.onExpand).not.toHaveBeenCalled()
    expect(explorer.action('Rename selected item').disabled).toBe(false)
    expect(explorer.action('Delete selected item').disabled).toBe(false)
  })

  it('forwards expansion changes without selecting the folder', async () => {
    const explorer = mountExplorer({
      expanded: [],
      modelValue: 'readme',
    })

    const disclosure = explorer.item('src').querySelector<HTMLElement>('.ui-tree-item__disclosure')

    expect(disclosure).not.toBeNull()

    disclosure?.click()

    await nextTick()

    expect(explorer.onExpand).toHaveBeenLastCalledWith(['src'])
    expect(explorer.visibleIds()).toContain('app')

    disclosure?.click()

    await nextTick()

    expect(explorer.onExpand).toHaveBeenLastCalledWith([])
    expect(explorer.visibleIds()).not.toContain('app')
    expect(explorer.onExpand).toHaveBeenCalledTimes(2)
    expect(explorer.onSelect).not.toHaveBeenCalled()

    expect(explorer.item('readme').getAttribute('aria-selected')).toBe('true')
  })

  it.each([
    [null, null],
    ['missing', null],
    ['readme', null],
    ['app', 'src'],
    ['card', 'components'],
    ['tokens', 'styles'],
    ['src', 'src'],
    ['components', 'components'],
    ['empty', 'empty'],
  ] as const)(
    'requests creation in the correct destination for selection %s',
    (modelValue, destination) => {
      const explorer = mountExplorer({ modelValue })

      const originalNodes = JSON.stringify(explorer.currentProps.value.nodes)

      expect(explorer.action('New file').disabled).toBe(false)
      expect(explorer.action('New folder').disabled).toBe(false)

      explorer.action('New file').click()
      explorer.action('New folder').click()

      expect(explorer.onCreateFile).toHaveBeenCalledExactlyOnceWith(destination)

      expect(explorer.onCreateFolder).toHaveBeenCalledExactlyOnceWith(destination)

      expect(explorer.onRename).not.toHaveBeenCalled()
      expect(explorer.onRemove).not.toHaveBeenCalled()
      expect(explorer.onSelect).not.toHaveBeenCalled()
      expect(explorer.onExpand).not.toHaveBeenCalled()

      expect(JSON.stringify(explorer.currentProps.value.nodes)).toBe(originalNodes)
    },
  )

  it.each([null, 'missing'])(
    'disables rename and deletion without a valid selection: %s',
    (modelValue) => {
      const explorer = mountExplorer({ modelValue })

      const rename = explorer.action('Rename selected item')
      const remove = explorer.action('Delete selected item')

      expect(rename.disabled).toBe(true)
      expect(remove.disabled).toBe(true)

      rename.click()
      remove.click()

      expect(explorer.onRename).not.toHaveBeenCalled()
      expect(explorer.onRemove).not.toHaveBeenCalled()
    },
  )

  it.each(['readme', 'card', 'components', 'empty'])(
    'requests rename and removal of the selected item %s',
    (modelValue) => {
      const explorer = mountExplorer({ modelValue })

      const originalNodes = JSON.stringify(explorer.currentProps.value.nodes)

      const rename = explorer.action('Rename selected item')
      const remove = explorer.action('Delete selected item')

      expect(rename.disabled).toBe(false)
      expect(remove.disabled).toBe(false)

      rename.click()
      remove.click()

      expect(explorer.onRename).toHaveBeenCalledExactlyOnceWith(modelValue)

      expect(explorer.onRemove).toHaveBeenCalledExactlyOnceWith(modelValue)

      expect(explorer.onCreateFile).not.toHaveBeenCalled()
      expect(explorer.onCreateFolder).not.toHaveBeenCalled()
      expect(explorer.onSelect).not.toHaveBeenCalled()

      expect(JSON.stringify(explorer.currentProps.value.nodes)).toBe(originalNodes)
    },
  )

  it('renders an empty state with a root-level creation action', () => {
    const explorer = mountExplorer({
      nodes: [],
      expanded: [],
      modelValue: null,
    })

    expect(explorer.container.querySelector('[role="tree"]')).toBeNull()

    expect(explorer.get('.ui-empty-state h3').textContent?.trim()).toBe('No files yet')

    expect(explorer.get('.ui-empty-state').textContent).toContain(
      'Create a file to start your workspace.',
    )

    const create = explorer.get<HTMLButtonElement>('.ui-empty-state button')

    expect(create.textContent?.trim()).toBe('New file')

    create.click()

    expect(explorer.onCreateFile).toHaveBeenCalledExactlyOnceWith(null)

    expect(explorer.action('Rename selected item').disabled).toBe(true)
    expect(explorer.action('Delete selected item').disabled).toBe(true)
  })

  it('keeps the empty state heading within valid HTML heading levels', () => {
    const explorer = mountExplorer({
      nodes: [],
      level: 6,
    })

    expect(explorer.get('.ui-panel-header h6').textContent?.trim()).toBe('Files')

    expect(explorer.get('.ui-empty-state h6').textContent?.trim()).toBe('No files yet')
  })

  it('updates action destinations when selection changes externally', async () => {
    const explorer = mountExplorer({
      modelValue: 'card',
    })

    explorer.action('New file').click()

    expect(explorer.onCreateFile).toHaveBeenLastCalledWith('components')

    explorer.currentProps.value = {
      ...explorer.currentProps.value,
      modelValue: 'styles',
    }

    await nextTick()

    explorer.action('New file').click()
    explorer.action('Rename selected item').click()

    expect(explorer.onCreateFile).toHaveBeenLastCalledWith('styles')

    expect(explorer.onRename).toHaveBeenCalledExactlyOnceWith('styles')

    explorer.currentProps.value = {
      ...explorer.currentProps.value,
      modelValue: null,
    }

    await nextTick()

    explorer.action('New file').click()

    expect(explorer.onCreateFile).toHaveBeenLastCalledWith(null)
    expect(explorer.action('Rename selected item').disabled).toBe(true)
    expect(explorer.action('Delete selected item').disabled).toBe(true)
  })

  it('disables stale selection actions when the selected node is removed', async () => {
    const explorer = mountExplorer({
      modelValue: 'card',
    })

    expect(explorer.action('Rename selected item').disabled).toBe(false)

    explorer.currentProps.value = {
      ...explorer.currentProps.value,
      nodes: [
        {
          id: 'replacement',
          label: 'index.html',
          kind: 'file',
        },
      ],
    }

    await nextTick()

    expect(explorer.visibleIds()).toEqual(['replacement'])
    expect(explorer.action('Rename selected item').disabled).toBe(true)
    expect(explorer.action('Delete selected item').disabled).toBe(true)

    explorer.action('New folder').click()

    expect(explorer.onCreateFolder).toHaveBeenCalledExactlyOnceWith(null)

    expect(explorer.onSelect).not.toHaveBeenCalled()
  })

  it('restores focus to the empty state action when the final focused item is removed', async () => {
    const explorer = mountExplorer({
      nodes: nodes.slice(0, 1),
      modelValue: 'readme',
      expanded: [],
    })

    const previous = explorer.item('readme')
    previous.focus()

    expect(document.activeElement).toBe(previous)

    explorer.currentProps.value = {
      ...explorer.currentProps.value,
      nodes: [],
      modelValue: null,
    }

    await nextTick()
    await nextTick()

    expect(previous.isConnected).toBe(false)
    expect(explorer.container.querySelector('[role="tree"]')).toBeNull()
    expect(document.activeElement).toBe(explorer.get('.ui-empty-state button'))
    expect(explorer.onCreateFile).not.toHaveBeenCalled()
    expect(explorer.onSelect).not.toHaveBeenCalled()
    expect(explorer.onExpand).not.toHaveBeenCalled()
  })

  it('restores focus when the entire hierarchy containing a focused descendant is removed', async () => {
    const explorer = mountExplorer({
      modelValue: 'card',
    })

    const previous = explorer.item('card')
    previous.focus()

    expect(document.activeElement).toBe(previous)

    explorer.currentProps.value = {
      ...explorer.currentProps.value,
      nodes: [],
      expanded: [],
      modelValue: null,
    }

    await nextTick()
    await nextTick()

    expect(previous.isConnected).toBe(false)
    expect(document.activeElement).toBe(explorer.get('.ui-empty-state button'))
    expect(explorer.onCreateFile).not.toHaveBeenCalled()
    expect(explorer.onSelect).not.toHaveBeenCalled()
  })

  it('preserves header action focus when the workspace becomes empty', async () => {
    const explorer = mountExplorer({
      modelValue: 'readme',
    })

    const action = explorer.action('New folder')
    action.focus()

    expect(document.activeElement).toBe(action)

    explorer.currentProps.value = {
      ...explorer.currentProps.value,
      nodes: [],
      expanded: [],
      modelValue: null,
    }

    await nextTick()
    await nextTick()

    expect(explorer.get('.ui-empty-state')).toBeTruthy()
    expect(document.activeElement).toBe(action)
    expect(explorer.onCreateFolder).not.toHaveBeenCalled()
  })

  it('preserves unrelated focus when the workspace becomes empty', async () => {
    const explorer = mountExplorer({
      modelValue: 'card',
    })

    const outside = document.createElement('button')
    outside.textContent = 'Outside explorer'
    document.body.append(outside)

    try {
      explorer.item('card').focus()
      outside.focus()

      explorer.currentProps.value = {
        ...explorer.currentProps.value,
        nodes: [],
        expanded: [],
        modelValue: null,
      }

      await nextTick()
      await nextTick()

      expect(explorer.get('.ui-empty-state')).toBeTruthy()
      expect(document.activeElement).toBe(outside)
      expect(explorer.onCreateFile).not.toHaveBeenCalled()
    } finally {
      outside.remove()
    }
  })

  it('does not automatically focus an initially empty workspace', async () => {
    const outside = document.createElement('button')
    outside.textContent = 'Outside explorer'
    document.body.append(outside)

    try {
      outside.focus()

      const explorer = mountExplorer({
        nodes: [],
        expanded: [],
        modelValue: null,
      })

      await nextTick()
      await nextTick()

      expect(explorer.get('.ui-empty-state button')).toBeTruthy()
      expect(document.activeElement).toBe(outside)
      expect(explorer.onCreateFile).not.toHaveBeenCalled()
    } finally {
      outside.remove()
    }
  })

  it('transitions between populated and empty workspaces', async () => {
    const explorer = mountExplorer()

    explorer.currentProps.value = {
      ...explorer.currentProps.value,
      nodes: [],
      expanded: [],
    }

    await nextTick()

    expect(explorer.container.querySelector('[role="tree"]')).toBeNull()

    expect(explorer.container.querySelector('.ui-empty-state')).not.toBeNull()

    explorer.currentProps.value = {
      ...explorer.currentProps.value,
      nodes: [
        {
          id: 'index',
          label: 'index.html',
          kind: 'file',
        },
      ],
      modelValue: 'index',
    }

    await nextTick()

    expect(explorer.container.querySelector('.ui-empty-state')).toBeNull()

    expect(explorer.visibleIds()).toEqual(['index'])

    expect(explorer.item('index').getAttribute('aria-selected')).toBe('true')

    expect(explorer.action('Rename selected item').disabled).toBe(false)
    expect(explorer.onSelect).not.toHaveBeenCalled()
  })
})
