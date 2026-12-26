import { describe, expect, it } from 'vitest'
import { createApp, h } from 'vue'
import PlaygroundPreview from '../src/components/PlaygroundPreview.vue'
import { createPreviewDocument } from '../src/playground/preview.js'
import {
  addPlaygroundStylesheet,
  createPlaygroundWorkspace,
  movePlaygroundStylesheet,
  removePlaygroundStylesheet,
  renamePlaygroundStylesheet,
  updatePlaygroundFile,
  type PlaygroundWorkspace,
} from '../src/playground/workspace.js'

function parsePreview(html: string, css = ''): Document {
  return new DOMParser().parseFromString(createPreviewDocument({ html, css }), 'text/html')
}

describe('Playground preview', () => {
  it('preserves supported markup and styling attributes', () => {
    const preview = parsePreview(`
      <article class="card" id="example" data-state="active">
        <h2>Example</h2>
        <button type="button" aria-label="Save">Save</button>
      </article>
    `)

    const article = preview.querySelector('.card')
    const button = preview.querySelector('button')

    expect(article?.id).toBe('example')
    expect(article?.getAttribute('data-state')).toBe('active')
    expect(article?.querySelector('h2')?.textContent).toBe('Example')
    expect(button?.getAttribute('aria-label')).toBe('Save')
    expect(button?.getAttribute('type')).toBe('button')
  })

  it('preserves escaped text and attribute values without interpreting them as markup', () => {
    const preview = parsePreview('<p title="&quot;Example&quot;">&lt;script&gt; &amp; text</p>')

    const paragraph = preview.querySelector('p')

    expect(paragraph?.getAttribute('title')).toBe('"Example"')
    expect(paragraph?.textContent).toBe('<script> & text')
    expect(preview.querySelector('script')).toBeNull()
  })

  it('removes active content and unsupported namespaces', () => {
    const preview = parsePreview(`
      <script>alert('example')</script>
      <iframe src="https://example.com"></iframe>
      <object data="https://example.com"></object>
      <embed src="https://example.com">
      <meta http-equiv="refresh" content="0;url=https://example.com">
      <base href="https://example.com">
      <link rel="stylesheet" href="https://example.com/style.css">
      <style>body { color: red; }</style>
      <svg><circle r="10"></circle></svg>
      <math><mi>x</mi></math>
      <template><p>Hidden content</p></template>
      <p>Visible content</p>
    `)

    expect(
      preview.body.querySelector(
        'script, iframe, object, embed, meta, base, link, style, svg, math, template',
      ),
    ).toBeNull()

    expect(preview.body.textContent?.trim()).toBe('Visible content')
  })

  it('removes navigation, resource and event handler attributes', () => {
    const preview = parsePreview(`
      <a href="https://example.com" target="_blank" ping="https://example.com">Link</a>
      <img src="https://example.com/image.png" srcset="https://example.com/large.png 2x" alt="Example">
      <form action="https://example.com" method="post">
        <input type="text" name="query" autofocus>
        <button formaction="https://example.com" onclick="alert(1)">Submit</button>
      </form>
      <div style="background-image: url(https://example.com)">Content</div>
    `)

    expect(
      preview.querySelector(
        '[href]:not(link), [src], [srcset], [action], [formaction], [onclick], [ping], [target], [autofocus], [style]',
      ),
    ).toBeNull()

    expect(preview.querySelector('img')?.getAttribute('alt')).toBe('Example')
    expect(preview.querySelector('input')?.getAttribute('name')).toBe('query')
  })

  it('does not expose local file selection or image submission inputs', () => {
    const preview = parsePreview('<input type="file"><input type="image">')

    expect(preview.querySelectorAll('input')).toHaveLength(2)
    expect(preview.querySelector('[type="file"], [type="image"]')).toBeNull()
  })

  it('encodes CSS into a local stylesheet without inserting raw markup', () => {
    const css = 'p::before { content: "</style><script>alert(1)</script>"; }'
    const preview = parsePreview('<p>Example</p>', css)

    expect(preview.querySelector('link[rel="stylesheet"]')?.getAttribute('href')).toBe(
      'data:text/css;charset=utf-8,' + encodeURIComponent(css),
    )

    expect(preview.querySelector('script')).toBeNull()
  })

  it('restricts resource loading and form submission using CSP', () => {
    const preview = parsePreview('<p>Example</p>')

    const policy = preview
      .querySelector('meta[http-equiv="Content-Security-Policy"]')
      ?.getAttribute('content')

    expect(policy).toContain("default-src 'none'")
    expect(policy).toContain('style-src data:')
    expect(policy).toContain("base-uri 'none'")
    expect(policy).toContain("form-action 'none'")
  })

  it('renders the document in an iframe without sandbox permissions', () => {
    const container = document.createElement('div')

    const app = createApp({
      render: () =>
        h(PlaygroundPreview, {
          sources: {
            html: '<p>Example</p>',
            css: 'p { color: blue; }',
          },
        }),
    })

    app.mount(container)

    try {
      const iframe = container.querySelector('iframe')

      expect(iframe).not.toBeNull()
      expect(iframe?.getAttribute('sandbox')).toBe('')
      expect(iframe?.getAttribute('referrerpolicy')).toBe('no-referrer')
      expect(iframe?.getAttribute('title')).toBe('Rendered playground preview')
      expect(iframe?.getAttribute('srcdoc')).toContain('<p>Example</p>')
    } finally {
      app.unmount()
    }
  })
})

describe('Multi-file playground preview', () => {
  function createWorkspace() {
    let workspace = createPlaygroundWorkspace()

    workspace = updatePlaygroundFile(workspace, 1, '<button class="button">Save</button>')

    workspace = updatePlaygroundFile(
      workspace,
      2,
      "@import './base.css';\n@import './buttons.css';",
    )

    workspace = addPlaygroundStylesheet(workspace, 'base.css')
    workspace = updatePlaygroundFile(workspace, 3, '.button { color: red; }')
    workspace = addPlaygroundStylesheet(workspace, 'buttons.css')

    return updatePlaygroundFile(workspace, 4, '.button { color: blue; }')
  }

  function parseWorkspace(workspace: PlaygroundWorkspace): Document {
    return new DOMParser().parseFromString(createPreviewDocument(workspace), 'text/html')
  }

  function readStylesheets(document: Document): string[] {
    const prefix = 'data:text/css;charset=utf-8,'

    return Array.from(document.querySelectorAll('link[rel="stylesheet"]'), (link) => {
      const href = link.getAttribute('href')

      if (!href?.startsWith(prefix)) {
        throw new Error('Expected an encoded local stylesheet')
      }

      return decodeURIComponent(href.slice(prefix.length))
    })
  }

  it('renders an empty workspace', () => {
    const preview = parseWorkspace(createPlaygroundWorkspace())

    expect(preview.body.innerHTML).toBe('')
    expect(readStylesheets(preview)).toEqual([''])
  })

  it('renders the HTML entry point and separate stylesheets', () => {
    const preview = parseWorkspace(createWorkspace())

    expect(preview.querySelector('button')?.textContent).toBe('Save')

    expect(readStylesheets(preview)).toEqual([
      '.button { color: red; }',
      '.button { color: blue; }',
    ])
  })

  it('preserves explicit stylesheet order', () => {
    const workspace = updatePlaygroundFile(
      createWorkspace(),
      2,
      "@import './buttons.css';\n@import './base.css';",
    )

    expect(readStylesheets(parseWorkspace(workspace))).toEqual([
      '.button { color: blue; }',
      '.button { color: red; }',
    ])
  })

  it('keeps tab order independent of the preview', () => {
    const workspace = createWorkspace()
    const moved = movePlaygroundStylesheet(workspace, 4, 'left')

    expect(createPreviewDocument(moved)).toBe(createPreviewDocument(workspace))
  })

  it('excludes unimported stylesheets', () => {
    const workspace = updatePlaygroundFile(createWorkspace(), 2, "@import './base.css';")

    expect(readStylesheets(parseWorkspace(workspace))).toEqual(['.button { color: red; }'])
  })

  it('keeps entry declarations after imported stylesheets', () => {
    const workspace = updatePlaygroundFile(
      createWorkspace(),
      2,
      "@import './base.css';\n.button { color: green; }",
    )

    expect(readStylesheets(parseWorkspace(workspace)).map((css) => css.trim())).toEqual([
      '.button { color: red; }',
      '.button { color: green; }',
    ])
  })

  it('preserves leading layer statements before imports', () => {
    const workspace = updatePlaygroundFile(
      createWorkspace(),
      2,
      "@layer base, components;\n@import './base.css';",
    )

    expect(readStylesheets(parseWorkspace(workspace)).map((css) => css.trim())).toEqual([
      '@layer base, components;',
      '.button { color: red; }',
    ])
  })

  it('excludes unsupported and external imports', () => {
    const workspace = updatePlaygroundFile(
      createWorkspace(),
      2,
      [
        "@import 'https://example.com/styles.css';",
        "@import 'data:text/css,body{}';",
        "@import './buttons.css' screen;",
        "@import './base.css';",
      ].join('\n'),
    )

    expect(readStylesheets(parseWorkspace(workspace))).toEqual(['.button { color: red; }'])
  })

  it('removes deleted stylesheets from the preview', () => {
    const workspace = removePlaygroundStylesheet(createWorkspace(), 4)

    expect(readStylesheets(parseWorkspace(workspace))).toEqual(['.button { color: red; }'])

    expect(workspace.files.map((file) => file.uri)).toEqual([
      'playground:///index.html',
      'playground:///index.css',
      'playground:///base.css',
    ])
  })

  it('preserves rendering after updating a renamed stylesheet import', () => {
    const workspace = createWorkspace()
    const renamed = renamePlaygroundStylesheet(workspace, 4, 'controls.css')

    expect(readStylesheets(parseWorkspace(renamed))).toEqual(['.button { color: red; }'])

    const updated = updatePlaygroundFile(
      renamed,
      2,
      "@import './base.css';\n@import './controls.css';",
    )

    expect(createPreviewDocument(updated)).toBe(createPreviewDocument(workspace))
  })

  it('keeps malformed stylesheets separate from subsequent files', () => {
    const workspace = updatePlaygroundFile(createWorkspace(), 3, '/* Unfinished comment')

    expect(readStylesheets(parseWorkspace(workspace))).toEqual([
      '/* Unfinished comment',
      '.button { color: blue; }',
    ])
  })

  it('applies HTML restrictions to workspace documents', () => {
    const workspace = updatePlaygroundFile(
      createWorkspace(),
      1,
      `
        <script>alert(1)</script>
        <iframe src="https://example.com"></iframe>
        <a href="https://example.com">Example</a>
        <button onclick="alert(1)">Save</button>
      `,
    )

    const preview = parseWorkspace(workspace)

    expect(preview.querySelector('script, iframe')).toBeNull()
    expect(preview.querySelector('a')?.hasAttribute('href')).toBe(false)
    expect(preview.querySelector('button')?.hasAttribute('onclick')).toBe(false)
    expect(preview.querySelector('button')?.textContent).toBe('Save')
  })

  it('encodes markup-like content in every stylesheet', () => {
    const first = 'p::before { content: "</style><script>alert(1)</script>"; }'
    const second = 'p::after { content: "</head><iframe></iframe>"; }'

    let workspace = createWorkspace()

    workspace = updatePlaygroundFile(workspace, 3, first)
    workspace = updatePlaygroundFile(workspace, 4, second)

    const preview = parseWorkspace(workspace)

    expect(preview.querySelector('script, iframe')).toBeNull()
    expect(readStylesheets(preview)).toEqual([first, second])
  })

  it('preserves Unicode and special characters in stylesheets', () => {
    const css = 'p::before { content: "こんにちは & 100% #1"; }'

    const workspace = updatePlaygroundFile(createWorkspace(), 4, css)
    const preview = parseWorkspace(workspace)

    expect(readStylesheets(preview)[1]).toBe(css)
  })

  it('handles incomplete Unicode input without throwing', () => {
    const workspace = updatePlaygroundFile(createWorkspace(), 4, 'p::before { content: "\uD800"; }')

    expect(readStylesheets(parseWorkspace(workspace))[1]).toBe('p::before { content: "\uFFFD"; }')
  })

  it('retains the restrictive content security policy', () => {
    const preview = parseWorkspace(createWorkspace())

    const policy = preview
      .querySelector('meta[http-equiv="Content-Security-Policy"]')
      ?.getAttribute('content')

    expect(policy).toContain("default-src 'none'")
    expect(policy).toContain('style-src data:')
    expect(policy).toContain("base-uri 'none'")
    expect(policy).toContain("form-action 'none'")
  })

  it('renders workspace sources inside the sandboxed iframe', () => {
    const container = document.createElement('div')
    const workspace = createWorkspace()

    const app = createApp({
      render: () => h(PlaygroundPreview, { sources: workspace }),
    })

    app.mount(container)

    try {
      const iframe = container.querySelector('iframe')

      expect(iframe?.getAttribute('sandbox')).toBe('')
      expect(iframe?.getAttribute('referrerpolicy')).toBe('no-referrer')

      const document = new DOMParser().parseFromString(
        iframe?.getAttribute('srcdoc') ?? '',
        'text/html',
      )

      expect(readStylesheets(document)).toEqual([
        '.button { color: red; }',
        '.button { color: blue; }',
      ])
    } finally {
      app.unmount()
    }
  })
})
