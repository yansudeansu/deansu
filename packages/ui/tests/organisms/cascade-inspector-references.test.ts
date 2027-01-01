import { createApp, h, nextTick, ref } from 'vue'
import { describe, expect, it } from 'vitest'
import UiCascadeInspector from '../../src/organisms/cascade-inspector/UiCascadeInspector.vue'
import type { UiCascadeInspectorTarget } from '../../src/organisms/cascade-inspector/types.js'

describe('Cascade inspector educational references', () => {
  it('presents unique references once for the selected element', async () => {
    const cascade = {
      id: 'cascade',
      label: 'MDN — CSS cascade',
      topic: 'CSS cascade',
      providerLabel: 'MDN',
      url: 'https://developer.mozilla.org/en-US/docs/Web/CSS/Cascade',
    }

    const cascadeSpecification = {
      id: 'cascade-specification',
      label: 'W3C — CSS cascade',
      topic: 'CSS cascade',
      providerLabel: 'W3C',
      url: 'https://www.w3.org/TR/css-cascade-5/',
    }

    const specificity = {
      id: 'specificity',
      label: 'CSS specificity',
      url: 'https://developer.mozilla.org/en-US/docs/Web/CSS/Specificity',
    }

    const media = {
      id: 'media',
      label: 'Media queries',
      url: 'https://developer.mozilla.org/en-US/docs/Web/CSS/Media_Queries',
    }

    const targets: readonly UiCascadeInspectorTarget[] = [
      {
        id: 'card',
        label: 'article.card',
        properties: [
          {
            name: 'color',
            details: ['Higher specificity determines priority.'],
            references: [cascade, cascadeSpecification, specificity],
            declarations: [],
          },
          {
            name: 'padding',
            details: ['Higher specificity determines priority.'],
            references: [cascade, cascadeSpecification, specificity],
            declarations: [],
          },
          {
            name: 'background-color',
            references: [cascade, media, { ...media, id: 'media-alternate' }],
            declarations: [],
          },
        ],
      },
      {
        id: 'other',
        label: 'p',
        properties: [
          {
            name: 'color',
            references: [specificity],
            declarations: [],
          },
        ],
      },
      {
        id: 'empty',
        label: 'div',
        properties: [
          {
            name: 'width',
            declarations: [],
          },
        ],
      },
    ]

    const selected = ref<string | null>('card')
    const container = document.createElement('div')
    document.body.append(container)

    const app = createApp({
      setup: () => () =>
        h(UiCascadeInspector, {
          targets,
          modelValue: selected.value,
        }),
    })

    try {
      app.mount(container)
      await nextTick()

      function references() {
        return Array.from(
          container.querySelectorAll<HTMLAnchorElement>('.ui-cascade-inspector__reference'),
        )
      }

      expect(container.querySelectorAll('details.ui-cascade-inspector__references')).toHaveLength(1)
      expect(container.querySelectorAll('.ui-cascade-inspector__property a')).toHaveLength(0)
      expect(references().map(({ href }) => href)).toEqual([
        cascade.url,
        cascadeSpecification.url,
        specificity.url,
        media.url,
      ])

      expect(
        references().every((link) => link.target === '_blank' && link.rel.includes('noopener')),
      ).toBe(true)

      const groups = container.querySelectorAll('.ui-cascade-inspector__reference-group')

      expect(groups).toHaveLength(3)
      expect(groups[0]?.textContent).toContain('CSS cascade')
      expect(groups[0]?.querySelectorAll('a')).toHaveLength(2)
      expect(references()[0]?.textContent?.trim()).toBe('MDN')
      expect(references()[1]?.textContent?.trim()).toBe('W3C')
      expect(references()[0]?.getAttribute('aria-label')).toBe('MDN — CSS cascade')
      expect(references().every((link) => link.classList.contains('ui-link'))).toBe(true)

      expect(container.textContent).toContain('Higher specificity determines priority.')

      selected.value = 'other'
      await nextTick()

      expect(references().map(({ href }) => href)).toEqual([specificity.url])

      selected.value = 'empty'
      await nextTick()

      expect(references()).toEqual([])
      expect(container.querySelector('details.ui-cascade-inspector__references')).toBeNull()
    } finally {
      app.unmount()
      container.remove()
    }
  })
})
