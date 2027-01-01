import { afterEach, describe, expect, it, vi } from 'vitest'
import { createApp, h, type App } from 'vue'
import UiCascadeInspector from '../../src/organisms/cascade-inspector/UiCascadeInspector.vue'
import type {
  UiCascadeInspectorTarget,
  UiCascadeSource,
} from '../../src/organisms/cascade-inspector/types.js'

const origin: UiCascadeSource = {
  documentUri: 'playground:///styles/tokens.css',
  label: 'styles/tokens.css:2:3',
  start: 10,
  end: 30,
}

let app: App | undefined
let host: HTMLDivElement | undefined

function mount(resolved: boolean) {
  const navigate = vi.fn()

  const targets: readonly UiCascadeInspectorTarget[] = [
    {
      id: 'card',
      label: 'article.card',
      properties: [
        {
          name: 'padding',
          status: 'Established priority',
          ...(resolved
            ? {
                valueResolution: {
                  value: '1rem',
                  origins: [
                    {
                      id: 'spacing',
                      name: '--card-spacing',
                      label: 'Inherited definition',
                      value: '1rem',
                      source: origin,
                    },
                  ],
                },
              }
            : {}),
          declarations: [
            {
              id: 'padding',
              property: 'padding',
              selector: '.card',
              value: 'var(--card-spacing)',
              kind: 'leading',
              reason: 'Highest priority',
            },
          ],
        },
      ],
    },
  ]

  host = document.createElement('div')
  document.body.append(host)

  app = createApp({
    render: () =>
      h(UiCascadeInspector, {
        targets,
        modelValue: 'card',
        onNavigate: navigate,
      }),
  })

  app.mount(host)

  return { host, navigate }
}

afterEach(() => {
  app?.unmount()
  host?.remove()
  app = undefined
  host = undefined
})

describe('Cascade inspector substituted values', () => {
  it('preserves the authored declaration alongside the substituted value', () => {
    const { host } = mount(true)

    const result = host.querySelector('.ui-cascade-inspector__value')

    expect(result?.textContent).toContain('Substituted value')
    expect(result?.textContent).toContain('1rem')
    expect(result?.textContent).toContain('Inherited definition')

    expect(host.querySelector('.ui-cascade-declaration__code')?.textContent).toContain(
      'var(--card-spacing)',
    )
  })

  it('navigates to the original token source', () => {
    const { host, navigate } = mount(true)

    const button = host.querySelector<HTMLButtonElement>('.ui-cascade-inspector__value button')

    if (!button) {
      throw new Error('Expected value origin navigation button')
    }

    button.click()

    expect(navigate).toHaveBeenCalledWith(origin)
  })

  it('omits substituted value presentation without established evidence', () => {
    const { host } = mount(false)

    expect(host.querySelector('.ui-cascade-inspector__value')).toBeNull()
  })
})
