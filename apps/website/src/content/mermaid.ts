import { createMermaid } from '@mermaid-js/mermaid-base'

const renderer = createMermaid()

const registration = renderer.registerPlugins([
  {
    id: 'flowchart',
    loader: async () => (await import('@mermaid-js/diagram-flowchart')).default,
  },
  {
    id: 'sequence',
    loader: async () => (await import('@mermaid-js/diagram-sequence')).default,
  },
  {
    id: 'state',
    loader: async () => (await import('@mermaid-js/diagram-state')).default,
  },
])

export interface MermaidAppearance {
  readonly dark: boolean
  readonly surface: string
  readonly text: string
  readonly border: string
  readonly accent: string
  readonly fontFamily: string
}

export interface MermaidImage {
  readonly src: string
  readonly alt: string
}

export async function renderMermaid(
  source: string,
  appearance: MermaidAppearance,
): Promise<MermaidImage> {
  if (source.length > 10000 || source.trimStart().startsWith('---') || source.includes('%%{')) {
    throw new Error('Unsupported diagram configuration.')
  }

  await registration

  const result = await renderer.render('diagram', source, {
    config: {
      startOnLoad: false,
      securityLevel: 'stricter',
      imageLabels: false,
      linkSchemes: [],
      theme: 'base',
      darkMode: appearance.dark,
      fontFamily: appearance.fontFamily,
      themeVariables: {
        darkMode: appearance.dark,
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

  const document = new DOMParser().parseFromString(result.svg, 'image/svg+xml')
  const root = document.documentElement

  if (
    root.localName !== 'svg' ||
    root.namespaceURI !== 'http://www.w3.org/2000/svg' ||
    document.querySelector('parsererror')
  ) {
    throw new Error('Invalid diagram output.')
  }

  const title = root.querySelector('title')?.textContent?.trim()
  const description = root.querySelector('desc')?.textContent?.trim()

  return {
    src: `data:image/svg+xml;charset=utf-8,${encodeURIComponent(result.svg)}`,
    alt: [title, description].filter(Boolean).join('. ') || 'Mermaid diagram',
  }
}
