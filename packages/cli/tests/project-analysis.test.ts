import { htmlAdapter } from '@deansu/adapter-html'
import { vueAdapter } from '@deansu/adapter-vue'
import type { SourceDocument } from '@deansu/contracts'
import { mkdtemp, rm, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { pathToFileURL } from 'node:url'
import { describe, expect, it, vi } from 'vitest'

import type { ProjectDiscoveryResult } from '../src/discovery.js'
import { analyzeDiscoveredProject, analyzeProject } from '../src/project-analysis.js'

const rootUri = 'file:///project'

function createDocument(name: string, languageId: string, content: string): SourceDocument {
  return {
    uri: `${rootUri}/${name}`,
    languageId,
    content,
  }
}

function createDiscovery(documents: readonly SourceDocument[] = []): ProjectDiscoveryResult {
  return {
    rootUri,
    documents,
    diagnostics: [],
    isExcluded: () => false,
  }
}

function createHtml(body: string): string {
  return `<!doctype html><html><head><title>Test</title></head><body>${body}</body></html>`
}

describe('analyzeDiscoveredProject', () => {
  it('combines findings from CSS and HTML documents', async () => {
    const css = createDocument(
      'styles.css',
      'css',
      `
:root {
  --base: red;
  --accent: var(--base);
}

.button { color: var(--accent); }
.button { color: blue; }
`,
    )

    const html = createDocument(
      'index.html',
      'html',
      createHtml('<button class="button">Example</button>'),
    )

    const result = await analyzeDiscoveredProject(createDiscovery([css, html]))

    expect(result.schemaVersion).toBe(2)
    expect(result.rootUri).toBe(rootUri)
    expect(result.status).toBe('complete')
    expect(result.diagnostics).toEqual([])

    expect(result.documents).toEqual([
      {
        uri: css.uri,
        languageId: 'css',
        status: 'complete',
        standalone: {
          adapterId: 'css',
          kind: 'styling',
          status: 'complete',
          effective: true,
        },
        contextualTemplates: [],
      },
      {
        uri: html.uri,
        languageId: 'html',
        status: 'complete',
        standalone: {
          adapterId: 'html',
          kind: 'framework',
          status: 'complete',
          effective: true,
        },
        contextualTemplates: [],
      },
    ])

    expect(result.summary).toMatchObject({
      documents: {
        total: 2,
        complete: 2,
        partial: 0,
        failed: 0,
      },
      styleRules: 3,
      classes: {
        definitions: 2,
        references: 1,
        relationships: {
          total: 2,
          source: 2,
          inferred: 0,
          runtime: 0,
        },
      },
      customProperties: {
        definitions: 2,
        references: 2,
        dependencies: 2,
        potentiallyUnresolvedReferences: 0,
        potentialCycles: 0,
      },
      potentialStyleConflicts: 1,
    })

    expect(result.findings.classes.relationships.map(({ evidence }) => evidence.kind)).toEqual([
      'source',
      'source',
    ])

    expect(
      result.findings.customProperties.dependencies.map(({ evidence }) => evidence.kind),
    ).toEqual(['inferred', 'inferred'])

    expect(result.findings.potentialStyleConflicts.map(({ evidence }) => evidence.kind)).toEqual([
      'inferred',
    ])
  })

  it('analyzes an empty project successfully', async () => {
    const result = await analyzeDiscoveredProject(createDiscovery())

    expect(result.status).toBe('complete')
    expect(result.documents).toEqual([])
    expect(result.diagnostics).toEqual([])
    expect(result.summary.documents.total).toBe(0)
    expect(result.summary.styleRules).toBe(0)
  })

  it('preserves diagnostic source locations and partial findings', async () => {
    const document = createDocument('partial.css', 'css', '.broken { color red; height: 1px; }')

    const result = await analyzeDiscoveredProject(createDiscovery([document]))

    expect(result.status).toBe('partial')

    expect(result.documents).toMatchObject([
      {
        uri: document.uri,
        status: 'partial',
      },
    ])

    expect(result.diagnostics).toMatchObject([
      {
        uri: document.uri,
        code: 'css-syntax-error',
        severity: 'error',
        location: {
          uri: document.uri,
          range: {
            start: expect.objectContaining({
              line: expect.any(Number),
              column: expect.any(Number),
              offset: expect.any(Number),
            }),
          },
        },
      },
    ])

    expect(result.findings.styleRules[0]?.declarations).toMatchObject([
      { property: 'height', value: '1px' },
    ])
  })

  it('analyzes embedded stylesheets while preserving source locations', async () => {
    const document = createDocument(
      'index.html',
      'html',
      '<!doctype html><html><head><title>Test</title><style>.embedded {}</style></head><body></body></html>',
    )

    const result = await analyzeDiscoveredProject(createDiscovery([document]))

    expect(result.status).toBe('complete')
    expect(result.findings.styleRules).toHaveLength(1)
    expect(result.findings.classes.definitions).toHaveLength(1)
    expect(result.summary.embeddedStyleBlocks).toBe(1)

    const [block] = result.findings.embeddedStyleBlocks

    expect(block?.languageId).toBe('css')
    expect(block?.location.uri).toBe(document.uri)

    expect(
      document.content.slice(block?.location.range.start.offset, block?.location.range.end.offset),
    ).toBe('.embedded {}')
  })

  it('preserves recoverable discovery diagnostics', async () => {
    const document = createDocument('styles.css', 'css', '.button {}')

    const diagnostics = [
      {
        uri: `${rootUri}/large.css`,
        code: 'cli-file-too-large',
        message: 'File is too large',
        severity: 'warning',
        source: 'cli',
      },
    ] as const

    const result = await analyzeDiscoveredProject({
      ...createDiscovery([document]),
      diagnostics,
    })

    expect(result.status).toBe('partial')
    expect(result.diagnostics).toEqual(diagnostics)
    expect(result.summary.documents.complete).toBe(1)
    expect(result.summary.diagnostics.warning).toBe(1)
  })

  it('reports a fatal discovery failure', async () => {
    const diagnostics = [
      {
        uri: rootUri,
        code: 'cli-unreadable-directory',
        message: 'Unable to read project directory',
        severity: 'error',
        source: 'cli',
      },
    ] as const

    const result = await analyzeDiscoveredProject({
      ...createDiscovery(),
      diagnostics,
    })

    expect(result.status).toBe('failed')
    expect(result.documents).toEqual([])
    expect(result.diagnostics).toEqual(diagnostics)
  })

  it('reports unsupported source languages', async () => {
    const document = createDocument('styles.scss', 'scss', '.example {}')

    const result = await analyzeDiscoveredProject(createDiscovery([document]))

    expect(result.status).toBe('failed')

    expect(result.documents).toEqual([
      {
        uri: document.uri,
        languageId: 'scss',
        status: 'failed',
        standalone: null,
        contextualTemplates: [],
      },
    ])

    expect(result.diagnostics).toMatchObject([
      {
        uri: document.uri,
        code: 'core-unsupported-project-language',
        severity: 'warning',
        source: 'core',
      },
    ])
  })

  it('continues analysis when an individual adapter fails', async () => {
    const css = createDocument('styles.css', 'css', '.button {}')
    const html = createDocument('index.html', 'html', createHtml('<main></main>'))

    vi.spyOn(htmlAdapter, 'analyze').mockRejectedValueOnce(new Error('Adapter failed'))

    const result = await analyzeDiscoveredProject(createDiscovery([html, css]))

    expect(result.status).toBe('partial')
    expect(result.summary.documents.complete).toBe(1)
    expect(result.summary.documents.failed).toBe(1)
    expect(result.findings.styleRules).toHaveLength(1)
    expect(result.findings.embeddedStyleBlocks).toEqual([])

    expect(result.diagnostics).toMatchObject([
      {
        uri: html.uri,
        code: 'core-adapter-failed',
        severity: 'error',
        message: 'Adapter failed',
      },
    ])
  })

  it('isolates findings between project analysis runs', async () => {
    const first = createDocument('first.css', 'css', '.first {}')
    const second = createDocument('second.html', 'html', createHtml('<div class="first"></div>'))

    await analyzeDiscoveredProject(createDiscovery([first]))

    const result = await analyzeDiscoveredProject(createDiscovery([second]))

    expect(result.documents).toHaveLength(1)
    expect(result.findings.classes.definitions).toEqual([])
    expect(result.findings.classes.relationships).toEqual([])
  })
})

describe('Contextual template metadata', () => {
  const template = createDocument('card.html', 'html', '<article class="card"></article>')

  const first = createDocument('Card.vue', 'vue', '<template src="./card.html" />')

  const second = createDocument('Summary.vue', 'vue', '<template src="./card.html" />')

  it('uses effective contextual status instead of standalone status', async () => {
    const result = await analyzeDiscoveredProject(createDiscovery([first, template]))

    expect(result.status).toBe('complete')
    expect(result.documents.find(({ uri }) => uri === template.uri)).toMatchObject({
      status: 'complete',
      standalone: {
        adapterId: 'html',
        status: 'partial',
        effective: false,
      },
      contextualTemplates: [
        {
          adapterId: 'vue',
          importerUri: first.uri,
          status: 'complete',
          reference: {
            specifier: './card.html',
            component: { uri: first.uri },
          },
        },
      ],
    })

    expect(result.summary.documents.complete).toBe(2)
    expect(result.findings.classes.references).toHaveLength(1)
  })

  it('preserves independent interpretations of a shared template', async () => {
    const result = await analyzeDiscoveredProject(createDiscovery([first, second, template]))

    expect(result.status).toBe('complete')
    expect(result.documents.find(({ uri }) => uri === template.uri)).toMatchObject({
      status: 'complete',
      standalone: { effective: false },
      contextualTemplates: [
        {
          importerUri: first.uri,
          status: 'complete',
          reference: { component: { uri: first.uri } },
        },
        {
          importerUri: second.uri,
          status: 'complete',
          reference: { component: { uri: second.uri } },
        },
      ],
    })

    expect(result.findings.classes.references.map(({ component }) => component?.uri)).toEqual([
      first.uri,
      second.uri,
    ])
  })

  it('retains standalone interpretation when contextual analysis fails', async () => {
    const analyzer = vueAdapter.externalTemplates

    if (!analyzer) {
      throw new Error('Expected Vue external template support')
    }

    vi.spyOn(analyzer, 'analyze').mockImplementationOnce(() => {
      throw new Error('Contextual template failed')
    })

    const result = await analyzeDiscoveredProject(createDiscovery([first, template]))

    expect(result.status).toBe('partial')
    expect(result.documents.find(({ uri }) => uri === template.uri)).toMatchObject({
      status: 'partial',
      standalone: { effective: true },
      contextualTemplates: [{ status: 'failed' }],
    })

    expect(result.findings.classes.references).toHaveLength(1)
  })

  it('reports mixed contextual outcomes without restoring standalone findings', async () => {
    const analyzer = vueAdapter.externalTemplates

    if (!analyzer) {
      throw new Error('Expected Vue external template support')
    }

    vi.spyOn(analyzer, 'analyze').mockImplementationOnce(() => {
      throw new Error('Contextual template failed')
    })

    const result = await analyzeDiscoveredProject(createDiscovery([first, second, template]))

    expect(result.status).toBe('partial')
    expect(result.documents.find(({ uri }) => uri === template.uri)).toMatchObject({
      status: 'partial',
      standalone: { effective: false },
      contextualTemplates: [
        { importerUri: first.uri, status: 'failed' },
        { importerUri: second.uri, status: 'complete' },
      ],
    })

    expect(result.findings.classes.references).toHaveLength(1)
    expect(result.findings.classes.references[0]?.component?.uri).toBe(second.uri)
  })
})

describe('analyzeProject', () => {
  it('discovers and analyzes documents directly from the filesystem', async () => {
    const directory = await mkdtemp(join(tmpdir(), 'deansu-analysis-'))

    try {
      await writeFile(join(directory, 'styles.css'), '.button {}', 'utf8')

      await writeFile(
        join(directory, 'index.html'),
        createHtml('<button class="button">Example</button>'),
        'utf8',
      )

      const result = await analyzeProject(directory)

      expect(result.rootUri).toBe(pathToFileURL(directory).href)
      expect(result.status).toBe('complete')
      expect(result.summary.documents.total).toBe(2)
      expect(result.summary.classes.relationships.source).toBe(1)
    } finally {
      await rm(directory, { recursive: true, force: true })
    }
  })
})
