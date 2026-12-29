import { describe, expect, it, vi } from 'vitest'
import { createApp } from 'vue'
import { createMemoryHistory, createRouter } from 'vue-router'
import MarkdownContent from '../src/components/MarkdownContent.vue'
import { markdown } from '../src/content/markdown.js'

function mountMarkdown(source: string) {
  const container = document.createElement('div')
  const app = createApp(MarkdownContent, { source })

  document.body.append(container)
  app.mount(container)

  return {
    container,
    unmount() {
      app.unmount()
      container.remove()
    },
  }
}

describe('MarkdownContent', () => {
  it('renders semantic tables inside scrollable containers', () => {
    const source = [
      '| Expression | React | Vue |',
      '| --- | --- | --- |',
      '| String literals | Supported | Supported |',
      '| Class arrays | Not applicable | Supported |',
    ].join('\n')

    const { container, unmount } = mountMarkdown(source)

    try {
      const wrapper = container.querySelector('.markdown-table')
      const table = wrapper?.querySelector('table')

      expect(table?.parentElement).toBe(wrapper)
      expect(table?.querySelectorAll('thead th')).toHaveLength(3)
      expect(table?.querySelectorAll('tbody tr')).toHaveLength(2)
      expect(table?.querySelectorAll('tbody td')).toHaveLength(6)
      expect(table?.querySelector('tbody td:nth-child(2)')?.textContent).toBe('Supported')
    } finally {
      unmount()
    }
  })

  it('renders independent containers for multiple tables', () => {
    const source = [
      '| First |',
      '| --- |',
      '| One |',
      '',
      'Between tables.',
      '',
      '| Second |',
      '| --- |',
      '| Two |',
    ].join('\n')

    const { container, unmount } = mountMarkdown(source)

    try {
      const wrappers = container.querySelectorAll('.markdown-table')

      expect(wrappers).toHaveLength(2)
      expect(wrappers[0]?.querySelector('th')?.textContent).toBe('First')
      expect(wrappers[1]?.querySelector('th')?.textContent).toBe('Second')
      expect(wrappers[0]?.nextElementSibling?.textContent).toBe('Between tables.')
      expect(container.querySelector('.markdown-table .markdown-table')).toBeNull()
    } finally {
      unmount()
    }
  })

  it('preserves table containers when heading anchors are enabled', async () => {
    const source = [
      '## Framework support',
      '',
      '| Framework | Status |',
      '| --- | --- |',
      '| React | Supported |',
      '',
      '## Next section',
      '',
      'Additional content.',
    ].join('\n')

    const container = document.createElement('div')
    const router = createRouter({
      history: createMemoryHistory(),
      routes: [{ path: '/', component: MarkdownContent }],
    })
    const app = createApp(MarkdownContent, { source, anchors: true })

    app.use(router)
    await router.push('/')
    await router.isReady()

    document.body.append(container)
    app.mount(container)

    try {
      expect(container.querySelector('h2#framework-support')).not.toBeNull()
      expect(container.querySelector('.markdown-table > table')).not.toBeNull()
      expect(container.querySelector('.markdown-table tbody td')?.textContent).toBe('React')
      expect(container.querySelector('h2#next-section')).not.toBeNull()
      expect(container.querySelector('.markdown-table h2')).toBeNull()
      expect(container.querySelector('.markdown-table p')).toBeNull()
    } finally {
      app.unmount()
      container.remove()
    }
  })

  it('provides an accessible permalink for an empty heading', async () => {
    const container = document.createElement('div')
    const router = createRouter({
      history: createMemoryHistory(),
      routes: [{ path: '/', component: MarkdownContent }],
    })
    const app = createApp(MarkdownContent, { source: '##', anchors: true })

    app.use(router)
    await router.push('/')
    await router.isReady()

    document.body.append(container)
    app.mount(container)

    try {
      const heading = container.querySelector('h2#section')
      const link = heading?.querySelector('a')

      expect(heading).not.toBeNull()
      expect(link?.getAttribute('href')).toBe('/#section')
      expect(link?.getAttribute('aria-label')).toBe('Link to section')
    } finally {
      app.unmount()
      container.remove()
    }
  })

  it('renders highlighted code without interpreting it as HTML', () => {
    const source = [
      '```html',
      '<button class="button">Save</button>',
      '```',
      '',
      '<script>alert(1)</script>',
    ].join('\n')

    const { container, unmount } = mountMarkdown(source)

    try {
      const block = container.querySelector('.markdown-code-block')
      const code = block?.querySelector('pre code')

      expect(block?.querySelector('figcaption')?.textContent).toContain('HTML')
      expect(code?.textContent).toBe('<button class="button">Save</button>\n')
      expect(code?.querySelector('.hljs-tag')).not.toBeNull()
      expect(code?.querySelector('button')).toBeNull()
      expect(container.querySelector('script')).toBeNull()
    } finally {
      unmount()
    }
  })

  it('renders unsupported and indented code blocks as plain text', () => {
    const source = ['```unknown-language', '<example>', '```', '', '    const value = 1'].join('\n')

    const { container, unmount } = mountMarkdown(source)

    try {
      const blocks = Array.from(container.querySelectorAll('.markdown-code-block'))

      expect(blocks).toHaveLength(2)
      expect(blocks[0]?.querySelector('figcaption')?.textContent).toContain('Plain text')
      expect(blocks[0]?.querySelector('pre code')?.textContent).toBe('<example>\n')
      expect(blocks[1]?.querySelector('figcaption')?.textContent).toContain('Plain text')
      expect(blocks[1]?.querySelector('pre code')?.textContent).toBe('const value = 1\n')
    } finally {
      unmount()
    }
  })

  it('renders fenced code without a language as escaped plain text', () => {
    const source = ['```', '<example>&value</example>', '```'].join('\n')
    const { container, unmount } = mountMarkdown(source)

    try {
      const block = container.querySelector('.markdown-code-block')
      const code = block?.querySelector('pre code')

      expect(block?.querySelector('figcaption')?.textContent).toContain('Plain text')
      expect(code?.textContent).toBe('<example>&value</example>\n')
      expect(code?.querySelector('example')).toBeNull()
    } finally {
      unmount()
    }
  })

  it.each([
    { language: 'bash', label: 'Shell', code: 'echo "$HOME"' },
    { language: 'sh', label: 'Shell', code: 'echo "$HOME"' },
    { language: 'shell', label: 'Shell', code: 'echo "$HOME"' },
    { language: 'CSS', label: 'CSS', code: '.button { color: red; }' },
    { language: 'json', label: 'JSON', code: '{"enabled":true}' },
    { language: 'html', label: 'HTML', code: '<button>Save</button>' },
    { language: 'xml', label: 'XML', code: '<example />' },
    { language: 'javascript', label: 'JavaScript', code: 'const value = 1' },
    { language: 'js', label: 'JavaScript', code: 'const value = 1' },
    { language: 'typescript', label: 'TypeScript', code: 'const value: number = 1' },
    { language: 'ts', label: 'TypeScript', code: 'const value: number = 1' },
    { language: 'scss', label: 'SCSS', code: '$spacing: 16px;' },
    {
      language: 'vue',
      label: 'Vue',
      code: '<template><button>Save</button></template>',
    },
  ])('renders $language code using the $label label', ({ language, label, code }) => {
    const source = [`\`\`\`${language} example`, code, '```'].join('\n')
    const { container, unmount } = mountMarkdown(source)

    try {
      const block = container.querySelector('.markdown-code-block')
      const renderedCode = block?.querySelector('pre code')

      expect(block?.querySelector('figcaption')?.textContent).toContain(label)
      expect(renderedCode?.textContent).toBe(`${code}\n`)
      expect(renderedCode?.querySelector('[class^="hljs-"]')).not.toBeNull()
    } finally {
      unmount()
    }
  })

  it('copies the original code without highlighting markup', async () => {
    const writeText = vi.fn<(text: string) => Promise<void>>().mockResolvedValue(undefined)

    vi.stubGlobal('navigator', {
      clipboard: { writeText },
    })

    const source = ['```css', '.button { color: red; }', '```'].join('\n')
    const { container, unmount } = mountMarkdown(source)

    try {
      const button = container.querySelector<HTMLButtonElement>('button[data-copy-code]')

      expect(button).not.toBeNull()

      button?.click()

      await vi.waitFor(() => {
        expect(writeText).toHaveBeenCalledWith('.button { color: red; }\n')
        expect(button?.textContent).toBe('Copied')
        expect(container.querySelector('[role="status"]')?.textContent).toBe(
          'Code copied to clipboard.',
        )
      })
    } finally {
      unmount()
      vi.unstubAllGlobals()
    }
  })

  it('copies an empty code block', async () => {
    const writeText = vi.fn<(text: string) => Promise<void>>().mockResolvedValue(undefined)

    vi.stubGlobal('navigator', {
      clipboard: { writeText },
    })

    const { container, unmount } = mountMarkdown(['```', '```'].join('\n'))

    try {
      const button = container.querySelector<HTMLButtonElement>('button[data-copy-code]')

      expect(button).not.toBeNull()

      button?.click()

      await vi.waitFor(() => {
        expect(writeText).toHaveBeenCalledWith('')
        expect(button?.textContent).toBe('Copied')
      })
    } finally {
      unmount()
      vi.unstubAllGlobals()
    }
  })

  it('communicates clipboard failures', async () => {
    const writeText = vi
      .fn<(text: string) => Promise<void>>()
      .mockRejectedValue(new Error('Clipboard access denied.'))

    vi.stubGlobal('navigator', {
      clipboard: { writeText },
    })

    const source = ['```css', '.button { color: red; }', '```'].join('\n')
    const { container, unmount } = mountMarkdown(source)

    try {
      const button = container.querySelector<HTMLButtonElement>('button[data-copy-code]')

      expect(button).not.toBeNull()

      button?.click()

      await vi.waitFor(() => {
        expect(writeText).toHaveBeenCalledTimes(1)
        expect(button?.textContent).toBe('Copy failed')
        expect(container.querySelector('[role="status"]')?.textContent).toBe(
          'Unable to copy code to clipboard.',
        )
      })
    } finally {
      unmount()
      vi.unstubAllGlobals()
    }
  })

  it('communicates when the clipboard API is unavailable', async () => {
    vi.stubGlobal('navigator', {})

    const source = ['```css', '.button { color: red; }', '```'].join('\n')
    const { container, unmount } = mountMarkdown(source)

    try {
      const button = container.querySelector<HTMLButtonElement>('button[data-copy-code]')

      expect(button).not.toBeNull()

      button?.click()

      await vi.waitFor(() => {
        expect(button?.textContent).toBe('Copy failed')
        expect(container.querySelector('[role="status"]')?.textContent).toBe(
          'Unable to copy code to clipboard.',
        )
      })
    } finally {
      unmount()
      vi.unstubAllGlobals()
    }
  })

  it('ignores clicks on ordinary Markdown content and non-element targets', () => {
    const writeText = vi.fn<(text: string) => Promise<void>>().mockResolvedValue(undefined)

    vi.stubGlobal('navigator', {
      clipboard: { writeText },
    })

    const { container, unmount } = mountMarkdown('Ordinary Markdown content.')

    try {
      const paragraph = container.querySelector('p')
      const text = paragraph?.firstChild

      expect(paragraph).not.toBeNull()
      expect(text).toBeInstanceOf(Text)

      paragraph?.click()

      text?.dispatchEvent(
        new MouseEvent('click', {
          bubbles: true,
        }),
      )

      expect(writeText).not.toHaveBeenCalled()
      expect(container.querySelector('[role="status"]')?.textContent).toBe('')
    } finally {
      unmount()
      vi.unstubAllGlobals()
    }
  })

  it('ignores copy buttons without an associated code block', () => {
    const writeText = vi.fn<(text: string) => Promise<void>>().mockResolvedValue(undefined)

    vi.stubGlobal('navigator', {
      clipboard: { writeText },
    })

    const source = ['```css', '.button { color: red; }', '```'].join('\n')
    const { container, unmount } = mountMarkdown(source)

    try {
      const body = container.querySelector('.markdown-content__body')
      const button = container.querySelector<HTMLButtonElement>('button[data-copy-code]')

      if (!body || !button) {
        throw new Error('Markdown code block was not rendered.')
      }

      container.querySelector('pre')?.remove()

      button.click()

      body.append(button)

      button.click()

      expect(writeText).not.toHaveBeenCalled()
      expect(button.textContent).toBe('Copy')
      expect(container.querySelector('[role="status"]')?.textContent).toBe('')
    } finally {
      unmount()
      vi.unstubAllGlobals()
    }
  })
})

describe('Markdown renderer', () => {
  it.each(['fence', 'code_block'] as const)(
    'handles unavailable tokens in the %s renderer',
    (name) => {
      const render = markdown.renderer.rules[name]

      if (!render) {
        throw new Error(`Markdown renderer ${name} was not registered.`)
      }

      const result = render([], 0, markdown.options, {}, markdown.renderer)

      expect(result).toContain('Plain text')
      expect(result).toContain('<pre><code></code></pre>')
    },
  )
})

describe('Markdown diagrams', () => {
  it('preserves copyable source when rendering fails', async () => {
    const source = 'Invalid diagram source.\n'
    const writeText = vi.fn<(text: string) => Promise<void>>().mockResolvedValue(undefined)

    const { container, unmount } = mountMarkdown('```mermaid\n' + source + '```')

    try {
      await vi.waitFor(() => {
        expect(container.textContent).toContain('Diagram unavailable.')
      })

      expect(container.querySelector('.ui-diagram__image')).toBeNull()
      expect(container.querySelector('pre code')?.textContent).toBe(source)

      vi.stubGlobal('navigator', {
        clipboard: { writeText },
      })

      container.querySelector<HTMLButtonElement>('button[data-copy-code]')?.click()

      await vi.waitFor(() => {
        expect(writeText).toHaveBeenCalledWith(source)
      })
    } finally {
      unmount()
      vi.unstubAllGlobals()
    }
  })

  it('exposes source when the rendered image fails to load', async () => {
    const source = 'flowchart TD\n  A --> B\n'
    const { container, unmount } = mountMarkdown('```mermaid\n' + source + '```')

    try {
      await vi.waitFor(() => {
        expect(container.querySelector('.ui-diagram__image')).not.toBeNull()
      })

      container.querySelector('.ui-diagram__image')?.dispatchEvent(new Event('error'))

      await vi.waitFor(() => {
        expect(container.textContent).toContain('Diagram unavailable.')
        expect(container.querySelector('.ui-diagram__image')).toBeNull()
        expect(container.querySelector('pre code')?.textContent).toBe(source)
      })
    } finally {
      unmount()
    }
  })
})
