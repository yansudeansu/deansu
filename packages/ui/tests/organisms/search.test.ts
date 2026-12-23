import { afterEach, describe, expect, it, vi } from 'vitest'
import { createApp, h, nextTick, ref, type App as VueApplication } from 'vue'
import { UiSearch, type UiSearchResult } from '../../src/index.js'

const initialResults: readonly UiSearchResult[] = [
  {
    id: 'installation',
    title: 'Installation',
    description: 'Install the application.',
    group: 'Getting started',
  },
  {
    id: 'commands',
    title: 'Command reference',
  },
]

const mountedApplications: {
  readonly app: VueApplication
  readonly container: HTMLDivElement
}[] = []

function mountSearch(shortcut = false) {
  const container = document.createElement('div')
  const query = ref('')
  const results = ref(initialResults)
  const selections: UiSearchResult[] = []

  const app = createApp({
    render: () =>
      h(UiSearch, {
        modelValue: query.value,
        results: results.value,
        label: 'Search documentation',
        placeholder: 'Search docs',
        shortcut,
        'onUpdate:modelValue': (value: string) => {
          query.value = value
        },
        onSelect: (result: UiSearchResult) => {
          selections.push(result)
        },
      }),
  })

  document.body.append(container)
  app.mount(container)

  mountedApplications.push({ app, container })

  const triggerElement = container.querySelector<HTMLButtonElement>(
    'button[aria-haspopup="dialog"]',
  )
  const dialogElement = container.querySelector('dialog')
  const inputElement = container.querySelector<HTMLInputElement>('[role="combobox"]')

  if (!triggerElement || !dialogElement || !inputElement) {
    throw new Error('Search component was not rendered.')
  }

  const trigger = triggerElement
  const dialog = dialogElement
  const input = inputElement

  async function open(): Promise<void> {
    trigger.click()
    await nextTick()
  }

  async function type(value: string): Promise<void> {
    if (!dialog.open) {
      await open()
    }

    input.value = value
    input.dispatchEvent(new Event('input', { bubbles: true }))

    await nextTick()
  }

  async function press(key: string, options: KeyboardEventInit = {}): Promise<KeyboardEvent> {
    const event = new KeyboardEvent('keydown', {
      key,
      bubbles: true,
      cancelable: true,
      ...options,
    })

    input.dispatchEvent(event)

    await nextTick()

    return event
  }

  async function cancel(): Promise<void> {
    dialog.dispatchEvent(new Event('cancel', { cancelable: true }))

    await nextTick()
  }

  function getOptions(): HTMLButtonElement[] {
    return Array.from(container.querySelectorAll<HTMLButtonElement>('[role="option"]'))
  }

  return {
    container,
    trigger,
    dialog,
    input,
    query,
    results,
    selections,
    open,
    type,
    press,
    cancel,
    getOptions,
  }
}

afterEach(() => {
  mountedApplications.splice(0).forEach(({ app, container }) => {
    app.unmount()
    container.remove()
  })
})

describe('UiSearch', () => {
  it('renders a labelled search trigger with a closed dialog', () => {
    const { trigger, dialog, input, getOptions } = mountSearch()

    expect(trigger.textContent?.trim()).toBe('Search documentation')
    expect(trigger.hasAttribute('aria-label')).toBe(false)
    expect(trigger.getAttribute('aria-expanded')).toBe('false')
    expect(trigger.getAttribute('aria-controls')).toBe(dialog.id)
    expect(dialog.open).toBe(false)
    expect(dialog.getAttribute('aria-label')).toBe('Search documentation')
    expect(input.placeholder).toBe('Search docs')
    expect(getOptions()).toHaveLength(0)
  })

  it('opens the dialog and focuses the search input', async () => {
    const { trigger, dialog, input, open } = mountSearch()

    await open()

    expect(dialog.open).toBe(true)
    expect(trigger.getAttribute('aria-expanded')).toBe('true')
    expect(document.activeElement).toBe(input)
  })

  it('displays keyboard navigation hints', async () => {
    const { dialog, open } = mountSearch()

    await open()

    expect(dialog.textContent).toContain('Navigate')
    expect(dialog.textContent).toContain('↵')
    expect(dialog.textContent).toContain('Open')
    expect(dialog.textContent).toContain('Esc')
    expect(dialog.textContent).toContain('Close')
  })

  it('displays initial search instructions for an empty or whitespace-only query', async () => {
    const { dialog, input, type, getOptions } = mountSearch()

    await type('   ')

    expect(dialog.textContent).toContain('Type to search.')
    expect(getOptions()).toHaveLength(0)
    expect(input.getAttribute('aria-expanded')).toBe('false')
    expect(input.hasAttribute('aria-activedescendant')).toBe(false)
  })

  it('shows results when a query is entered', async () => {
    const { input, type, query, getOptions, container } = mountSearch()

    await type('install')

    const options = getOptions()
    const listbox = container.querySelector('[role="listbox"]')

    expect(query.value).toBe('install')
    expect(input.getAttribute('aria-expanded')).toBe('true')
    expect(input.getAttribute('aria-controls')).toBe(listbox?.id)
    expect(input.getAttribute('aria-activedescendant')).toBe(options[0]?.id)
    expect(options).toHaveLength(2)
    expect(options[0]?.textContent).toContain('Installation')
    expect(options[0]?.textContent).toContain('Install the application.')
    expect(options[0]?.textContent).toContain('Getting started')
    expect(container.querySelector('[role="status"]')?.textContent?.trim()).toBe('2 results')
  })

  it('displays the singular result count when only one result matches', async () => {
    const { container, results, type, getOptions } = mountSearch()

    results.value = initialResults.slice(0, 1)

    await type('installation')

    expect(getOptions()).toHaveLength(1)
    expect(container.querySelector('[role="status"]')?.textContent?.trim()).toBe('1 result')
  })

  it('navigates between results using the arrow keys', async () => {
    const { input, type, press, getOptions } = mountSearch()

    await type('test')

    expect(getOptions()[0]?.getAttribute('aria-selected')).toBe('true')

    await press('ArrowDown')

    expect(getOptions()[1]?.getAttribute('aria-selected')).toBe('true')
    expect(input.getAttribute('aria-activedescendant')).toBe(getOptions()[1]?.id)
    expect(document.activeElement).toBe(input)

    await press('ArrowDown')

    expect(getOptions()[0]?.getAttribute('aria-selected')).toBe('true')

    await press('ArrowUp')

    expect(getOptions()[1]?.getAttribute('aria-selected')).toBe('true')
  })

  it('scrolls the active result into view during keyboard navigation', async () => {
    const { type, press, getOptions } = mountSearch()

    await type('test')

    const option = getOptions()[1]

    if (!option) {
      throw new Error('Second search result was not rendered.')
    }

    const scrollIntoView = vi.fn<(options?: ScrollIntoViewOptions) => void>()

    Object.defineProperty(option, 'scrollIntoView', {
      configurable: true,
      value: scrollIntoView,
    })

    await press('ArrowDown')
    await nextTick()

    expect(scrollIntoView).toHaveBeenCalledWith({ block: 'nearest' })
    expect(option.getAttribute('aria-selected')).toBe('true')
  })

  it('resets the active result when the query changes', async () => {
    const { input, type, press, getOptions } = mountSearch()

    await type('test')
    await press('ArrowDown')

    expect(getOptions()[1]?.getAttribute('aria-selected')).toBe('true')

    await type('updated query')

    expect(getOptions()[0]?.getAttribute('aria-selected')).toBe('true')
    expect(input.getAttribute('aria-activedescendant')).toBe(getOptions()[0]?.id)
  })

  it('resets the active result when the supplied results change', async () => {
    const { input, results, type, press, getOptions } = mountSearch()

    await type('test')
    await press('ArrowDown')

    expect(getOptions()[1]?.getAttribute('aria-selected')).toBe('true')

    results.value = initialResults.slice(0, 1)

    await nextTick()

    expect(getOptions()).toHaveLength(1)
    expect(getOptions()[0]?.getAttribute('aria-selected')).toBe('true')
    expect(input.getAttribute('aria-activedescendant')).toBe(getOptions()[0]?.id)
  })

  it('ignores result navigation keys while no results are available', async () => {
    const { dialog, input, selections, open, press } = mountSearch()

    await open()

    const arrow = await press('ArrowDown')
    const enter = await press('Enter')

    expect(arrow.defaultPrevented).toBe(false)
    expect(enter.defaultPrevented).toBe(false)
    expect(selections).toEqual([])
    expect(dialog.open).toBe(true)
    expect(document.activeElement).toBe(input)
  })

  it('does not navigate or select results during text composition', async () => {
    const { dialog, selections, type, press, getOptions } = mountSearch()

    await type('test')

    const arrow = await press('ArrowDown', { isComposing: true })
    const enter = await press('Enter', { isComposing: true })

    expect(arrow.defaultPrevented).toBe(false)
    expect(enter.defaultPrevented).toBe(false)
    expect(getOptions()[0]?.getAttribute('aria-selected')).toBe('true')
    expect(selections).toEqual([])
    expect(dialog.open).toBe(true)
  })

  it('preserves ordinary input keyboard interaction when results are available', async () => {
    const { dialog, selections, type, press, getOptions } = mountSearch()

    await type('test')

    const event = await press('ArrowLeft')

    expect(event.defaultPrevented).toBe(false)
    expect(getOptions()[0]?.getAttribute('aria-selected')).toBe('true')
    expect(selections).toEqual([])
    expect(dialog.open).toBe(true)
  })

  it('updates the active result through pointer movement without moving input focus', async () => {
    const { input, selections, type, press, getOptions } = mountSearch()

    await type('test')

    const option = getOptions()[1]

    if (!option) {
      throw new Error('Second search result was not rendered.')
    }

    option.dispatchEvent(
      new PointerEvent('pointermove', {
        bubbles: true,
        pointerType: 'mouse',
      }),
    )

    await nextTick()

    expect(option.getAttribute('aria-selected')).toBe('true')
    expect(input.getAttribute('aria-activedescendant')).toBe(option.id)
    expect(document.activeElement).toBe(input)

    const event = new MouseEvent('mousedown', {
      bubbles: true,
      cancelable: true,
    })

    option.dispatchEvent(event)

    expect(event.defaultPrevented).toBe(true)
    expect(document.activeElement).toBe(input)

    await press('Enter')

    expect(selections).toEqual([initialResults[1]])
  })

  it('selects the active result and closes the dialog when Enter is pressed', async () => {
    const { trigger, dialog, query, selections, type, press } = mountSearch()

    await type('test')
    await press('ArrowDown')
    await press('Enter')

    expect(selections).toEqual([initialResults[1]])
    expect(query.value).toBe('')
    expect(dialog.open).toBe(false)
    expect(trigger.getAttribute('aria-expanded')).toBe('false')
    expect(document.activeElement).toBe(trigger)
  })

  it('selects a result when clicked', async () => {
    const { dialog, query, selections, type, getOptions } = mountSearch()

    await type('test')

    getOptions()[0]?.click()

    await nextTick()

    expect(selections).toEqual([initialResults[0]])
    expect(query.value).toBe('')
    expect(dialog.open).toBe(false)
  })

  it('dismisses the dialog without clearing the query and restores focus', async () => {
    const { trigger, dialog, input, query, type, cancel, open } = mountSearch()

    await type('test')
    await cancel()

    expect(query.value).toBe('test')
    expect(dialog.open).toBe(false)
    expect(trigger.getAttribute('aria-expanded')).toBe('false')
    expect(document.activeElement).toBe(trigger)

    await open()

    expect(dialog.open).toBe(true)
    expect(input.value).toBe('test')
    expect(document.activeElement).toBe(input)
  })

  it('dismisses the dialog even when the query is empty', async () => {
    const { trigger, dialog, open, cancel } = mountSearch()

    await open()
    await cancel()

    expect(dialog.open).toBe(false)
    expect(document.activeElement).toBe(trigger)
  })

  it('clears the query without closing the dialog', async () => {
    const { container, dialog, input, query, type } = mountSearch()

    await type('test')

    const clearButton = container.querySelector<HTMLButtonElement>(
      'button[aria-label="Clear search"]',
    )

    expect(clearButton).not.toBeNull()

    clearButton?.focus()
    clearButton?.click()

    await nextTick()

    expect(query.value).toBe('')
    expect(dialog.open).toBe(true)
    expect(document.activeElement).toBe(input)
    expect(input.getAttribute('aria-expanded')).toBe('false')
  })

  it('displays an empty-state message when no results match', async () => {
    const { container, results, type, getOptions } = mountSearch()

    results.value = []

    await type('unknown')

    expect(getOptions()).toHaveLength(0)
    expect(container.querySelector('[role="status"]')?.textContent?.trim()).toBe(
      'No results found.',
    )
  })

  it('closes the dialog using the close button', async () => {
    const { container, dialog, trigger, open } = mountSearch()

    await open()

    const closeButton = container.querySelector<HTMLButtonElement>(
      'button[aria-label="Close search"]',
    )

    expect(closeButton).not.toBeNull()

    closeButton?.click()

    await nextTick()

    expect(dialog.open).toBe(false)
    expect(document.activeElement).toBe(trigger)
  })

  it('closes the dialog when clicking its backdrop', async () => {
    const { dialog, trigger, open } = mountSearch()

    await open()

    dialog.dispatchEvent(new MouseEvent('click', { bubbles: true }))

    await nextTick()

    expect(dialog.open).toBe(false)
    expect(document.activeElement).toBe(trigger)
  })

  it('does not close the dialog when clicking inside it', async () => {
    const { dialog, input, open } = mountSearch()

    await open()

    input.click()

    await nextTick()

    expect(dialog.open).toBe(true)
  })

  it('synchronizes component state when the native dialog closes', async () => {
    const { dialog, trigger, open } = mountSearch()

    await open()

    dialog.close()

    await vi.waitFor(() => {
      expect(trigger.getAttribute('aria-expanded')).toBe('false')
      expect(document.activeElement).toBe(trigger)
    })
  })

  it.each([
    { platform: 'MacIntel', label: '⌘ K' },
    { platform: 'iPhone', label: '⌘ K' },
    { platform: 'iPad', label: '⌘ K' },
    { platform: 'Linux x86_64', label: 'Ctrl K' },
    { platform: 'Win32', label: 'Ctrl K' },
  ])('displays the appropriate shortcut label on $platform', async ({ platform, label }) => {
    const platformMock = vi.spyOn(navigator, 'platform', 'get').mockReturnValue(platform)

    try {
      const { trigger } = mountSearch(true)

      await nextTick()

      expect(trigger.querySelector('kbd')?.textContent?.trim()).toBe(label)
      expect(trigger.querySelector('kbd')?.getAttribute('aria-hidden')).toBe('true')
    } finally {
      platformMock.mockRestore()
    }
  })

  it.each([{ ctrlKey: true }, { metaKey: true }])(
    'opens the dialog with its keyboard shortcut',
    async (modifier) => {
      const { trigger, dialog, input } = mountSearch(true)

      window.dispatchEvent(
        new KeyboardEvent('keydown', {
          key: 'k',
          cancelable: true,
          ...modifier,
        }),
      )

      await nextTick()

      expect(dialog.open).toBe(true)
      expect(document.activeElement).toBe(input)
      expect(trigger.getAttribute('aria-keyshortcuts')).toBe('Control+K Meta+K')
    },
  )

  it.each([
    { key: 'k' },
    { key: 'j', ctrlKey: true },
    { key: 'k', ctrlKey: true, altKey: true },
    { key: 'k', ctrlKey: true, shiftKey: true },
  ])('ignores unrelated keyboard shortcuts: %j', (options) => {
    const { dialog } = mountSearch(true)

    const event = new KeyboardEvent('keydown', {
      cancelable: true,
      ...options,
    })

    window.dispatchEvent(event)

    expect(event.defaultPrevented).toBe(false)
    expect(dialog.open).toBe(false)
  })

  it('does not handle shortcuts already consumed by another interaction', () => {
    const { dialog } = mountSearch(true)

    const event = new KeyboardEvent('keydown', {
      key: 'k',
      ctrlKey: true,
      cancelable: true,
    })

    event.preventDefault()

    window.dispatchEvent(event)

    expect(dialog.open).toBe(false)
  })

  it('restores previous focus when opened through a keyboard shortcut', async () => {
    const { container, dialog, input, cancel } = mountSearch(true)

    const outsideButton = document.createElement('button')

    container.append(outsideButton)
    outsideButton.focus()

    window.dispatchEvent(
      new KeyboardEvent('keydown', {
        key: 'k',
        ctrlKey: true,
        cancelable: true,
      }),
    )

    await nextTick()

    expect(dialog.open).toBe(true)
    expect(document.activeElement).toBe(input)

    await cancel()

    expect(dialog.open).toBe(false)
    expect(document.activeElement).toBe(outsideButton)
  })

  it('restores focus to the trigger when opened without a previous focus target', async () => {
    const { trigger, dialog, input, cancel } = mountSearch(true)

    expect(document.activeElement).toBe(document.body)

    const event = new KeyboardEvent('keydown', {
      key: 'K',
      ctrlKey: true,
      cancelable: true,
    })

    window.dispatchEvent(event)

    await nextTick()

    expect(event.defaultPrevented).toBe(true)
    expect(dialog.open).toBe(true)
    expect(document.activeElement).toBe(input)

    await cancel()

    expect(document.activeElement).toBe(trigger)
  })

  it('restores focus to the trigger when the previous focus target has been removed', async () => {
    const { container, trigger, dialog, cancel } = mountSearch(true)

    const outsideButton = document.createElement('button')

    container.append(outsideButton)
    outsideButton.focus()

    window.dispatchEvent(
      new KeyboardEvent('keydown', {
        key: 'k',
        ctrlKey: true,
        cancelable: true,
      }),
    )

    await nextTick()

    outsideButton.remove()

    await cancel()

    expect(dialog.open).toBe(false)
    expect(document.activeElement).toBe(trigger)
  })

  it('refocuses the input without replacing the original focus target when already open', async () => {
    const { container, trigger, dialog, input, open, cancel } = mountSearch(true)

    await open()

    const closeButton = container.querySelector<HTMLButtonElement>(
      'button[aria-label="Close search"]',
    )

    if (!closeButton) {
      throw new Error('Close search button was not rendered.')
    }

    closeButton.focus()

    expect(document.activeElement).toBe(closeButton)

    window.dispatchEvent(
      new KeyboardEvent('keydown', {
        key: 'k',
        ctrlKey: true,
        cancelable: true,
      }),
    )

    await nextTick()

    expect(dialog.open).toBe(true)
    expect(document.activeElement).toBe(input)

    await cancel()

    expect(dialog.open).toBe(false)
    expect(document.activeElement).toBe(trigger)
  })

  it('does not capture keyboard shortcuts when disabled', () => {
    const { trigger, dialog, input } = mountSearch()

    window.dispatchEvent(
      new KeyboardEvent('keydown', {
        key: 'k',
        ctrlKey: true,
        cancelable: true,
      }),
    )

    expect(dialog.open).toBe(false)
    expect(document.activeElement).not.toBe(input)
    expect(trigger.hasAttribute('aria-keyshortcuts')).toBe(false)
  })

  it('ignores a stale close event after reopening the dialog', async () => {
    const { trigger, dialog, input, open, cancel } = mountSearch()

    await open()
    await cancel()
    await open()

    expect(dialog.open).toBe(true)
    expect(document.activeElement).toBe(input)

    dialog.dispatchEvent(new Event('close'))

    await nextTick()

    expect(dialog.open).toBe(true)
    expect(trigger.getAttribute('aria-expanded')).toBe('true')
    expect(document.activeElement).toBe(input)

    await cancel()

    expect(dialog.open).toBe(false)
    expect(document.activeElement).toBe(trigger)
  })
})
