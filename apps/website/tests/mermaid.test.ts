import { describe, expect, it } from 'vitest'
import { renderMermaid } from '../src/content/mermaid.js'
import type { MermaidAppearance } from '../src/content/mermaid.js'

const appearance: MermaidAppearance = {
  dark: false,
  surface: '#ffffff',
  text: '#111827',
  border: '#64748b',
  accent: '#334155',
  fontFamily: 'sans-serif',
}

describe('renderMermaid', () => {
  it.each([
    'flowchart TD\n  A --> B',
    'flowchart LR\n  A --> B',
    'sequenceDiagram\n  Alice->>Bob: Hello',
    'stateDiagram-v2\n  [*] --> Ready',
  ])('renders supported diagram source %s', async (source) => {
    const image = await renderMermaid(source, appearance)

    expect(image.src).toMatch(/^data:image\/svg\+xml;charset=utf-8,/)
    expect(image.alt).not.toBe('')

    const svg = decodeURIComponent(image.src.slice(image.src.indexOf(',') + 1))
    const document = new DOMParser().parseFromString(svg, 'image/svg+xml')

    expect(document.documentElement.localName).toBe('svg')
    expect(document.querySelector('parsererror')).toBeNull()
  })

  it('preserves accessible diagram descriptions', async () => {
    const image = await renderMermaid(
      [
        'flowchart TD',
        '  accTitle: Analysis workflow',
        '  accDescr: Source becomes findings.',
        '  A --> B',
      ].join('\n'),
      appearance,
    )

    expect(image.alt).toContain('Analysis workflow')
    expect(image.alt).toContain('Source becomes findings.')
  })

  it.each([
    '---\nconfig:\n  securityLevel: loose\n---\nflowchart TD\nA --> B',
    '%%{init: {"securityLevel": "loose"}}%%\nflowchart TD\nA --> B',
    ' '.repeat(10001),
  ])('rejects unsupported configuration or oversized source', async (source) => {
    await expect(renderMermaid(source, appearance)).rejects.toThrow(
      'Unsupported diagram configuration.',
    )
  })

  it('rejects invalid diagram source', async () => {
    await expect(renderMermaid('This is not a diagram.', appearance)).rejects.toThrow()
  })

  it('renders different appearances for light and dark themes', async () => {
    const source = 'flowchart TD\n  A --> B'
    const light = await renderMermaid(source, appearance)
    const dark = await renderMermaid(source, {
      ...appearance,
      dark: true,
      surface: '#111827',
      text: '#ffffff',
    })

    expect(dark.src).not.toBe(light.src)
  })
})

describe('Mermaid security restrictions', () => {
  it('does not preserve executable links or callbacks', async () => {
    const image = await renderMermaid(
      ['flowchart TD', '  A --> B', '  click A "javascript:alert(1)"', '  click B callback'].join(
        '\n',
      ),
      appearance,
    )

    const svg = decodeURIComponent(image.src.slice(image.src.indexOf(',') + 1))
    const document = new DOMParser().parseFromString(svg, 'image/svg+xml')

    expect(document.querySelector('script')).toBeNull()
    expect(svg).not.toContain('javascript:')

    for (const element of document.querySelectorAll('*')) {
      for (const attribute of element.attributes) {
        expect(attribute.name).not.toMatch(/^on/i)
      }
    }
  })

  it('does not preserve external navigation links', async () => {
    const image = await renderMermaid(
      'flowchart TD\n  A --> B\n  click A "https://example.com"',
      appearance,
    )

    const svg = decodeURIComponent(image.src.slice(image.src.indexOf(',') + 1))

    expect(svg).not.toContain('https://example.com')
  })
})
