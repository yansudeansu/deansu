import { afterEach, describe, expect, it, vi } from 'vitest'
import { createApp, h, nextTick, ref, type App as VueApplication } from 'vue'
import UiIcon from '../../src/atoms/icon/UiIcon.vue'
import type { UiIconName } from '../../src/atoms/icon/types.js'
import UiTreeItem from '../../src/molecules/tree-item/UiTreeItem.vue'
import type { UiTreeItemProps } from '../../src/molecules/tree-item/types.js'

const mountedApplications: {
  readonly app: VueApplication
  readonly container: HTMLDivElement
}[] = []

function mountComponent(render: () => ReturnType<typeof h>) {
  const container = document.createElement('div')
  const app = createApp({ render })

  document.body.append(container)
  app.mount(container)
  mountedApplications.push({ app, container })

  return container
}

function mountTreeItem(props: UiTreeItemProps) {
  const currentProps = ref(props)
  const onToggle = vi.fn()
  const onActivate = vi.fn()

  const container = mountComponent(() =>
    h('div', { onClick: onActivate }, [
      h(UiTreeItem, {
        ...currentProps.value,
        onToggle,
      }),
    ]),
  )

  return { container, currentProps, onToggle, onActivate }
}

function iconPaths(element: Element | null): (string | null)[] {
  return Array.from(element?.querySelectorAll('path') ?? [], (path) => path.getAttribute('d'))
}

function expectedIconPaths(name: UiIconName): (string | null)[] {
  const container = mountComponent(() => h(UiIcon, { name, size: 'sm' }))

  const paths = iconPaths(container)

  expect(paths.length).toBeGreaterThan(0)

  return paths
}

afterEach(() => {
  mountedApplications.splice(0).forEach(({ app, container }) => {
    app.unmount()
    container.remove()
  })
})

describe('UiTreeItem', () => {
  it('renders an unselected leaf without optional icons by default', () => {
    const { container } = mountTreeItem({
      label: 'Card.vue',
    })

    const item = container.querySelector('.ui-tree-item')

    expect(item).not.toBeNull()
    expect(item?.querySelector('.ui-tree-item__label')?.textContent).toBe('Card.vue')

    expect(item?.classList.contains('ui-tree-item--selected')).toBe(false)
    expect(item?.querySelectorAll('svg')).toHaveLength(0)
    expect(item?.querySelector('.ui-tree-item__disclosure')).not.toBeNull()
  })

  it('renders a selected item', () => {
    const { container } = mountTreeItem({
      label: 'Card.vue',
      selected: true,
    })

    expect(container.querySelector('.ui-tree-item--selected')).not.toBeNull()
  })

  it('renders the supplied leaf icon without a disclosure icon', () => {
    const { container } = mountTreeItem({
      label: 'Card.vue',
      icon: 'file',
    })

    expect(container.querySelectorAll('.ui-tree-item svg')).toHaveLength(1)

    expect(container.querySelector('.ui-tree-item__disclosure svg')).toBeNull()

    expect(iconPaths(container.querySelector('.ui-tree-item > svg'))).toEqual(
      expectedIconPaths('file'),
    )
  })

  it.each([
    [false, 'chevron-right', 'folder'],
    [true, 'chevron-down', 'folder-open'],
  ] as const)(
    'renders the correct disclosure and folder icons when expanded is %s',
    (expanded, disclosureIcon, folderIcon) => {
      const { container } = mountTreeItem({
        label: 'src',
        expandable: true,
        expanded,
        icon: 'folder',
        expandedIcon: 'folder-open',
      })

      expect(iconPaths(container.querySelector('.ui-tree-item__disclosure svg'))).toEqual(
        expectedIconPaths(disclosureIcon),
      )

      expect(iconPaths(container.querySelector('.ui-tree-item > svg'))).toEqual(
        expectedIconPaths(folderIcon),
      )
    },
  )

  it('retains the original icon when no expanded icon is supplied', () => {
    const { container } = mountTreeItem({
      label: 'src',
      expandable: true,
      expanded: true,
      icon: 'folder',
    })

    expect(iconPaths(container.querySelector('.ui-tree-item > svg'))).toEqual(
      expectedIconPaths('folder'),
    )
  })

  it('does not render a standalone expanded icon without a base icon', () => {
    const { container } = mountTreeItem({
      label: 'src',
      expandable: true,
      expanded: true,
      expandedIcon: 'folder-open',
    })

    expect(container.querySelector('.ui-tree-item > svg')).toBeNull()

    expect(iconPaths(container.querySelector('.ui-tree-item__disclosure svg'))).toEqual(
      expectedIconPaths('chevron-down'),
    )
  })

  it('emits a toggle without activating the parent node', () => {
    const { container, onToggle, onActivate } = mountTreeItem({
      label: 'src',
      expandable: true,
    })

    container.querySelector<HTMLElement>('.ui-tree-item__disclosure')?.click()

    expect(onToggle).toHaveBeenCalledExactlyOnceWith()
    expect(onActivate).not.toHaveBeenCalled()
  })

  it('does not emit a toggle for a non-expandable item', () => {
    const { container, onToggle, onActivate } = mountTreeItem({
      label: 'Card.vue',
    })

    container.querySelector<HTMLElement>('.ui-tree-item__disclosure')?.click()

    expect(onToggle).not.toHaveBeenCalled()
    expect(onActivate).not.toHaveBeenCalled()
  })

  it('allows ordinary label clicks to reach the parent node', () => {
    const { container, onToggle, onActivate } = mountTreeItem({
      label: 'src',
      expandable: true,
    })

    container.querySelector<HTMLElement>('.ui-tree-item__label')?.click()

    expect(onActivate).toHaveBeenCalledTimes(1)
    expect(onToggle).not.toHaveBeenCalled()
  })

  it('responds to externally controlled selection and expansion', async () => {
    const { container, currentProps, onToggle } = mountTreeItem({
      label: 'src',
      expandable: true,
      icon: 'folder',
      expandedIcon: 'folder-open',
    })

    currentProps.value = {
      ...currentProps.value,
      selected: true,
      expanded: true,
    }

    await nextTick()

    expect(container.querySelector('.ui-tree-item--selected')).not.toBeNull()

    expect(iconPaths(container.querySelector('.ui-tree-item__disclosure svg'))).toEqual(
      expectedIconPaths('chevron-down'),
    )

    expect(iconPaths(container.querySelector('.ui-tree-item > svg'))).toEqual(
      expectedIconPaths('folder-open'),
    )

    currentProps.value = {
      label: 'Card.vue',
      icon: 'file',
      selected: false,
      expandable: false,
      expanded: false,
    }

    await nextTick()

    expect(container.querySelector('.ui-tree-item--selected')).toBeNull()

    expect(container.querySelector('.ui-tree-item__disclosure svg')).toBeNull()

    expect(container.querySelector('.ui-tree-item__label')?.textContent).toBe('Card.vue')

    expect(iconPaths(container.querySelector('.ui-tree-item > svg'))).toEqual(
      expectedIconPaths('file'),
    )

    expect(onToggle).not.toHaveBeenCalled()
  })
})
