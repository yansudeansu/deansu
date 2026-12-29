import { afterEach, describe, expect, it, vi } from 'vitest'
import { createApp, h, nextTick, ref, type App as VueApplication } from 'vue'
import UiTree from '../../src/organisms/tree/UiTree.vue'
import type { UiTreeNode, UiTreeProps } from '../../src/organisms/tree/types.js'

const mountedApplications: {
  readonly app: VueApplication
  readonly container: HTMLDivElement
}[] = []

const nodes: readonly UiTreeNode[] = [
  {
    id: 'src',
    label: 'src',
    icon: 'folder',
    expandedIcon: 'folder-open',
    children: [
      {
        id: 'app',
        label: 'App.vue',
        icon: 'file',
      },
      {
        id: 'components',
        label: 'components',
        icon: 'folder',
        children: [
          {
            id: 'card',
            label: 'Card.vue',
            icon: 'file',
          },
        ],
      },
    ],
  },
  {
    id: 'styles',
    label: 'styles',
    children: [
      {
        id: 'tokens',
        label: 'tokens.css',
      },
    ],
  },
  {
    id: 'empty',
    label: 'empty',
    children: [],
  },
  {
    id: 'readme',
    label: 'README.md',
  },
]

function mountTree(overrides: Partial<UiTreeProps> = {}) {
  const container = document.createElement('div')

  const currentProps = ref<UiTreeProps>({
    nodes,
    modelValue: null,
    expanded: [],
    label: 'Workspace files',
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

  const app = createApp({
    render: () =>
      h(UiTree, {
        ...currentProps.value,
        'onUpdate:modelValue': onSelect,
        'onUpdate:expanded': onExpand,
      }),
  })

  document.body.append(container)
  app.mount(container)
  mountedApplications.push({ app, container })

  function get(selector: string): HTMLElement {
    const element = container.querySelector<HTMLElement>(selector)

    if (!element) {
      throw new Error(`Missing tree element: ${selector}`)
    }

    return element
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

  function tabbableIds(): (string | undefined)[] {
    return Array.from(
      container.querySelectorAll<HTMLElement>('[role="treeitem"][tabindex="0"]'),
      (element) => element.dataset.nodeId,
    )
  }

  async function press(key: string, options: KeyboardEventInit = {}): Promise<KeyboardEvent> {
    const event = new KeyboardEvent('keydown', {
      ...options,
      key,
      bubbles: true,
      cancelable: true,
    })

    const target = container.contains(document.activeElement)
      ? document.activeElement
      : get('[role="tree"]')

    target?.dispatchEvent(event)

    await nextTick()
    await nextTick()

    return event
  }

  async function focus(id: string): Promise<void> {
    item(id).focus()
    await nextTick()
  }

  async function toggle(id: string): Promise<void> {
    const disclosure = item(id).querySelector<HTMLElement>('.ui-tree-item__disclosure')

    if (!disclosure) {
      throw new Error(`Missing disclosure for ${id}`)
    }

    disclosure.click()
    await nextTick()
  }

  return {
    container,
    currentProps,
    onSelect,
    onExpand,
    get,
    item,
    visibleIds,
    tabbableIds,
    press,
    focus,
    toggle,
  }
}

afterEach(() => {
  mountedApplications.splice(0).forEach(({ app, container }) => {
    app.unmount()
    container.remove()
  })
})

describe('UiTree and UiTreeBranch', () => {
  it('renders an accessible named tree with collapsed branches', () => {
    const tree = mountTree()

    expect(tree.get('[role="tree"]').getAttribute('aria-label')).toBe('Workspace files')

    expect(tree.visibleIds()).toEqual(['src', 'styles', 'empty', 'readme'])

    expect(tree.item('src').getAttribute('aria-label')).toBe('src')
    expect(tree.item('src').getAttribute('aria-expanded')).toBe('false')
    expect(tree.item('src').getAttribute('aria-selected')).toBe('false')
    expect(tree.item('src').hasAttribute('aria-owns')).toBe(false)
    expect(tree.item('readme').hasAttribute('aria-expanded')).toBe(false)
    expect(tree.item('readme').hasAttribute('aria-owns')).toBe(false)
    expect(tree.tabbableIds()).toEqual(['src'])
    expect(tree.container.querySelector('[role="group"]')).toBeNull()
  })

  it('renders expanded descendants recursively in visible order', () => {
    const tree = mountTree({
      expanded: ['src', 'components', 'styles'],
      modelValue: 'card',
    })

    expect(tree.visibleIds()).toEqual([
      'src',
      'app',
      'components',
      'card',
      'styles',
      'tokens',
      'empty',
      'readme',
    ])

    expect(tree.item('card').getAttribute('aria-selected')).toBe('true')
    expect(tree.item('app').getAttribute('aria-selected')).toBe('false')
    expect(tree.tabbableIds()).toEqual(['card'])

    const groupIds = ['src', 'components', 'styles'].map((id) => {
      const groupId = tree.item(id).getAttribute('aria-owns')

      expect(tree.item(id).getAttribute('aria-expanded')).toBe('true')
      expect(groupId).toBeTruthy()

      const group = document.getElementById(groupId ?? '')

      expect(group?.getAttribute('role')).toBe('group')
      expect(tree.container.contains(group)).toBe(true)

      return groupId
    })

    expect(new Set(groupIds).size).toBe(3)
  })

  it('renders optional node icons without requiring them', () => {
    const tree = mountTree({ expanded: ['src'] })

    expect(tree.item('src').querySelector('.ui-tree-item__disclosure svg')).not.toBeNull()

    expect(tree.item('src').querySelectorAll('svg')).toHaveLength(2)

    expect(tree.item('app').querySelectorAll('svg')).toHaveLength(1)
    expect(tree.item('readme').querySelectorAll('svg')).toHaveLength(0)
  })

  it('falls back to the first visible node when selection is hidden', () => {
    const tree = mountTree({ modelValue: 'card' })

    expect(tree.visibleIds()).not.toContain('card')
    expect(tree.tabbableIds()).toEqual(['src'])
    expect(tree.onSelect).not.toHaveBeenCalled()
  })

  it('renders an empty tree without focusable items', async () => {
    const tree = mountTree({ nodes: [] })

    expect(tree.visibleIds()).toEqual([])
    expect(tree.tabbableIds()).toEqual([])

    const event = await tree.press('ArrowDown')

    expect(event.defaultPrevented).toBe(false)
    expect(tree.onSelect).not.toHaveBeenCalled()
    expect(tree.onExpand).not.toHaveBeenCalled()
  })

  it('activates and focuses a deeply nested node through a click', async () => {
    const tree = mountTree({
      expanded: ['src', 'components'],
    })

    tree.item('card').click()

    await nextTick()
    await nextTick()

    expect(tree.onSelect).toHaveBeenCalledExactlyOnceWith('card')
    expect(tree.item('card').getAttribute('aria-selected')).toBe('true')
    expect(document.activeElement).toBe(tree.item('card'))
    expect(tree.tabbableIds()).toEqual(['card'])
    expect(tree.onExpand).not.toHaveBeenCalled()
  })

  it('expands and collapses branches without selecting them', async () => {
    const tree = mountTree({ modelValue: 'readme' })

    await tree.toggle('src')

    expect(tree.onExpand).toHaveBeenLastCalledWith(['src'])
    expect(tree.visibleIds()).toContain('app')

    await tree.toggle('components')

    expect(tree.onExpand).toHaveBeenLastCalledWith(['src', 'components'])

    expect(tree.visibleIds()).toContain('card')

    await tree.toggle('components')

    expect(tree.onExpand).toHaveBeenLastCalledWith(['src'])
    expect(tree.visibleIds()).not.toContain('card')
    expect(tree.item('components').hasAttribute('aria-owns')).toBe(false)

    await tree.toggle('src')

    expect(tree.onExpand).toHaveBeenLastCalledWith([])
    expect(tree.visibleIds()).not.toContain('app')
    expect(tree.onExpand).toHaveBeenCalledTimes(4)
    expect(tree.onSelect).not.toHaveBeenCalled()
    expect(tree.item('readme').getAttribute('aria-selected')).toBe('true')
  })

  it('preserves other expanded branches when toggling a node', async () => {
    const tree = mountTree({
      expanded: ['src', 'styles'],
    })

    await tree.toggle('src')

    expect(tree.onExpand).toHaveBeenCalledExactlyOnceWith(['styles'])
    expect(tree.visibleIds()).toContain('tokens')
    expect(tree.visibleIds()).not.toContain('app')
  })

  it('updates the roving tabindex when a nested node receives focus', async () => {
    const tree = mountTree({
      expanded: ['src', 'components'],
      modelValue: 'app',
    })

    await tree.focus('card')

    expect(document.activeElement).toBe(tree.item('card'))
    expect(tree.tabbableIds()).toEqual(['card'])
    expect(tree.item('app').getAttribute('aria-selected')).toBe('true')
    expect(tree.item('card').getAttribute('aria-selected')).toBe('false')
    expect(tree.onSelect).not.toHaveBeenCalled()
  })

  it('moves through visible nodes with ArrowDown and ArrowUp', async () => {
    const tree = mountTree({
      expanded: ['src', 'components'],
      modelValue: 'src',
    })

    await tree.focus('src')

    for (const id of ['app', 'components', 'card', 'styles']) {
      const event = await tree.press('ArrowDown')

      expect(event.defaultPrevented).toBe(true)
      expect(document.activeElement).toBe(tree.item(id))
      expect(tree.tabbableIds()).toEqual([id])
    }

    for (const id of ['card', 'components', 'app', 'src']) {
      await tree.press('ArrowUp')

      expect(document.activeElement).toBe(tree.item(id))
      expect(tree.tabbableIds()).toEqual([id])
    }

    expect(tree.onSelect).not.toHaveBeenCalled()
    expect(tree.item('src').getAttribute('aria-selected')).toBe('true')
  })

  it('moves to the first and last visible nodes with Home and End', async () => {
    const tree = mountTree({ expanded: ['src'] })

    await tree.focus('app')

    expect((await tree.press('End')).defaultPrevented).toBe(true)
    expect(document.activeElement).toBe(tree.item('readme'))

    expect((await tree.press('Home')).defaultPrevented).toBe(true)
    expect(document.activeElement).toBe(tree.item('src'))

    expect(tree.onSelect).not.toHaveBeenCalled()
  })

  it('does not wrap keyboard navigation at either boundary', async () => {
    const tree = mountTree()

    await tree.focus('src')
    await tree.press('ArrowUp')

    expect(document.activeElement).toBe(tree.item('src'))

    await tree.focus('readme')
    await tree.press('ArrowDown')

    expect(document.activeElement).toBe(tree.item('readme'))
    expect(tree.onSelect).not.toHaveBeenCalled()
  })

  it('expands a collapsed branch and then focuses its first child', async () => {
    const tree = mountTree()

    await tree.focus('src')

    await tree.press('ArrowRight')

    expect(tree.onExpand).toHaveBeenCalledExactlyOnceWith(['src'])
    expect(document.activeElement).toBe(tree.item('src'))

    await tree.press('ArrowRight')

    expect(document.activeElement).toBe(tree.item('app'))
    expect(tree.onExpand).toHaveBeenCalledTimes(1)
    expect(tree.onSelect).not.toHaveBeenCalled()
  })

  it('moves to a parent and collapses it with ArrowLeft', async () => {
    const tree = mountTree({
      expanded: ['src', 'components'],
    })

    await tree.focus('card')

    await tree.press('ArrowLeft')

    expect(document.activeElement).toBe(tree.item('components'))

    await tree.press('ArrowLeft')

    expect(tree.onExpand).toHaveBeenLastCalledWith(['src'])
    expect(tree.visibleIds()).not.toContain('card')
    expect(document.activeElement).toBe(tree.item('components'))

    await tree.press('ArrowLeft')

    expect(document.activeElement).toBe(tree.item('src'))

    await tree.press('ArrowLeft')

    expect(tree.onExpand).toHaveBeenLastCalledWith([])
    expect(tree.visibleIds()).not.toContain('components')
    expect(document.activeElement).toBe(tree.item('src'))
  })

  it('keeps focus on a leaf or an empty expanded branch', async () => {
    const tree = mountTree()

    await tree.focus('readme')

    await tree.press('ArrowRight')
    await tree.press('ArrowLeft')

    expect(document.activeElement).toBe(tree.item('readme'))
    expect(tree.onExpand).not.toHaveBeenCalled()

    await tree.focus('empty')

    await tree.press('ArrowRight')

    expect(tree.onExpand).toHaveBeenCalledExactlyOnceWith(['empty'])
    expect(tree.item('empty').getAttribute('aria-expanded')).toBe('true')

    await tree.press('ArrowRight')

    expect(document.activeElement).toBe(tree.item('empty'))
    expect(tree.onExpand).toHaveBeenCalledTimes(1)
    expect(tree.onSelect).not.toHaveBeenCalled()
  })

  it.each(['Enter', ' '])('selects the focused node with %s', async (key) => {
    const tree = mountTree({
      expanded: ['src'],
      modelValue: 'src',
    })

    await tree.focus('app')

    const event = await tree.press(key)

    expect(event.defaultPrevented).toBe(true)
    expect(tree.onSelect).toHaveBeenCalledExactlyOnceWith('app')
    expect(tree.item('app').getAttribute('aria-selected')).toBe('true')
    expect(tree.item('src').getAttribute('aria-selected')).toBe('false')
    expect(document.activeElement).toBe(tree.item('app'))
    expect(tree.onExpand).not.toHaveBeenCalled()
  })

  it.each([{ altKey: true }, { ctrlKey: true }, { metaKey: true }, { shiftKey: true }])(
    'ignores modified navigation keys: %j',
    async (options) => {
      const tree = mountTree()

      await tree.focus('src')

      const event = await tree.press('ArrowDown', options)

      expect(event.defaultPrevented).toBe(false)
      expect(document.activeElement).toBe(tree.item('src'))
      expect(tree.onSelect).not.toHaveBeenCalled()
      expect(tree.onExpand).not.toHaveBeenCalled()
    },
  )

  it('ignores unsupported keyboard commands', async () => {
    const tree = mountTree()

    await tree.focus('src')

    const event = await tree.press('Escape')

    expect(event.defaultPrevented).toBe(false)
    expect(document.activeElement).toBe(tree.item('src'))
    expect(tree.onSelect).not.toHaveBeenCalled()
    expect(tree.onExpand).not.toHaveBeenCalled()
  })

  it('responds to externally controlled selection and expansion', async () => {
    const tree = mountTree()

    tree.currentProps.value = {
      ...tree.currentProps.value,
      modelValue: 'card',
      expanded: ['src', 'components'],
    }

    await nextTick()

    expect(tree.visibleIds()).toContain('card')
    expect(tree.item('card').getAttribute('aria-selected')).toBe('true')
    expect(tree.tabbableIds()).toEqual(['src'])

    expect(tree.onSelect).not.toHaveBeenCalled()
    expect(tree.onExpand).not.toHaveBeenCalled()
  })

  it('restores DOM focus to the visible selection when a focused descendant becomes hidden', async () => {
    const tree = mountTree({
      expanded: ['src', 'components'],
      modelValue: 'readme',
    })

    await tree.focus('card')

    const previous = tree.item('card')

    tree.currentProps.value = {
      ...tree.currentProps.value,
      expanded: [],
    }

    await nextTick()
    await nextTick()

    expect(previous.isConnected).toBe(false)
    expect(tree.tabbableIds()).toEqual(['readme'])
    expect(document.activeElement).toBe(tree.item('readme'))
    expect(tree.onSelect).not.toHaveBeenCalled()
    expect(tree.onExpand).not.toHaveBeenCalled()
  })

  it('restores DOM focus to the first visible node when focus and selection become hidden', async () => {
    const tree = mountTree({
      expanded: ['src', 'components'],
      modelValue: 'card',
    })

    await tree.focus('card')
    await tree.toggle('src')
    await nextTick()

    expect(tree.visibleIds()).not.toContain('card')
    expect(tree.tabbableIds()).toEqual(['src'])
    expect(document.activeElement).toBe(tree.item('src'))
    expect(tree.onSelect).not.toHaveBeenCalled()
    expect(tree.onExpand).toHaveBeenCalledExactlyOnceWith(['components'])
  })

  it('restores DOM focus when the focused node is removed', async () => {
    const tree = mountTree({
      modelValue: 'readme',
    })

    await tree.focus('readme')

    const previous = tree.item('readme')

    tree.currentProps.value = {
      ...tree.currentProps.value,
      nodes: nodes.filter((node) => node.id !== 'readme'),
      modelValue: null,
    }

    await nextTick()
    await nextTick()

    expect(previous.isConnected).toBe(false)
    expect(tree.tabbableIds()).toEqual(['src'])
    expect(document.activeElement).toBe(tree.item('src'))
    expect(tree.onSelect).not.toHaveBeenCalled()
  })

  it('preserves unrelated focus when a previously focused node disappears', async () => {
    const tree = mountTree({
      expanded: ['src', 'components'],
      modelValue: 'readme',
    })

    const outside = document.createElement('button')
    outside.textContent = 'Outside tree'
    document.body.append(outside)

    try {
      await tree.focus('card')
      outside.focus()

      tree.currentProps.value = {
        ...tree.currentProps.value,
        expanded: [],
      }

      await nextTick()
      await nextTick()

      expect(tree.visibleIds()).not.toContain('card')
      expect(tree.tabbableIds()).toEqual(['readme'])
      expect(document.activeElement).toBe(outside)
      expect(tree.onSelect).not.toHaveBeenCalled()
    } finally {
      outside.remove()
    }
  })

  it('does not automatically focus an initially populated tree', async () => {
    const outside = document.createElement('button')
    outside.textContent = 'Outside tree'
    document.body.append(outside)

    try {
      outside.focus()

      const tree = mountTree({
        expanded: ['src'],
        modelValue: 'app',
      })

      await nextTick()
      await nextTick()

      expect(tree.tabbableIds()).toEqual(['app'])
      expect(document.activeElement).toBe(outside)
      expect(tree.onSelect).not.toHaveBeenCalled()
    } finally {
      outside.remove()
    }
  })

  it('preserves DOM focus when the focused node remains visible after an update', async () => {
    const tree = mountTree({
      expanded: ['src', 'components'],
    })

    await tree.focus('card')

    const previous = tree.item('card')

    tree.currentProps.value = {
      ...tree.currentProps.value,
      expanded: ['src', 'components', 'styles'],
      modelValue: 'tokens',
    }

    await nextTick()
    await nextTick()

    expect(tree.item('card')).toBe(previous)
    expect(tree.tabbableIds()).toEqual(['card'])
    expect(document.activeElement).toBe(previous)
    expect(tree.item('tokens').getAttribute('aria-selected')).toBe('true')
    expect(tree.onSelect).not.toHaveBeenCalled()
  })

  it('prefers a visible selection when the focused node becomes hidden', async () => {
    const tree = mountTree({
      expanded: ['src', 'components'],
      modelValue: 'readme',
    })

    await tree.focus('card')

    tree.currentProps.value = {
      ...tree.currentProps.value,
      expanded: [],
    }

    await nextTick()

    expect(tree.visibleIds()).not.toContain('card')
    expect(tree.tabbableIds()).toEqual(['readme'])
    expect(tree.onSelect).not.toHaveBeenCalled()
  })

  it('falls back to the first node when focus and selection disappear', async () => {
    const tree = mountTree({
      expanded: ['src', 'components'],
      modelValue: 'card',
    })

    await tree.focus('card')

    tree.currentProps.value = {
      ...tree.currentProps.value,
      expanded: [],
    }

    await nextTick()

    expect(tree.tabbableIds()).toEqual(['src'])

    tree.currentProps.value = {
      ...tree.currentProps.value,
      nodes: [{ id: 'replacement', label: 'Replacement' }],
    }

    await nextTick()

    expect(tree.visibleIds()).toEqual(['replacement'])
    expect(tree.tabbableIds()).toEqual(['replacement'])

    tree.currentProps.value = {
      ...tree.currentProps.value,
      nodes: [],
    }

    await nextTick()

    expect(tree.visibleIds()).toEqual([])
    expect(tree.tabbableIds()).toEqual([])

    expect(tree.onSelect).not.toHaveBeenCalled()
    expect(tree.onExpand).not.toHaveBeenCalled()
  })
})
