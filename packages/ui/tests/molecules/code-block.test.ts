import { describe, expect, it } from 'vitest'
import { createApp, h } from 'vue'
import UiCodeBlock from '../../src/molecules/code-block/UiCodeBlock.vue'

describe('UiCodeBlock', () => {
  it('preserves plain source code and whitespace', () => {
    const source = '.button {\n  color: red;\n}'
    const container = document.createElement('div')
    const app = createApp(UiCodeBlock, { source })

    app.mount(container)

    try {
      expect(container.querySelector('pre code')?.textContent).toBe(source)
      expect(container.querySelector('figcaption')).toBeNull()
    } finally {
      app.unmount()
    }
  })

  it('renders highlighted tokens, a filename and supplementary content', () => {
    const container = document.createElement('div')
    const app = createApp({
      render: () =>
        h(
          UiCodeBlock,
          {
            filename: 'styles.css',
            source: [
              { text: 'color', kind: 'property' },
              { text: ': ' },
              { text: 'red' },
              { text: ';' },
            ],
          },
          {
            footer: () => h('p', 'Analysis result'),
          },
        ),
    })

    app.mount(container)

    try {
      expect(container.querySelector('figcaption')?.textContent?.trim()).toBe('styles.css')
      expect(container.querySelector('pre code')?.textContent).toBe('color: red;')
      expect(container.querySelector('.ui-code-block__token--property')?.textContent).toBe('color')
      expect(container.querySelector('.ui-code-block__footer')?.textContent).toBe('Analysis result')
    } finally {
      app.unmount()
    }
  })

  it('supports embedded presentation without altering the source', () => {
    const container = document.createElement('div')
    const source = '.button { color: var(--brand); }'
    const app = createApp(UiCodeBlock, {
      source,
      filename: 'styles.css',
      embedded: true,
    })

    app.mount(container)

    try {
      expect(container.querySelector('.ui-code-block--embedded')).not.toBeNull()
      expect(container.querySelector('pre code')?.textContent).toBe(source)
    } finally {
      app.unmount()
    }
  })
})
