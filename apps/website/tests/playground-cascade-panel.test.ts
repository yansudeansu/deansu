import { describe, expect, it } from 'vitest'
import { createApp, h, nextTick, shallowRef } from 'vue'
import PlaygroundCascade from '../src/components/PlaygroundCascade.vue'
import { createPlaygroundAnalysis } from '../src/playground/analysis.js'
import { cascadeExample } from '../src/playground/examples.js'

async function mountCascade(sources = cascadeExample.sources) {
  const update = await createPlaygroundAnalysis().analyze(sources)

  if (update.kind !== 'completed') {
    throw new Error('Expected completed playground analysis')
  }

  const result = shallowRef(update.result)
  const container = document.createElement('div')

  const app = createApp({
    render: () => h(PlaygroundCascade, { result: result.value }),
  })

  app.mount(container)

  return { app, container, result }
}

async function choose(container: HTMLElement, name: string) {
  container.querySelector<HTMLButtonElement>('.cascade__toolbar button')?.click()

  await nextTick()

  const button = Array.from(
    container.querySelectorAll<HTMLButtonElement>('.cascade__element'),
  ).find((item) => item.textContent?.trim().startsWith(name + ' ('))

  if (!button) {
    throw new Error('Missing element: ' + name)
  }

  button.click()

  await nextTick()
}

describe('PlaygroundCascade', () => {
  it('displays competing background colors and conditional hover rules', async () => {
    const { app, container } = await mountCascade()

    try {
      const leading = container.querySelector('.cascade__row--leading')
      const lower = container.querySelector('.cascade__row--lower')

      expect(leading?.textContent).toContain('.button.primary')
      expect(leading?.textContent).toContain('var(--color-primary)')

      expect(lower?.textContent).toContain('var(--color-secondary)')
      expect(lower?.textContent).toContain('Lower specificity')

      expect(container.textContent).toContain('.button.primary:hover')
      expect(container.textContent).toContain('Conditional')
      expect(container.textContent).toContain('styles.css:')
    } finally {
      app.unmount()
    }
  })

  it('updates findings when selecting another button', async () => {
    const { app, container } = await mountCascade()

    try {
      await choose(container, 'button.button')

      expect(container.textContent).toContain('var(--color-secondary)')
      expect(container.querySelector('.cascade__row--lower')).toBeNull()
      expect(container.textContent).not.toContain('Conditional')
    } finally {
      app.unmount()
    }
  })

  it('displays the inherited color of the project description', async () => {
    const { app, container } = await mountCascade()

    try {
      await choose(container, 'p')

      expect(container.textContent).toContain('p → article → body')
      expect(container.textContent).toContain('Inherited from body')
      expect(container.textContent).toContain('#141c25')
    } finally {
      app.unmount()
    }
  })

  it('distinguishes lower-priority declarations from unused ancestor colors', async () => {
    const { app, container } = await mountCascade({
      html: '<p class="status-message">Changes saved.</p>',
      css: `
        body { color: #141c25; }
        p { color: purple; }
        .status-message { color: hotpink; }
      `,
    })

    try {
      expect(container.querySelector('.cascade__row--leading')?.textContent).toContain('hotpink')

      expect(container.querySelector('.cascade__row--lower')?.textContent).toContain('purple')

      expect(container.querySelectorAll('.cascade__row--lower')).toHaveLength(1)

      expect(container.textContent).toContain('Ancestor only')
      expect(container.textContent).toContain('#141c25')
    } finally {
      app.unmount()
    }
  })

  it('exposes relevant properties as independently expandable sections', async () => {
    const { app, container } = await mountCascade({
      html: '<article><p>Changes saved.</p></article>',
      css: 'p { color: purple; font-weight: 600; }',
    })

    try {
      expect(container.querySelector('select')).toBeNull()

      const sections = Array.from(container.querySelectorAll('details'))

      expect(
        sections.map((item) => item.querySelector('summary code')?.textContent?.trim()),
      ).toEqual(['color', 'font-weight'])

      expect(sections.map((item) => item.open)).toEqual([true, false])

      sections[1]?.querySelector('summary')?.click()

      await nextTick()

      expect(sections.map((item) => item.open)).toEqual([true, true])
      expect(sections[1]?.textContent).toContain('600')

      await choose(container, 'article')

      expect(container.textContent).not.toContain('600')
    } finally {
      app.unmount()
    }
  })

  it('discovers properties and prioritizes competing declarations', async () => {
    const { app, container } = await mountCascade({
      html: '<div class="notice success">Saved</div>',
      css: [
        '.notice { display: flex; border-radius: 4px; }',
        '.notice.success { WIDTH: 12rem; width: 15rem; border-radius: 12px; }',
        '.notice:hover { opacity: 0.8; }',
        '.unused { height: 20px; }',
      ].join(' '),
    })

    try {
      const sections = Array.from(container.querySelectorAll('details'))

      const names = sections.map((section) =>
        section.querySelector('summary code')?.textContent?.trim(),
      )

      expect(names).toEqual(['border-radius', 'width', 'display', 'opacity'])

      expect(sections[0]?.open).toBe(true)

      expect(sections[0]?.querySelector('.cascade__row--leading')?.textContent).toContain('12px')

      expect(sections[0]?.querySelector('.cascade__row--lower')?.textContent).toContain('4px')

      expect(sections[3]?.textContent).toContain('Conditional')
    } finally {
      app.unmount()
    }
  })

  it('preserves custom property case and shows authored shorthand overlap', async () => {
    const { app, container } = await mountCascade({
      html: '<div>Saved</div>',
      css: 'div { --Accent: red; --accent: blue; padding: 8px; padding-left: 4px; }',
    })

    try {
      const sections = Array.from(container.querySelectorAll('details'))

      const names = sections.map((section) =>
        section.querySelector('summary code')?.textContent?.trim(),
      )

      expect(names).toEqual(['--Accent', '--accent', 'padding', 'padding-left'])

      expect(sections[3]?.textContent).toContain('Not evaluated')
      expect(sections[3]?.textContent).toContain('8px')
    } finally {
      app.unmount()
    }
  })

  it.each([
    ['.first { opacity: 1 } .second { width: 10px; width: 20px }', 'div.second'],
    ['.first:hover { opacity: 1 } .second { width: 10px; width: 20px }', 'div.second'],
    ['.first { color: red } .second:hover { opacity: 1 }', 'div.second'],
    ['body { color: blue } .first { color: red }', 'div.second'],
    ['.second { display: flex }', 'div.second'],
    ['.first, .second { display: flex }', 'button.first'],
    ['', 'button.first'],
  ])('chooses by evidence for CSS "%s"', async (css, expected) => {
    const { app, container } = await mountCascade({
      html: '<button class="first">Save</button><div class="second">Saved</div>',
      css,
    })

    try {
      expect(container.querySelector('.cascade__toolbar code')?.textContent?.trim()).toBe(expected)
    } finally {
      app.unmount()
    }
  })

  it('prefers more competing properties and respects a manual selection', async () => {
    const html = '<button>Save</button><div class="notice success">Saved</div>'

    const { app, container, result } = await mountCascade({
      html,
      css: [
        'button { color: red; color: blue }',
        '.notice { border-radius: 4px; opacity: 0.8 }',
        '.success { border-radius: 12px; opacity: 1 }',
      ].join(' '),
    })

    try {
      const current = () => container.querySelector('.cascade__toolbar code')?.textContent?.trim()

      expect(current()).toBe('div.notice.success')

      await choose(container, 'button')

      expect(current()).toBe('button')

      const update = await createPlaygroundAnalysis().analyze({
        html,
        css: '.notice { width: 10px } .success { width: 20px }',
      })

      if (update.kind !== 'completed') {
        throw new Error('Expected completed analysis')
      }

      result.value = update.result

      await nextTick()

      expect(current()).toBe('button')
    } finally {
      app.unmount()
    }
  })

  it('explains when no HTML elements are available', async () => {
    const { app, container } = await mountCascade({
      html: '',
      css: '',
    })

    try {
      expect(container.textContent).toContain('Add an HTML element')
      expect(container.querySelector('select')).toBeNull()
    } finally {
      app.unmount()
    }
  })
})
