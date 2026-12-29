import { afterEach, describe, expect, it, vi } from 'vitest'
import { createApp, h, nextTick, ref, type App as VueApplication } from 'vue'
import UiCascadeInspector from '../../src/organisms/cascade-inspector/UiCascadeInspector.vue'
import type {
  UiCascadeInspectorProps,
  UiCascadeInspectorTarget,
  UiCascadeSource,
} from '../../src/organisms/cascade-inspector/types.js'

const mountedApplications: {
  readonly app: VueApplication
  readonly container: HTMLDivElement
}[] = []

const elementSource: UiCascadeSource = {
  documentUri: 'file:///workspace/index.html',
  label: 'index.html:3:1',
  start: 20,
  end: 42,
}

const leadingSource: UiCascadeSource = {
  documentUri: 'file:///workspace/styles.css',
  label: 'styles.css:5:3',
  start: 60,
  end: 84,
}

const lowerSource: UiCascadeSource = {
  documentUri: 'file:///workspace/styles.css',
  label: 'styles.css:9:3',
  start: 100,
  end: 120,
}

const targets: readonly UiCascadeInspectorTarget[] = [
  {
    id: 'card',
    label: 'article.card',
    source: elementSource,
    properties: [
      {
        name: 'color',
        explanation: 'Declaration applicability could not be established.',
        declarations: [
          {
            id: 'color-leading',
            selector: '.card',
            property: 'color',
            value: 'red',
            reason: 'Higher specificity',
            kind: 'leading',
            specificity: '0,1,0',
            important: true,
            source: leadingSource,
            context: 'Component stylesheet',
          },
          {
            id: 'color-lower',
            selector: 'article',
            property: 'color',
            value: 'blue',
            reason: 'Lower specificity',
            kind: 'lower',
            specificity: '0,0,1',
            important: false,
            source: lowerSource,
          },
          {
            id: 'color-conditional',
            selector: '.card:hover',
            property: 'color',
            value: 'green',
            reason: 'Conditional',
            kind: 'neutral',
          },
        ],
      },
      {
        name: 'display',
        declarations: [
          {
            id: 'display',
            selector: '.card',
            property: 'display',
            value: 'grid',
            reason: 'Potentially applicable declaration',
            kind: 'neutral',
          },
        ],
      },
      {
        name: 'width',
        declarations: [],
      },
    ],
  },
  {
    id: 'title',
    parentId: 'card',
    label: 'h2.title',
    properties: [
      {
        name: 'font-size',
        declarations: [
          {
            id: 'font-size',
            selector: '.title',
            property: 'font-size',
            value: '2rem',
            reason: 'Potentially applicable declaration',
            kind: 'neutral',
          },
        ],
      },
    ],
  },
  {
    id: 'title-child',
    parentId: 'title',
    label: 'span',
    properties: [],
  },
  {
    id: 'footer',
    label: 'footer',
    properties: [],
  },
]

function mountInspector(overrides: Partial<UiCascadeInspectorProps> = {}) {
  const container = document.createElement('div')

  const currentProps = ref<UiCascadeInspectorProps>({
    targets,
    modelValue: 'card',
    ...overrides,
  })

  const onSelect = vi.fn((id: string) => {
    currentProps.value = {
      ...currentProps.value,
      modelValue: id,
    }
  })

  const onNavigate = vi.fn<(source: UiCascadeSource) => void>()

  const app = createApp({
    render: () =>
      h(UiCascadeInspector, {
        ...currentProps.value,
        'onUpdate:modelValue': onSelect,
        onNavigate,
      }),
  })

  document.body.append(container)
  app.mount(container)
  mountedApplications.push({ app, container })

  function get<T extends HTMLElement = HTMLElement>(selector: string): T {
    const element = container.querySelector<T>(selector)

    if (!element) {
      throw new Error(`Missing cascade inspector element: ${selector}`)
    }

    return element
  }

  function browseButton(): HTMLButtonElement {
    return get<HTMLButtonElement>('.ui-cascade-inspector__header button')
  }

  async function browse(): Promise<void> {
    browseButton().click()
    await nextTick()
  }

  function properties(): HTMLDetailsElement[] {
    return Array.from(
      container.querySelectorAll<HTMLDetailsElement>('details.ui-cascade-inspector__property'),
    )
  }

  function declarations(): HTMLElement[] {
    return Array.from(container.querySelectorAll<HTMLElement>('.ui-cascade-declaration'))
  }

  function treeItem(id: string): HTMLElement {
    return get(`[role="treeitem"][data-node-id="${id}"]`)
  }

  async function select(id: string): Promise<void> {
    treeItem(id).click()
    await nextTick()
    await nextTick()
  }

  function sourceButtons(): HTMLButtonElement[] {
    return Array.from(container.querySelectorAll<HTMLButtonElement>('button.ui-source-location'))
  }

  return {
    container,
    currentProps,
    onSelect,
    onNavigate,
    get,
    browseButton,
    browse,
    properties,
    declarations,
    treeItem,
    select,
    sourceButtons,
  }
}

afterEach(() => {
  mountedApplications.splice(0).forEach(({ app, container }) => {
    app.unmount()
    container.remove()
  })
})

describe('UiCascadeInspector', () => {
  it('renders the selected element and its source location', () => {
    const inspector = mountInspector()

    const target = inspector.get('.ui-cascade-inspector__target')

    expect(target.textContent).toContain('Selected element')
    expect(target.textContent).toContain('article.card')
    expect(target.textContent).toContain(elementSource.label)

    expect(inspector.browseButton().textContent?.trim()).toBe('Browse elements')

    expect(inspector.browseButton().getAttribute('aria-expanded')).toBe('false')

    expect(inspector.browseButton().disabled).toBe(false)
    expect(inspector.container.querySelector('[role="tree"]')).toBeNull()
  })

  it('preserves property ordering and initially expands the first property', () => {
    const inspector = mountInspector()

    const properties = inspector.properties()

    expect(properties).toHaveLength(3)

    expect(properties.map((property) => property.querySelector('summary')?.textContent)).toEqual([
      expect.stringContaining('color'),
      expect.stringContaining('display'),
      expect.stringContaining('width'),
    ])

    expect(properties.map((property) => property.open)).toEqual([true, false, false])
  })

  it('renders singular, plural and zero declaration counts', () => {
    const inspector = mountInspector()

    const summaries = inspector
      .properties()
      .map((property) => property.querySelector('summary')?.textContent)

    expect(summaries[0]).toMatch(/3\s+declarations/)
    expect(summaries[1]).toMatch(/1\s+declaration\b/)
    expect(summaries[1]).not.toContain('declarations')
    expect(summaries[2]).toMatch(/0\s+declarations/)
  })

  it('renders property explanations only when supplied', () => {
    const inspector = mountInspector()

    const explanations = inspector.container.querySelectorAll('.ui-cascade-inspector__explanation')

    expect(explanations).toHaveLength(1)

    expect(explanations[0]?.textContent?.trim()).toBe(
      'Declaration applicability could not be established.',
    )
  })

  it('preserves declaration ordering and supplied classifications', () => {
    const inspector = mountInspector()

    const rows = inspector.declarations()

    expect(rows).toHaveLength(4)

    expect(rows[0]?.classList.contains('ui-cascade-declaration--leading')).toBe(true)

    expect(rows[1]?.classList.contains('ui-cascade-declaration--lower')).toBe(true)

    expect(rows[2]?.classList.contains('ui-cascade-declaration--neutral')).toBe(true)

    expect(rows[3]?.classList.contains('ui-cascade-declaration--neutral')).toBe(true)

    expect(rows[0]?.textContent).toContain('Higher specificity')
    expect(rows[1]?.textContent).toContain('Lower specificity')
    expect(rows[2]?.textContent).toContain('Conditional')
    expect(rows[3]?.textContent).toContain('Potentially applicable declaration')
  })

  it('preserves declaration syntax, specificity, importance and context', () => {
    const inspector = mountInspector()

    const rows = inspector.declarations()

    expect(rows[0]?.textContent).toContain('.card')
    expect(rows[0]?.textContent).toContain('color: red !important;')
    expect(rows[0]?.textContent).toContain('0,1,0')
    expect(rows[0]?.textContent).toContain('Component stylesheet')

    expect(rows[1]?.textContent).toContain('color: blue;')
    expect(rows[1]?.textContent).toContain('0,0,1')
    expect(rows[1]?.textContent).not.toContain('!important')
    expect(rows[1]?.textContent).not.toContain('Component stylesheet')

    expect(rows[2]?.textContent).toContain('.card:hover')
    expect(rows[2]?.textContent).toContain('color: green;')
    expect(rows[2]?.textContent).not.toContain('!important')
    expect(rows[2]?.textContent).not.toContain('0,1,0')

    expect(rows[3]?.textContent).toContain('display: grid;')
  })

  it('supports independent property disclosure', async () => {
    const inspector = mountInspector()

    const [color, display] = inspector.properties()

    if (!color || !display) {
      throw new Error('Missing cascade properties')
    }

    display.open = true
    display.dispatchEvent(new Event('toggle'))

    await nextTick()

    expect(color.open).toBe(true)
    expect(display.open).toBe(true)

    color.open = false
    color.dispatchEvent(new Event('toggle'))

    await nextTick()

    expect(color.open).toBe(false)
    expect(display.open).toBe(true)
    expect(inspector.onNavigate).not.toHaveBeenCalled()
  })

  it('emits complete target and declaration source locations independently', () => {
    const inspector = mountInspector()

    const buttons = inspector.sourceButtons()

    expect(buttons).toHaveLength(3)

    buttons.forEach((button) => button.click())

    expect(inspector.onNavigate).toHaveBeenCalledTimes(3)
    expect(inspector.onNavigate).toHaveBeenNthCalledWith(1, elementSource)
    expect(inspector.onNavigate).toHaveBeenNthCalledWith(2, leadingSource)
    expect(inspector.onNavigate).toHaveBeenNthCalledWith(3, lowerSource)
    expect(inspector.onSelect).not.toHaveBeenCalled()
  })

  it('omits source navigation when the selected target has no source', () => {
    const inspector = mountInspector({ modelValue: 'title' })

    expect(inspector.container.textContent).toContain('h2.title')
    expect(inspector.container.textContent).toContain('font-size: 2rem;')
    expect(inspector.sourceButtons()).toHaveLength(0)
  })

  it('opens the hierarchical element browser with parent elements expanded', async () => {
    const inspector = mountInspector()

    await inspector.browse()

    const tree = inspector.get('[role="tree"]')

    expect(tree.getAttribute('aria-label')).toBe('Elements')

    expect(inspector.browseButton().textContent?.trim()).toBe('Back')
    expect(inspector.browseButton().getAttribute('aria-expanded')).toBe('true')

    expect(inspector.treeItem('card').getAttribute('aria-expanded')).toBe('true')
    expect(inspector.treeItem('title').getAttribute('aria-expanded')).toBe('true')

    expect(inspector.treeItem('card').getAttribute('aria-selected')).toBe('true')

    expect(inspector.treeItem('card').getAttribute('aria-label')).toBe(
      'article.card (index.html:3:1)',
    )

    expect(inspector.treeItem('title').getAttribute('aria-label')).toBe('h2.title')

    expect(inspector.treeItem('title-child').getAttribute('aria-label')).toBe('span')

    expect(inspector.treeItem('footer').hasAttribute('aria-expanded')).toBe(false)

    expect(inspector.properties()).toHaveLength(0)
    expect(inspector.declarations()).toHaveLength(0)
  })

  it('closes the browser without changing selection when Back is activated', async () => {
    const inspector = mountInspector()

    await inspector.browse()
    await inspector.browse()

    expect(inspector.container.querySelector('[role="tree"]')).toBeNull()
    expect(inspector.properties()).toHaveLength(3)

    expect(inspector.browseButton().getAttribute('aria-expanded')).toBe('false')

    expect(inspector.onSelect).not.toHaveBeenCalled()
    expect(inspector.onNavigate).not.toHaveBeenCalled()
  })

  it('restores initial parent expansion when reopening the browser', async () => {
    const inspector = mountInspector()

    await inspector.browse()

    const disclosure = inspector
      .treeItem('title')
      .querySelector<HTMLElement>('.ui-tree-item__disclosure')

    if (!disclosure) {
      throw new Error('Missing element disclosure')
    }

    disclosure.click()
    await nextTick()

    expect(inspector.treeItem('title').getAttribute('aria-expanded')).toBe('false')

    await inspector.browse()
    await inspector.browse()

    expect(inspector.treeItem('title').getAttribute('aria-expanded')).toBe('true')

    expect(inspector.treeItem('title-child')).toBeTruthy()
  })

  it('selects a different target, closes the browser and restores focus', async () => {
    const inspector = mountInspector()

    await inspector.browse()
    await inspector.select('title')

    expect(inspector.onSelect).toHaveBeenCalledExactlyOnceWith('title')
    expect(inspector.onNavigate).not.toHaveBeenCalled()

    expect(inspector.currentProps.value.modelValue).toBe('title')
    expect(inspector.container.querySelector('[role="tree"]')).toBeNull()
    expect(document.activeElement).toBe(inspector.browseButton())

    expect(inspector.container.textContent).toContain('h2.title')
    expect(inspector.container.textContent).toContain('font-size: 2rem;')
    expect(inspector.container.textContent).not.toContain('color: red')
    expect(inspector.properties()).toHaveLength(1)
    expect(inspector.properties()[0]?.open).toBe(true)
  })

  it('selects a nested target with no declarations', async () => {
    const inspector = mountInspector()

    await inspector.browse()
    await inspector.select('title-child')

    expect(inspector.onSelect).toHaveBeenCalledExactlyOnceWith('title-child')
    expect(inspector.container.textContent).toContain('span')
    expect(inspector.container.textContent).toContain('No declarations to inspect.')

    expect(inspector.properties()).toHaveLength(0)
    expect(document.activeElement).toBe(inspector.browseButton())
  })

  it('allows browsing when targets exist but no element is selected', async () => {
    const inspector = mountInspector({ modelValue: null })

    expect(inspector.container.textContent).toContain('No element selected')
    expect(inspector.container.textContent).toContain('No declarations to inspect.')

    expect(inspector.browseButton().disabled).toBe(false)

    await inspector.browse()
    await inspector.select('card')

    expect(inspector.onSelect).toHaveBeenCalledExactlyOnceWith('card')
    expect(inspector.properties()).toHaveLength(3)
  })

  it('handles a selection that does not match an available target', () => {
    const inspector = mountInspector({ modelValue: 'missing' })

    expect(inspector.container.textContent).toContain('No element selected')
    expect(inspector.container.textContent).toContain('No declarations to inspect.')

    expect(inspector.browseButton().disabled).toBe(false)
    expect(inspector.properties()).toHaveLength(0)
  })

  it('disables browsing when no targets are available', async () => {
    const inspector = mountInspector({
      targets: [],
      modelValue: null,
    })

    expect(inspector.browseButton().disabled).toBe(true)
    expect(inspector.container.textContent).toContain('No element selected')
    expect(inspector.container.textContent).toContain('No declarations to inspect.')

    await inspector.browse()

    expect(inspector.container.querySelector('[role="tree"]')).toBeNull()
    expect(inspector.onSelect).not.toHaveBeenCalled()
  })

  it('renders the empty declaration state for a selected element', () => {
    const inspector = mountInspector({ modelValue: 'footer' })

    expect(inspector.container.textContent).toContain('footer')
    expect(inspector.container.textContent).toContain('No declarations to inspect.')

    expect(inspector.container.textContent).not.toContain('No element selected')
    expect(inspector.properties()).toHaveLength(0)
  })

  it('disables browsing and source navigation without hiding evidence', async () => {
    const inspector = mountInspector({ disabled: true })

    expect(inspector.browseButton().disabled).toBe(true)
    expect(inspector.declarations()).toHaveLength(4)

    const buttons = inspector.sourceButtons()

    expect(buttons).toHaveLength(3)

    for (const button of buttons) {
      expect(button.disabled).toBe(true)
      button.click()
    }

    await inspector.browse()

    expect(inspector.container.querySelector('[role="tree"]')).toBeNull()
    expect(inspector.onNavigate).not.toHaveBeenCalled()
    expect(inspector.onSelect).not.toHaveBeenCalled()
  })

  it.each([false, true])(
    'renders read-only evidence without navigation when disabled is %s',
    (disabled) => {
      const inspector = mountInspector({
        readOnly: true,
        disabled,
      })

      expect(inspector.container.querySelector('.ui-cascade-inspector__header button')).toBeNull()

      expect(inspector.container.querySelector('[role="tree"]')).toBeNull()
      expect(inspector.sourceButtons()).toHaveLength(0)
      expect(inspector.declarations()).toHaveLength(4)

      const locations = inspector.container.querySelectorAll<HTMLElement>(
        '.ui-source-location--read-only',
      )

      expect(locations).toHaveLength(3)

      for (const location of locations) {
        expect(location.tagName).toBe('SPAN')
        expect(location.hasAttribute('tabindex')).toBe(false)
        location.click()
      }

      expect(inspector.onNavigate).not.toHaveBeenCalled()
      expect(inspector.onSelect).not.toHaveBeenCalled()
    },
  )

  it('hides an open browser when disabled and restores it when enabled', async () => {
    const inspector = mountInspector()

    await inspector.browse()

    inspector.currentProps.value = {
      ...inspector.currentProps.value,
      disabled: true,
    }

    await nextTick()

    expect(inspector.container.querySelector('[role="tree"]')).toBeNull()
    expect(inspector.browseButton().disabled).toBe(true)
    expect(inspector.declarations()).toHaveLength(4)

    inspector.currentProps.value = {
      ...inspector.currentProps.value,
      disabled: false,
    }

    await nextTick()

    expect(inspector.container.querySelector('[role="tree"]')).not.toBeNull()
    expect(inspector.browseButton().disabled).toBe(false)
    expect(inspector.onSelect).not.toHaveBeenCalled()
  })

  it('reactively switches between interactive and read-only presentation', async () => {
    const inspector = mountInspector()

    await inspector.browse()

    inspector.currentProps.value = {
      ...inspector.currentProps.value,
      readOnly: true,
    }

    await nextTick()

    expect(inspector.container.querySelector('[role="tree"]')).toBeNull()
    expect(inspector.sourceButtons()).toHaveLength(0)
    expect(inspector.declarations()).toHaveLength(4)

    inspector.currentProps.value = {
      ...inspector.currentProps.value,
      readOnly: false,
    }

    await nextTick()

    expect(inspector.container.querySelector('[role="tree"]')).not.toBeNull()

    await inspector.browse()

    expect(inspector.sourceButtons()).toHaveLength(3)
    expect(inspector.onNavigate).not.toHaveBeenCalled()
  })

  it('closes the element browser when analysis removes all targets', async () => {
    const inspector = mountInspector()

    await inspector.browse()

    inspector.currentProps.value = {
      ...inspector.currentProps.value,
      targets: [],
      modelValue: null,
    }

    await nextTick()

    expect(inspector.container.querySelector('[role="tree"]')).toBeNull()
    expect(inspector.browseButton().disabled).toBe(true)
    expect(inspector.browseButton().textContent?.trim()).toBe('Browse elements')
    expect(inspector.browseButton().getAttribute('aria-expanded')).toBe('false')
    expect(inspector.container.textContent).toContain('No element selected')
    expect(inspector.container.textContent).toContain('No declarations to inspect.')
    expect(inspector.onSelect).not.toHaveBeenCalled()
    expect(inspector.onNavigate).not.toHaveBeenCalled()
  })

  it('returns to normal inspection when targets become available again', async () => {
    const inspector = mountInspector()

    await inspector.browse()

    inspector.currentProps.value = {
      ...inspector.currentProps.value,
      targets: [],
      modelValue: null,
    }

    await nextTick()

    inspector.currentProps.value = {
      ...inspector.currentProps.value,
      targets,
      modelValue: 'card',
    }

    await nextTick()

    expect(inspector.container.querySelector('[role="tree"]')).toBeNull()
    expect(inspector.browseButton().disabled).toBe(false)
    expect(inspector.properties()).toHaveLength(3)

    await inspector.browse()

    expect(inspector.treeItem('card').getAttribute('aria-selected')).toBe('true')
    expect(inspector.treeItem('title-child')).toBeTruthy()
    expect(inspector.onSelect).not.toHaveBeenCalled()
  })

  it('preserves focus acquired by another control during target selection', async () => {
    const inspector = mountInspector()
    const outside = document.createElement('button')

    document.body.append(outside)

    try {
      await inspector.browse()

      const target = inspector.treeItem('title')

      target.focus()
      target.click()

      outside.focus()

      await nextTick()
      await nextTick()

      expect(inspector.onSelect).toHaveBeenCalledExactlyOnceWith('title')
      expect(inspector.container.querySelector('[role="tree"]')).toBeNull()
      expect(document.activeElement).toBe(outside)
    } finally {
      outside.remove()
    }
  })

  it('updates the displayed evidence when selection changes externally', async () => {
    const inspector = mountInspector()

    inspector.currentProps.value = {
      ...inspector.currentProps.value,
      modelValue: 'title',
    }

    await nextTick()

    expect(inspector.container.textContent).toContain('h2.title')
    expect(inspector.container.textContent).toContain('font-size: 2rem;')
    expect(inspector.container.textContent).not.toContain('color: red')
    expect(inspector.sourceButtons()).toHaveLength(0)
    expect(inspector.properties()).toHaveLength(1)
    expect(inspector.onSelect).not.toHaveBeenCalled()
  })

  it('replaces analysis evidence without retaining stale declarations', async () => {
    const inspector = mountInspector()

    inspector.currentProps.value = {
      ...inspector.currentProps.value,
      targets: [
        {
          id: 'card',
          label: 'article.updated',
          properties: [
            {
              name: 'padding',
              declarations: [
                {
                  id: 'padding',
                  selector: '.updated',
                  property: 'padding',
                  value: '8px',
                  reason: 'Not evaluated',
                  kind: 'neutral',
                },
              ],
            },
          ],
        },
      ],
    }

    await nextTick()

    expect(inspector.container.textContent).toContain('article.updated')
    expect(inspector.container.textContent).toContain('padding: 8px;')
    expect(inspector.container.textContent).toContain('Not evaluated')

    expect(inspector.container.textContent).not.toContain('article.card')
    expect(inspector.container.textContent).not.toContain('color: red')
    expect(inspector.container.textContent).not.toContain('Higher specificity')

    expect(inspector.declarations()).toHaveLength(1)
    expect(inspector.sourceButtons()).toHaveLength(0)
    expect(inspector.onSelect).not.toHaveBeenCalled()

    await inspector.browse()

    expect(inspector.treeItem('card').getAttribute('aria-label')).toBe('article.updated')

    expect(inspector.container.querySelector('[data-node-id="title"]')).toBeNull()
  })
})
