import { afterEach, describe, expect, it, vi } from 'vitest'
import { createApp, h, nextTick, ref, type App as VueApplication } from 'vue'
import UiFindingsExplorer from '../../src/organisms/findings-explorer/UiFindingsExplorer.vue'
import type {
  UiFindingCategory,
  UiFindingSource,
  UiFindingsExplorerProps,
} from '../../src/organisms/findings-explorer/types.js'

const mountedApplications: {
  readonly app: VueApplication
  readonly container: HTMLDivElement
}[] = []

const definition: UiFindingSource = {
  documentUri: 'file:///workspace/styles.css',
  label: 'styles.css:3:1',
  start: 20,
  end: 42,
  context: 'Global stylesheet',
  excerpt: '.card { color: red; }',
}

const reference: UiFindingSource = {
  documentUri: 'file:///workspace/Card.vue',
  label: 'Card.vue:5:3',
  start: 50,
  end: 65,
  context: 'Vue template',
}

const documentSource: UiFindingSource = {
  documentUri: 'file:///workspace/App.vue',
  label: 'App.vue',
}

const categories: readonly UiFindingCategory[] = [
  {
    id: 'classes',
    label: 'CSS classes',
    findings: [
      {
        id: 'card',
        label: '.card',
        summary: '1 definition, 2 references',
        sections: [
          {
            id: 'definitions',
            label: 'Definitions',
            count: 1,
            description: 'Declared selectors',
            sources: [definition],
          },
          {
            id: 'references',
            label: 'References',
            count: 2,
            sources: [reference, documentSource],
          },
          {
            id: 'unresolved',
            label: 'Unresolved references',
            count: 0,
            sources: [],
          },
        ],
      },
      {
        id: 'button',
        label: '.button',
        sections: [],
      },
    ],
  },
  {
    id: 'properties',
    label: 'Custom properties',
    findings: [
      {
        id: 'card-color',
        label: '--card-color',
        sections: [
          {
            id: 'definitions',
            label: 'Definitions',
            sources: [],
          },
        ],
      },
    ],
  },
  {
    id: 'components',
    label: 'Components',
    findings: [
      {
        id: 'card-component',
        label: 'CardComponent',
        monospace: false,
        summary: 'Component symbol',
        sections: [],
      },
    ],
  },
  {
    id: 'empty',
    label: 'Empty category',
    findings: [],
  },
]

function mountExplorer(overrides: Partial<UiFindingsExplorerProps> = {}) {
  const container = document.createElement('div')

  const currentProps = ref<UiFindingsExplorerProps>({
    categories,
    level: 3,
    ...overrides,
  })

  const onNavigate = vi.fn<(source: UiFindingSource) => void>()

  const app = createApp({
    render: () =>
      h(UiFindingsExplorer, {
        ...currentProps.value,
        onNavigate,
      }),
  })

  document.body.append(container)
  app.mount(container)
  mountedApplications.push({ app, container })

  function get<T extends HTMLElement = HTMLElement>(selector: string): T {
    const element = container.querySelector<T>(selector)

    if (!element) {
      throw new Error(`Missing findings element: ${selector}`)
    }

    return element
  }

  function searchInput(): HTMLInputElement {
    return get<HTMLInputElement>('input[type="search"][aria-label="Filter findings"]')
  }

  async function search(value: string): Promise<void> {
    const input = searchInput()

    input.value = value
    input.dispatchEvent(new Event('input', { bubbles: true }))

    await nextTick()
  }

  function status(): string | undefined {
    return get('[role="status"]').textContent?.trim()
  }

  function categoryGroups(): HTMLDetailsElement[] {
    return Array.from(
      container.querySelectorAll<HTMLDetailsElement>('.ui-findings-explorer__categories > details'),
    )
  }

  function findingGroups(): HTMLDetailsElement[] {
    return categoryGroups().flatMap((category) =>
      Array.from(category.querySelectorAll<HTMLDetailsElement>('details')),
    )
  }

  function finding(label: string): HTMLDetailsElement {
    const element = findingGroups().find((group) =>
      group.querySelector('summary')?.textContent?.includes(label),
    )

    if (!element) {
      throw new Error(`Missing finding: ${label}`)
    }

    return element
  }

  async function disclose(group: HTMLDetailsElement, open: boolean): Promise<void> {
    group.open = open
    group.dispatchEvent(new Event('toggle'))

    await nextTick()
  }

  function sourceButtons(): HTMLButtonElement[] {
    return Array.from(
      container.querySelectorAll<HTMLButtonElement>('.ui-findings-explorer__source button'),
    )
  }

  return {
    container,
    currentProps,
    onNavigate,
    get,
    searchInput,
    search,
    status,
    categoryGroups,
    findingGroups,
    finding,
    disclose,
    sourceButtons,
  }
}

afterEach(() => {
  mountedApplications.splice(0).forEach(({ app, container }) => {
    app.unmount()
    container.remove()
  })
})

describe('UiFindingsExplorer', () => {
  it('renders an accessible search input and initial finding count', () => {
    const explorer = mountExplorer()

    expect(explorer.searchInput().value).toBe('')
    expect(explorer.searchInput().placeholder).toBe('Filter findings')
    expect(explorer.searchInput().disabled).toBe(false)
    expect(explorer.status()).toBe('4 of 4 findings')
  })

  it('preserves category and finding ordering while omitting empty categories', () => {
    const explorer = mountExplorer()

    const summaries = explorer
      .categoryGroups()
      .map((group) => group.querySelector('summary')?.textContent)

    expect(summaries).toHaveLength(3)
    expect(summaries[0]).toContain('CSS classes')
    expect(summaries[1]).toContain('Custom properties')
    expect(summaries[2]).toContain('Components')

    expect(explorer.container.textContent).not.toContain('Empty category')

    const findings = explorer
      .findingGroups()
      .map((group) => group.querySelector('summary')?.textContent)

    expect(findings).toHaveLength(4)
    expect(findings[0]).toContain('.card')
    expect(findings[1]).toContain('.button')
    expect(findings[2]).toContain('--card-color')
    expect(findings[3]).toContain('CardComponent')
  })

  it('initially expands categories and collapses individual findings', () => {
    const explorer = mountExplorer()

    expect(explorer.categoryGroups().every((group) => group.open)).toBe(true)

    expect(explorer.findingGroups().every((group) => !group.open)).toBe(true)
  })

  it.each(['card', 'CARD', 'CaRd', '  card  '])(
    'filters finding labels using the search term %s',
    async (query) => {
      const explorer = mountExplorer()

      await explorer.search(query)

      expect(explorer.status()).toBe('3 of 4 findings')
      expect(explorer.categoryGroups()).toHaveLength(3)
      expect(explorer.findingGroups()).toHaveLength(3)

      expect(explorer.finding('.card')).toBeTruthy()
      expect(explorer.finding('--card-color')).toBeTruthy()
      expect(explorer.finding('CardComponent')).toBeTruthy()

      expect(explorer.container.textContent).not.toContain('.button')
    },
  )

  it('removes unmatched categories and updates the visible category count', async () => {
    const explorer = mountExplorer()

    await explorer.search('button')

    expect(explorer.status()).toBe('1 of 4 findings')
    expect(explorer.categoryGroups()).toHaveLength(1)
    expect(explorer.findingGroups()).toHaveLength(1)

    const summary = explorer.categoryGroups()[0]?.querySelector('summary')

    expect(summary?.textContent).toContain('CSS classes')
    expect(summary?.textContent).toContain('1')
    expect(explorer.finding('.button')).toBeTruthy()

    expect(explorer.container.textContent).not.toContain('Custom properties')
    expect(explorer.container.textContent).not.toContain('CardComponent')
  })

  it.each([
    'CSS classes',
    '1 definition',
    'styles.css',
    'Global stylesheet',
    'color: red',
    'Declared selectors',
  ])('does not match non-label content: %s', async (query) => {
    const explorer = mountExplorer()

    await explorer.search(query)

    expect(explorer.status()).toBe('0 of 4 findings')
    expect(explorer.categoryGroups()).toHaveLength(0)
    expect(explorer.findingGroups()).toHaveLength(0)

    expect(explorer.get('.ui-empty-state h3').textContent?.trim()).toBe('No matching findings')
  })

  it('restores all findings when the search is cleared', async () => {
    const explorer = mountExplorer()

    await explorer.search('button')

    expect(explorer.status()).toBe('1 of 4 findings')

    await explorer.search('')

    expect(explorer.status()).toBe('4 of 4 findings')
    expect(explorer.categoryGroups()).toHaveLength(3)
    expect(explorer.findingGroups()).toHaveLength(4)
  })

  it('treats a whitespace-only search as empty', async () => {
    const explorer = mountExplorer()

    await explorer.search('   ')

    expect(explorer.status()).toBe('4 of 4 findings')
    expect(explorer.findingGroups()).toHaveLength(4)
  })

  it('renders the no-findings state at the supplied heading level', () => {
    const explorer = mountExplorer({
      categories: [],
      level: 4,
    })

    expect(explorer.status()).toBe('0 of 0 findings')

    expect(explorer.get('.ui-empty-state h4').textContent?.trim()).toBe('No findings yet')

    expect(explorer.get('.ui-empty-state').textContent).toContain(
      'No symbols were discovered by the analysis.',
    )

    expect(explorer.categoryGroups()).toHaveLength(0)
    expect(explorer.searchInput().disabled).toBe(false)
  })

  it('treats categories containing no findings as empty analysis', () => {
    const explorer = mountExplorer({
      categories: [
        {
          id: 'empty',
          label: 'Empty category',
          findings: [],
        },
      ],
    })

    expect(explorer.status()).toBe('0 of 0 findings')

    expect(explorer.get('.ui-empty-state h3').textContent?.trim()).toBe('No findings yet')

    expect(explorer.categoryGroups()).toHaveLength(0)
  })

  it('provides search guidance when no findings match', async () => {
    const explorer = mountExplorer()

    await explorer.search('nonexistent-symbol')

    expect(explorer.status()).toBe('0 of 4 findings')

    expect(explorer.get('.ui-empty-state h3').textContent?.trim()).toBe('No matching findings')

    expect(explorer.get('.ui-empty-state').textContent).toContain('Try a different search term.')

    expect(explorer.searchInput().value).toBe('nonexistent-symbol')
    expect(explorer.categoryGroups()).toHaveLength(0)
  })

  it('renders optional finding summaries and monospace preferences', () => {
    const explorer = mountExplorer()

    const card = explorer.finding('.card')
    const button = explorer.finding('.button')
    const component = explorer.finding('CardComponent')

    expect(card.querySelector('summary')?.textContent).toContain('1 definition, 2 references')

    expect(button.querySelector('summary')?.textContent?.trim()).toBe('.button')

    expect(component.querySelector('summary')?.textContent).toContain('Component symbol')

    expect(card.querySelector('.ui-finding-group__label--monospace')).not.toBeNull()

    expect(component.querySelector('.ui-finding-group__label--monospace')).toBeNull()
  })

  it('renders section labels, optional counts and descriptions', async () => {
    const explorer = mountExplorer()

    const card = explorer.finding('.card')

    await explorer.disclose(card, true)

    const sections = Array.from(card.querySelectorAll('.ui-finding-section'))

    expect(sections).toHaveLength(3)

    expect(sections[0]?.textContent).toContain('Definitions')
    expect(sections[0]?.textContent).toContain('Declared selectors')
    expect(sections[1]?.textContent).toContain('References')
    expect(sections[2]?.textContent).toContain('Unresolved references')

    expect(sections[2]?.querySelector('.ui-text--caption')?.textContent?.trim()).toBe('0')

    const property = explorer.finding('--card-color')

    await explorer.disclose(property, true)

    expect(property.querySelector('.ui-finding-section .ui-text--caption')).toBeNull()
  })

  it('renders source excerpts and contexts only when supplied', async () => {
    const explorer = mountExplorer()

    await explorer.disclose(explorer.finding('.card'), true)

    const sources = Array.from(explorer.container.querySelectorAll('.ui-findings-explorer__source'))

    expect(sources).toHaveLength(3)

    expect(sources[0]?.querySelector('.ui-text--code')?.textContent?.trim()).toBe(
      definition.excerpt,
    )

    expect(sources[0]?.textContent).toContain(definition.label)
    expect(sources[0]?.textContent).toContain(definition.context)

    expect(sources[1]?.querySelector('.ui-text--code')).toBeNull()
    expect(sources[1]?.textContent).toContain(reference.context)

    expect(sources[2]?.querySelector('.ui-text--code')).toBeNull()
    expect(sources[2]?.textContent?.trim()).toBe(documentSource.label)
  })

  it('supports independent category and finding disclosure', async () => {
    const explorer = mountExplorer()

    const card = explorer.finding('.card')
    const button = explorer.finding('.button')

    await explorer.disclose(card, true)

    expect(card.open).toBe(true)
    expect(button.open).toBe(false)

    await explorer.disclose(button, true)

    expect(card.open).toBe(true)
    expect(button.open).toBe(true)

    await explorer.disclose(card, false)

    expect(card.open).toBe(false)
    expect(button.open).toBe(true)

    const category = explorer.categoryGroups()[0]

    expect(category).toBeDefined()

    if (!category) {
      throw new Error('Missing CSS classes category')
    }

    await explorer.disclose(category, false)

    expect(category.open).toBe(false)
    expect(explorer.categoryGroups()[1]?.open).toBe(true)
    expect(explorer.onNavigate).not.toHaveBeenCalled()
  })

  it('emits complete source objects for independent navigation requests', async () => {
    const explorer = mountExplorer()

    await explorer.disclose(explorer.finding('.card'), true)

    const buttons = explorer.sourceButtons()

    expect(buttons).toHaveLength(3)

    buttons.forEach((button) => button.click())

    expect(explorer.onNavigate).toHaveBeenCalledTimes(3)
    expect(explorer.onNavigate).toHaveBeenNthCalledWith(1, definition)
    expect(explorer.onNavigate).toHaveBeenNthCalledWith(2, reference)
    expect(explorer.onNavigate).toHaveBeenNthCalledWith(3, documentSource)
  })

  it('disables search and source navigation when disabled', async () => {
    const explorer = mountExplorer({ disabled: true })

    expect(explorer.searchInput().disabled).toBe(true)

    await explorer.disclose(explorer.finding('.card'), true)

    const buttons = explorer.sourceButtons()

    expect(buttons).toHaveLength(3)

    for (const button of buttons) {
      expect(button.disabled).toBe(true)
      button.click()
    }

    expect(explorer.onNavigate).not.toHaveBeenCalled()
    expect(explorer.status()).toBe('4 of 4 findings')
  })

  it('reactively enables and disables controls without resetting the search', async () => {
    const explorer = mountExplorer()

    await explorer.search('.card')

    explorer.currentProps.value = {
      ...explorer.currentProps.value,
      disabled: true,
    }

    await nextTick()

    expect(explorer.searchInput().disabled).toBe(true)
    expect(explorer.searchInput().value).toBe('.card')
    expect(explorer.status()).toBe('1 of 4 findings')

    await explorer.disclose(explorer.finding('.card'), true)

    expect(explorer.sourceButtons().every((button) => button.disabled)).toBe(true)

    explorer.currentProps.value = {
      ...explorer.currentProps.value,
      disabled: false,
    }

    await nextTick()

    expect(explorer.searchInput().disabled).toBe(false)
    expect(explorer.searchInput().value).toBe('.card')

    const buttons = explorer.sourceButtons()

    expect(buttons).toHaveLength(3)
    expect(buttons.every((button) => !button.disabled)).toBe(true)

    buttons[0]?.click()

    expect(explorer.onNavigate).toHaveBeenCalledExactlyOnceWith(definition)
  })

  it('updates findings and totals while preserving the active search', async () => {
    const explorer = mountExplorer()

    await explorer.search('card')

    explorer.currentProps.value = {
      ...explorer.currentProps.value,
      categories: [
        {
          id: 'replacement',
          label: 'Replacement category',
          findings: [
            {
              id: 'replacement-card',
              label: '.card-new',
              sections: [],
            },
            {
              id: 'layout',
              label: '.layout',
              sections: [],
            },
          ],
        },
      ],
    }

    await nextTick()

    expect(explorer.searchInput().value).toBe('card')
    expect(explorer.status()).toBe('1 of 2 findings')
    expect(explorer.categoryGroups()).toHaveLength(1)
    expect(explorer.findingGroups()).toHaveLength(1)
    expect(explorer.finding('.card-new')).toBeTruthy()

    expect(explorer.container.textContent).not.toContain('CardComponent')
    expect(explorer.container.textContent).not.toContain('.layout')

    await explorer.search('')

    expect(explorer.status()).toBe('2 of 2 findings')
    expect(explorer.finding('.layout')).toBeTruthy()
  })

  it('preserves disclosure state for surviving categories and findings during analysis updates', async () => {
    const explorer = mountExplorer()

    const card = explorer.finding('.card')
    const category = explorer.categoryGroups()[0]

    if (!category) {
      throw new Error('Missing CSS classes category')
    }

    await explorer.disclose(card, true)
    await explorer.disclose(category, false)

    explorer.currentProps.value = {
      ...explorer.currentProps.value,
      categories: categories.map((entry) => ({
        ...entry,
        findings: entry.findings.map((finding) => ({
          ...finding,
          summary: 'Updated analysis',
        })),
      })),
    }

    await nextTick()

    expect(explorer.categoryGroups()[0]).toBe(category)
    expect(explorer.finding('.card')).toBe(card)
    expect(category.open).toBe(false)
    expect(card.open).toBe(true)
    expect(card.textContent).toContain('Updated analysis')
    expect(explorer.onNavigate).not.toHaveBeenCalled()
  })

  it('preserves distinct source identities when identically labelled locations are reordered', async () => {
    const first: UiFindingSource = {
      ...definition,
      label: 'styles.css:3:1',
    }

    const second: UiFindingSource = {
      ...first,
      documentUri: 'file:///workspace/other/styles.css',
    }

    function sourceCategories(sources: readonly UiFindingSource[]): readonly UiFindingCategory[] {
      return [
        {
          id: 'classes',
          label: 'CSS classes',
          findings: [
            {
              id: 'card',
              label: '.card',
              sections: [
                {
                  id: 'definitions',
                  label: 'Definitions',
                  sources,
                },
              ],
            },
          ],
        },
      ]
    }

    const explorer = mountExplorer({
      categories: sourceCategories([first, second]),
    })

    await explorer.disclose(explorer.finding('.card'), true)

    const original = explorer.sourceButtons()

    expect(original).toHaveLength(2)

    explorer.currentProps.value = {
      ...explorer.currentProps.value,
      categories: sourceCategories([second, first]),
    }

    await nextTick()

    const reordered = explorer.sourceButtons()

    expect(reordered).toHaveLength(2)
    expect(reordered[0]).toBe(original[1])
    expect(reordered[1]).toBe(original[0])

    reordered[0]?.click()
    reordered[1]?.click()

    expect(explorer.onNavigate).toHaveBeenNthCalledWith(1, second)
    expect(explorer.onNavigate).toHaveBeenNthCalledWith(2, first)
  })

  it('supports repeated source ranges with independent contextual metadata', async () => {
    const first: UiFindingSource = {
      ...definition,
      context: 'First context',
    }

    const second: UiFindingSource = {
      ...definition,
      context: 'Second context',
    }

    const third: UiFindingSource = {
      ...definition,
      context: 'Third context',
    }

    function sourceCategories(sources: readonly UiFindingSource[]): readonly UiFindingCategory[] {
      return [
        {
          id: 'classes',
          label: 'CSS classes',
          findings: [
            {
              id: 'card',
              label: '.card',
              sections: [
                {
                  id: 'definitions',
                  label: 'Definitions',
                  sources,
                },
              ],
            },
          ],
        },
      ]
    }

    const warning = vi.spyOn(console, 'warn').mockImplementation(() => undefined)

    try {
      const explorer = mountExplorer({
        categories: sourceCategories([first, second, reference]),
      })

      await explorer.disclose(explorer.finding('.card'), true)

      explorer.currentProps.value = {
        ...explorer.currentProps.value,
        categories: sourceCategories([reference, first, second, third]),
      }

      await nextTick()

      const buttons = explorer.sourceButtons()

      expect(buttons).toHaveLength(4)

      buttons.forEach((button) => button.click())

      expect(explorer.onNavigate).toHaveBeenCalledTimes(4)
      expect(explorer.onNavigate).toHaveBeenNthCalledWith(1, reference)
      expect(explorer.onNavigate).toHaveBeenNthCalledWith(2, first)
      expect(explorer.onNavigate).toHaveBeenNthCalledWith(3, second)
      expect(explorer.onNavigate).toHaveBeenNthCalledWith(4, third)

      expect(
        warning.mock.calls.some((args) =>
          args.some((arg) => String(arg).includes('Duplicate keys')),
        ),
      ).toBe(false)
    } finally {
      warning.mockRestore()
    }
  })

  it('restores focus to search when a focused source disappears during analysis updates', async () => {
    const explorer = mountExplorer()

    await explorer.disclose(explorer.finding('.card'), true)

    const previous = explorer.sourceButtons()[0]

    if (!previous) {
      throw new Error('Missing source navigation button')
    }

    previous.focus()

    expect(document.activeElement).toBe(previous)

    explorer.currentProps.value = {
      ...explorer.currentProps.value,
      categories: [],
    }

    await nextTick()
    await nextTick()

    expect(previous.isConnected).toBe(false)
    expect(explorer.status()).toBe('0 of 0 findings')
    expect(document.activeElement).toBe(explorer.searchInput())
    expect(explorer.onNavigate).not.toHaveBeenCalled()
  })

  it('preserves unrelated focus when analysis removes previously focused findings', async () => {
    const explorer = mountExplorer()

    await explorer.disclose(explorer.finding('.card'), true)

    const outside = document.createElement('button')

    document.body.append(outside)

    try {
      explorer.sourceButtons()[0]?.focus()
      outside.focus()

      explorer.currentProps.value = {
        ...explorer.currentProps.value,
        categories: [],
      }

      await nextTick()
      await nextTick()

      expect(explorer.status()).toBe('0 of 0 findings')
      expect(document.activeElement).toBe(outside)
      expect(explorer.onNavigate).not.toHaveBeenCalled()
    } finally {
      outside.remove()
    }
  })

  it('distinguishes empty analysis from filtered results after updates', async () => {
    const explorer = mountExplorer()

    await explorer.search('missing')

    expect(explorer.get('.ui-empty-state h3').textContent?.trim()).toBe('No matching findings')

    explorer.currentProps.value = {
      ...explorer.currentProps.value,
      categories: [],
    }

    await nextTick()

    expect(explorer.status()).toBe('0 of 0 findings')

    expect(explorer.get('.ui-empty-state h3').textContent?.trim()).toBe('No findings yet')

    expect(explorer.searchInput().value).toBe('missing')

    explorer.currentProps.value = {
      ...explorer.currentProps.value,
      categories,
    }

    await nextTick()

    expect(explorer.status()).toBe('0 of 4 findings')

    expect(explorer.get('.ui-empty-state h3').textContent?.trim()).toBe('No matching findings')

    await explorer.search('')

    expect(explorer.status()).toBe('4 of 4 findings')
    expect(explorer.container.querySelector('.ui-empty-state')).toBeNull()
  })
})
