import { beforeEach, describe, expect, it, vi } from 'vitest'
import { renderMermaid } from '../src/content/mermaid.js'
import type { MermaidAppearance } from '../src/content/mermaid.js'

const { render, registerPlugins } = vi.hoisted(() => ({
  render: vi.fn(),
  registerPlugins: vi.fn().mockResolvedValue(undefined),
}))

vi.mock('@mermaid-js/mermaid-base', () => ({
  createMermaid: () => ({
    render,
    registerPlugins,
  }),
}))

const appearance: MermaidAppearance = {
  dark: false,
  surface: '#ffffff',
  text: '#111827',
  border: '#64748b',
  accent: '#334155',
  fontFamily: 'sans-serif',
}

const source = 'flowchart TD\n  A --> B'
const namespace = 'http://www.w3.org/2000/svg'

beforeEach(() => {
  render.mockReset()
})

describe('Mermaid renderer output validation', () => {
  it.each([
    {
      name: 'a non-SVG root element',
      svg: `<html xmlns="${namespace}"></html>`,
    },
    {
      name: 'an SVG root without a namespace',
      svg: '<svg></svg>',
    },
    {
      name: 'an SVG root with an incorrect namespace',
      svg: '<svg xmlns="https://example.com"></svg>',
    },
    {
      name: 'malformed SVG markup',
      svg: `<svg xmlns="${namespace}"><g></svg>`,
    },
  ])('rejects $name', async ({ svg }) => {
    render.mockResolvedValueOnce({ svg })

    await expect(renderMermaid(source, appearance)).rejects.toThrow('Invalid diagram output.')

    expect(render).toHaveBeenCalledTimes(1)
  })

  it('provides a default accessible label without diagram metadata', async () => {
    render.mockResolvedValueOnce({
      svg: `<svg xmlns="${namespace}"></svg>`,
    })

    const image = await renderMermaid(source, appearance)

    expect(image.alt).toBe('Mermaid diagram')
  })

  it('normalizes accessible titles and descriptions', async () => {
    render.mockResolvedValueOnce({
      svg: [
        `<svg xmlns="${namespace}">`,
        '<title>  Analysis workflow  </title>',
        '<desc>  Source becomes findings  </desc>',
        '</svg>',
      ].join(''),
    })

    const image = await renderMermaid(source, appearance)

    expect(image.alt).toBe('Analysis workflow. Source becomes findings')
  })

  it('preserves valid SVG as an encoded image data URL', async () => {
    const svg = [
      `<svg xmlns="${namespace}">`,
      '<title>Source &amp; findings</title>',
      '<text>Analysis #102</text>',
      '</svg>',
    ].join('')

    render.mockResolvedValueOnce({ svg })

    const image = await renderMermaid(source, appearance)

    expect(image.src).toBe(`data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`)
    expect(image.alt).toBe('Source & findings')
  })
})

describe('Mermaid renderer configuration', () => {
  it('forwards restrictive rendering options and resource limits', async () => {
    render.mockResolvedValueOnce({
      svg: `<svg xmlns="${namespace}"></svg>`,
    })

    await renderMermaid(source, appearance)

    expect(render).toHaveBeenCalledExactlyOnceWith('diagram', source, {
      config: {
        startOnLoad: false,
        securityLevel: 'stricter',
        imageLabels: false,
        linkSchemes: [],
        theme: 'base',
        darkMode: false,
        fontFamily: appearance.fontFamily,
        themeVariables: {
          darkMode: false,
          background: appearance.surface,
          primaryColor: appearance.surface,
          primaryTextColor: appearance.text,
          primaryBorderColor: appearance.border,
          lineColor: appearance.accent,
          textColor: appearance.text,
        },
        limits: {
          maxSourceLength: 10000,
          maxNodes: 100,
          maxEdges: 200,
          maxDepth: 10,
          maxOutputLength: 500000,
          maxLayoutWork: 250000,
        },
      },
    })
  })

  it.each([
    '  \n---\nconfig:\n  securityLevel: loose\n---\n' + source,
    source + '\n%%{init: {"securityLevel": "loose"}}%%',
    ' '.repeat(10001),
  ])('rejects prohibited input before rendering', async (input) => {
    await expect(renderMermaid(input, appearance)).rejects.toThrow(
      'Unsupported diagram configuration.',
    )

    expect(render).not.toHaveBeenCalled()
  })
})
