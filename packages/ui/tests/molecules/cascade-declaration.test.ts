import { afterEach, describe, expect, it, vi } from 'vitest'
import { createApp, h, nextTick, ref, type App as VueApplication } from 'vue'
import UiCascadeDeclaration from '../../src/molecules/cascade-declaration/UiCascadeDeclaration.vue'
import type { UiCascadeDeclarationProps } from '../../src/molecules/cascade-declaration/types.js'
import UiSourceLocation from '../../src/molecules/source-location/UiSourceLocation.vue'

const mountedApplications: {
  readonly app: VueApplication
  readonly container: HTMLDivElement
}[] = []

function mountDeclaration(
  props: UiCascadeDeclarationProps,
  slots: {
    source?: () => ReturnType<typeof h>
    context?: () => ReturnType<typeof h>
  } = {},
) {
  const container = document.createElement('div')
  const currentProps = ref(props)

  const app = createApp({
    render: () => h(UiCascadeDeclaration, currentProps.value, slots),
  })

  document.body.append(container)
  app.mount(container)
  mountedApplications.push({ app, container })

  return { container, currentProps }
}

afterEach(() => {
  mountedApplications.splice(0).forEach(({ app, container }) => {
    app.unmount()
    container.remove()
  })
})

const declaration = {
  selector: '.card',
  property: 'padding',
  value: 'var(--card-spacing)',
  reason: 'Highest priority',
  kind: 'leading',
} satisfies UiCascadeDeclarationProps

describe('UiCascadeDeclaration', () => {
  it('renders the supplied selector, reason and declaration syntax', () => {
    const { container } = mountDeclaration(declaration)

    expect(container.querySelector('.ui-cascade-declaration__selector')?.textContent?.trim()).toBe(
      '.card',
    )

    expect(container.querySelector('.ui-cascade-declaration__reason')?.textContent?.trim()).toBe(
      'Highest priority',
    )

    expect(container.querySelector('.ui-cascade-declaration__property')?.textContent).toBe(
      'padding',
    )

    expect(container.querySelector('.ui-cascade-declaration__code')?.textContent?.trim()).toBe(
      'padding: var(--card-spacing);',
    )
  })

  it.each([
    ['leading', 'Highest priority'],
    ['lower', 'Lower specificity'],
    ['neutral', 'Not evaluated'],
  ] as const)('preserves the supplied %s classification and reason', (kind, reason) => {
    const { container } = mountDeclaration({
      ...declaration,
      kind,
      reason,
    })

    const row = container.querySelector('.ui-cascade-declaration')

    expect(row?.classList.contains(`ui-cascade-declaration--${kind}`)).toBe(true)

    expect(row?.querySelector('.ui-cascade-declaration__reason')?.textContent?.trim()).toBe(reason)
  })

  it('omits optional importance, specificity and source information by default', () => {
    const { container } = mountDeclaration(declaration)

    expect(container.querySelector('.ui-cascade-declaration__important')).toBeNull()

    expect(container.querySelector('.ui-cascade-declaration__metadata')?.textContent?.trim()).toBe(
      '',
    )

    expect(container.querySelector('.ui-cascade-declaration__source')).toBeNull()
  })

  it('renders an important declaration with valid declaration syntax', () => {
    const { container } = mountDeclaration({
      ...declaration,
      important: true,
    })

    expect(container.querySelector('.ui-cascade-declaration__important')?.textContent?.trim()).toBe(
      '!important',
    )

    expect(container.querySelector('.ui-cascade-declaration__code')?.textContent?.trim()).toBe(
      'padding: var(--card-spacing) !important;',
    )
  })

  it.each(['0,1,0', '0,0,0'])('renders the supplied specificity %s', (specificity) => {
    const { container } = mountDeclaration({
      ...declaration,
      specificity,
    })

    expect(container.querySelector('.ui-cascade-declaration__metadata')?.textContent?.trim()).toBe(
      `Specificity ${specificity}`,
    )
  })

  it('renders contextual metadata alongside specificity', () => {
    const { container } = mountDeclaration(
      {
        ...declaration,
        specificity: '0,1,0',
      },
      {
        context: () => h('span', 'Component-scoped CSS'),
      },
    )

    const metadata = container.querySelector('.ui-cascade-declaration__metadata')

    expect(metadata?.textContent).toContain('Specificity 0,1,0')
    expect(metadata?.textContent).toContain('Component-scoped CSS')
  })

  it('preserves source navigation supplied through the source slot', () => {
    const onNavigate = vi.fn()

    const { container } = mountDeclaration(declaration, {
      source: () =>
        h(UiSourceLocation, {
          label: 'Card.vue:13:3',
          onNavigate,
        }),
    })

    const button = container.querySelector<HTMLButtonElement>(
      '.ui-cascade-declaration__source button',
    )

    expect(button?.textContent?.trim()).toBe('Card.vue:13:3')

    button?.click()

    expect(onNavigate).toHaveBeenCalledExactlyOnceWith()
  })

  it('supports read-only source information', () => {
    const { container } = mountDeclaration(declaration, {
      source: () =>
        h(UiSourceLocation, {
          label: 'global.css:4:1',
          readOnly: true,
        }),
    })

    const source = container.querySelector('.ui-cascade-declaration__source')

    expect(source?.textContent?.trim()).toBe('global.css:4:1')
    expect(source?.querySelector('button')).toBeNull()
    expect(source?.querySelector('.ui-source-location--read-only')).not.toBeNull()
  })

  it('responds to updated declaration data without retaining stale classification', async () => {
    const { container, currentProps } = mountDeclaration({
      ...declaration,
      important: true,
      specificity: '0,1,0',
    })

    currentProps.value = {
      selector: 'article',
      property: 'padding',
      value: '0',
      reason: 'Not evaluated',
      kind: 'neutral',
    }

    await nextTick()

    const row = container.querySelector('.ui-cascade-declaration')

    expect(row?.classList.contains('ui-cascade-declaration--neutral')).toBe(true)
    expect(row?.classList.contains('ui-cascade-declaration--leading')).toBe(false)

    expect(row?.querySelector('.ui-cascade-declaration__selector')?.textContent?.trim()).toBe(
      'article',
    )

    expect(row?.querySelector('.ui-cascade-declaration__reason')?.textContent?.trim()).toBe(
      'Not evaluated',
    )

    expect(row?.querySelector('.ui-cascade-declaration__code')?.textContent?.trim()).toBe(
      'padding: 0;',
    )

    expect(row?.querySelector('.ui-cascade-declaration__important')).toBeNull()

    expect(row?.querySelector('.ui-cascade-declaration__metadata')?.textContent?.trim()).toBe('')
  })
})
