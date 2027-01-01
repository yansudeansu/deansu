import { mkdtemp, rm, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'
import { describe, expect, it } from 'vitest'
import { angularAdapter } from '../../packages/adapter-angular/src/index.js'
import { createCssAdapter } from '../../packages/adapter-css/src/index.js'
import { htmlAdapter } from '../../packages/adapter-html/src/index.js'
import { reactAdapter } from '../../packages/adapter-react/src/index.js'
import {
  svelteAdapter,
  svelteSelectorArgumentPseudos,
} from '../../packages/adapter-svelte/src/index.js'
import { vueAdapter } from '../../packages/adapter-vue/src/index.js'
import { createAdapterRegistry, createProjectAnalyzer } from '../../packages/core/src/index.js'
import {
  createFilesystemDocumentProvider,
  createFilesystemResourceResolver,
  type ProjectDiscoveryOptions,
} from '../../packages/node/src/index.js'
import {
  angularFixture,
  createFixtureProjectAnalyzer,
  reactFixture,
} from './helpers/fixture-project.js'

const directory = fileURLToPath(new URL('../fixtures/projects/vue-project/', import.meta.url))

async function analyzeProject(
  projectDirectory = directory,
  options: Partial<ProjectDiscoveryOptions> = {},
) {
  const snapshot = await createFilesystemDocumentProvider(projectDirectory, {
    selectLanguageId: (relativePath) => {
      const extension = relativePath.split('.').at(-1)

      switch (extension) {
        case 'css':
        case 'html':
        case 'vue':
        case 'svelte':
        case 'scss':
          return extension
        case 'jsx':
          return 'javascriptreact'
        case 'tsx':
          return 'typescriptreact'
        case 'ts':
          return 'typescript'
        default:
          return undefined
      }
    },
    ...options,
  })

  const svelteCssAdapter = createCssAdapter({
    includeSelectorPatterns: true,
    selectorArgumentPseudos: svelteSelectorArgumentPseudos,
  })

  const analyzer = createProjectAnalyzer({
    registry: createAdapterRegistry([
      createCssAdapter({ includeSelectorPatterns: true }),
      htmlAdapter,
      reactAdapter,
      vueAdapter,
      svelteAdapter,
      angularAdapter,
    ]),
    provider: snapshot.provider,
    resolveSpecifier: createFilesystemResourceResolver(snapshot.rootUri),
    selectEmbeddedStylingAdapter(_document, block, frameworkAdapterId) {
      if (frameworkAdapterId === 'svelte' && block.languageId === 'css') {
        return svelteCssAdapter
      }
      return undefined
    },
    selectImportedStylingAdapter(_origin, _importChain, target, frameworkAdapterId) {
      if (frameworkAdapterId === 'svelte' && target.languageId === 'css') {
        return svelteCssAdapter
      }
      return undefined
    },
  })

  const update = await analyzer.analyze()

  if (update.kind !== 'updated') {
    throw new Error('Expected completed project analysis')
  }

  return { snapshot, result: update.result }
}

describe('Filesystem project orchestration', () => {
  it('analyzes a local Vue project without executing application code', async () => {
    const { snapshot, result } = await analyzeProject()

    expect(snapshot.diagnostics).toEqual([])
    expect(snapshot.provider.list()).toHaveLength(5)
    expect(result.status).toBe('complete')
    expect(result.diagnostics).toEqual([])
    expect(result.unsupportedDocuments).toEqual([])
    expect(result.documents).toHaveLength(5)
    expect(result.embeddedStyles).toHaveLength(1)
    expect(result.externalStyles).toHaveLength(1)
    expect(result.externalTemplates).toHaveLength(1)
    expect(result.importedStyles).toHaveLength(3)
  })

  it('resolves resource relationships against acquired documents', async () => {
    const { snapshot, result } = await analyzeProject()

    expect(result.resourceRelationships).toHaveLength(5)

    for (const relationship of result.resourceRelationships) {
      expect(relationship.target.kind).toBe('resolved')

      if (relationship.target.kind !== 'resolved') {
        throw new Error('Expected resolved resource')
      }

      expect(snapshot.provider.get(relationship.target.uri)).toBeDefined()
    }
  })

  it('preserves original filesystem source locations', async () => {
    const { snapshot, result } = await analyzeProject()

    const definitions = result.contextualFindings.classes.definitions
    const references = result.contextualFindings.classes.references

    expect(definitions.length).toBeGreaterThan(0)
    expect(references.length).toBeGreaterThan(0)

    for (const definition of definitions) {
      const { location, name } = definition
      const document = snapshot.provider.get(location.uri)

      expect(document).toBeDefined()
      expect(document?.content.slice(location.range.start.offset, location.range.end.offset)).toBe(
        `.${name}`,
      )
    }

    for (const reference of references) {
      if (reference.kind !== 'static') {
        continue
      }

      const { location, name } = reference
      const document = snapshot.provider.get(location.uri)

      expect(document).toBeDefined()
      expect(document?.content.slice(location.range.start.offset, location.range.end.offset)).toBe(
        name,
      )
    }
  })

  it('preserves contextual stylesheet ownership and findings', async () => {
    const { snapshot, result } = await analyzeProject()

    const ownerUri = new URL('Card.vue', pathToFileURL(directory)).href

    expect(snapshot.provider.get(ownerUri)).toBeDefined()
    expect(result.findings.styleRules).toHaveLength(4)
    expect(result.contextualFindings.styleRules).toHaveLength(7)

    const scopedRules = result.contextualFindings.styleRules.filter(({ scopes }) =>
      scopes.some(({ kind }) => kind === 'component'),
    )

    expect(scopedRules).toHaveLength(4)

    for (const rule of scopedRules) {
      expect(rule.scopes).toMatchObject([
        {
          kind: 'component',
          owner: { uri: ownerUri },
        },
      ])
    }
  })
})

describe('Filesystem project failure handling', () => {
  it('retains available findings when a referenced stylesheet is missing', async () => {
    const directory = await mkdtemp(join(tmpdir(), 'deansu-project-'))

    try {
      const stylesheet = join(directory, 'main.css')
      const missing = join(directory, 'missing.css')

      await writeFile(stylesheet, '@import "./missing.css"; .available { color: red; }', 'utf8')

      const { snapshot, result } = await analyzeProject(directory)

      expect(snapshot.diagnostics).toEqual([])
      expect(result.status).toBe('partial')
      expect(result.documents).toHaveLength(1)

      expect(result.resourceRelationships).toMatchObject([
        {
          importerUri: pathToFileURL(stylesheet).href,
          resource: { kind: 'stylesheet-import' },
          target: {
            kind: 'missing',
            uri: pathToFileURL(missing).href,
          },
        },
      ])

      expect(result.diagnostics).toMatchObject([
        {
          code: 'core-resource-missing',
          severity: 'warning',
          location: { uri: pathToFileURL(stylesheet).href },
        },
      ])

      expect(result.findings.classes.definitions.map(({ name }) => name)).toEqual(['available'])
    } finally {
      await rm(directory, { recursive: true, force: true })
    }
  })

  it.each(['gitignore', 'configuration'])(
    'distinguishes resources excluded by %s from missing resources',
    async (policy) => {
      const directory = await mkdtemp(join(tmpdir(), 'deansu-project-'))

      try {
        const stylesheet = join(directory, 'main.css')
        const excluded = join(directory, 'excluded.css')

        await Promise.all([
          writeFile(stylesheet, '@import "./excluded.css"; .available {}', 'utf8'),
          writeFile(excluded, '.excluded {}', 'utf8'),
          policy === 'gitignore'
            ? writeFile(join(directory, '.gitignore'), 'excluded.css\n', 'utf8')
            : writeFile(
                join(directory, 'deansu.config.json'),
                JSON.stringify({ discovery: { exclude: ['excluded.css'] } }),
                'utf8',
              ),
        ])

        const { snapshot, result } = await analyzeProject(directory)

        expect(snapshot.diagnostics).toEqual([])
        expect(snapshot.provider.list()).toHaveLength(1)
        expect(result.status).toBe('partial')

        expect(result.resourceRelationships).toMatchObject([
          {
            importerUri: pathToFileURL(stylesheet).href,
            resource: { kind: 'stylesheet-import' },
            target: {
              kind: 'excluded',
              uri: pathToFileURL(excluded).href,
            },
          },
        ])

        expect(result.diagnostics).toMatchObject([
          {
            code: 'core-resource-excluded',
            severity: 'warning',
            location: { uri: pathToFileURL(stylesheet).href },
          },
        ])

        expect(result.findings.classes.definitions.map(({ name }) => name)).toEqual(['available'])
      } finally {
        await rm(directory, { recursive: true, force: true })
      }
    },
  )

  it('reports excluded external component resources', async () => {
    const directory = await mkdtemp(join(tmpdir(), 'deansu-project-'))

    try {
      const component = join(directory, 'App.vue')
      const stylesheet = join(directory, 'styles.css')
      const template = join(directory, 'template.html')

      await Promise.all([
        writeFile(
          component,
          '<template src="./template.html"></template>\n<style src="./styles.css"></style>',
          'utf8',
        ),
        writeFile(stylesheet, '.excluded {}', 'utf8'),
        writeFile(template, '<div class="excluded"></div>', 'utf8'),
        writeFile(join(directory, '.gitignore'), 'styles.css\ntemplate.html\n', 'utf8'),
      ])

      const { snapshot, result } = await analyzeProject(directory)

      expect(snapshot.diagnostics).toEqual([])
      expect(snapshot.provider.list()).toHaveLength(1)
      expect(result.status).toBe('partial')
      expect(result.externalStyles).toEqual([])
      expect(result.externalTemplates).toEqual([])

      expect(result.resourceRelationships).toHaveLength(2)
      expect(result.resourceRelationships).toEqual(
        expect.arrayContaining([
          expect.objectContaining({
            importerUri: pathToFileURL(component).href,
            resource: expect.objectContaining({ kind: 'external-style' }),
            target: {
              kind: 'excluded',
              uri: pathToFileURL(stylesheet).href,
            },
          }),
          expect.objectContaining({
            importerUri: pathToFileURL(component).href,
            resource: expect.objectContaining({ kind: 'external-template' }),
            target: {
              kind: 'excluded',
              uri: pathToFileURL(template).href,
            },
          }),
        ]),
      )

      expect(result.diagnostics.map(({ code }) => code)).toEqual([
        'core-resource-excluded',
        'core-resource-excluded',
      ])
    } finally {
      await rm(directory, { recursive: true, force: true })
    }
  })

  it('preserves discovery diagnostics for resources that could not be acquired', async () => {
    const directory = await mkdtemp(join(tmpdir(), 'deansu-project-'))

    try {
      const stylesheet = join(directory, 'main.css')
      const oversized = join(directory, 'large.css')

      await Promise.all([
        writeFile(stylesheet, '@import "./large.css"; .available {}', 'utf8'),
        writeFile(oversized, '/* oversized */'.repeat(10), 'utf8'),
      ])

      const { snapshot, result } = await analyzeProject(directory, {
        maxFileBytes: 64,
      })

      expect(snapshot.provider.list()).toHaveLength(1)
      expect(snapshot.provider.get(pathToFileURL(oversized).href)).toBeUndefined()

      expect(snapshot.diagnostics).toMatchObject([
        {
          uri: pathToFileURL(oversized).href,
          code: 'node-file-too-large',
          severity: 'warning',
          source: 'node',
        },
      ])

      expect(result.status).toBe('partial')

      expect(result.resourceRelationships).toMatchObject([
        {
          target: {
            kind: 'missing',
            uri: pathToFileURL(oversized).href,
          },
        },
      ])

      expect(result.diagnostics).toMatchObject([
        {
          code: 'core-resource-missing',
          severity: 'warning',
          source: 'core',
        },
      ])

      expect(result.findings.classes.definitions.map(({ name }) => name)).toEqual(['available'])
    } finally {
      await rm(directory, { recursive: true, force: true })
    }
  })
})

describe('React filesystem project orchestration', () => {
  const reactDirectory = fileURLToPath(new URL('../fixtures/projects/react/', import.meta.url))

  it('discovers JSX, TSX and authored stylesheet documents', async () => {
    const { snapshot, result } = await analyzeProject(reactDirectory)

    expect(snapshot.diagnostics).toEqual([])
    expect(snapshot.provider.list()).toHaveLength(6)

    expect(
      snapshot.provider
        .list()
        .map(({ languageId }) => languageId)
        .sort(),
    ).toEqual(['css', 'css', 'javascriptreact', 'scss', 'typescriptreact', 'typescriptreact'])

    expect(result.status).toBe('partial')
    expect(result.documents).toHaveLength(5)

    expect(result.documents.map(({ adapterId }) => adapterId).sort()).toEqual([
      'css',
      'css',
      'react',
      'react',
      'react',
    ])

    expect(result.documents.every(({ result }) => result.status === 'complete')).toBe(true)

    expect(result.unsupportedDocuments).toHaveLength(1)
    expect(result.unsupportedDocuments[0]?.languageId).toBe('scss')

    expect(result.embeddedStyles).toEqual([])
    expect(result.externalTemplates).toEqual([])
    expect(result.importedStyles).toEqual([])
  })

  it('resolves stylesheet resources without interpreting unsupported languages', async () => {
    const { snapshot, result } = await analyzeProject(reactDirectory)

    expect(result.resourceRelationships).toHaveLength(3)
    expect(result.externalStyles).toHaveLength(2)

    const relationships = result.resourceRelationships.map(({ resource, target }) => ({
      specifier: resource.reference.specifier,
      kind: target.kind,
    }))

    expect(relationships).toEqual(
      expect.arrayContaining([
        {
          specifier: './styles/theme.css',
          kind: 'resolved',
        },
        {
          specifier: '../styles/Card.module.css',
          kind: 'resolved',
        },
        {
          specifier: './styles/tokens.scss',
          kind: 'unsupported-language',
        },
      ]),
    )

    for (const { target } of result.resourceRelationships) {
      if (target.kind !== 'resolved' && target.kind !== 'unsupported-language') {
        throw new Error('Expected an acquired stylesheet resource')
      }

      expect(snapshot.provider.get(target.uri)).toBeDefined()
    }

    expect(result.diagnostics.map(({ code }) => code).sort()).toEqual([
      'core-resource-unsupported-language',
      'core-unsupported-project-language',
    ])

    expect(
      result.externalStyles.map(({ targetUri, reference }) => ({
        filename: targetUri.split('/').at(-1),
        scopes: reference.scopes,
      })),
    ).toEqual(
      expect.arrayContaining([
        {
          filename: 'theme.css',
          scopes: [{ kind: 'global' }],
        },
        {
          filename: 'Card.module.css',
          scopes: [{ kind: 'unknown' }],
        },
      ]),
    )
  })

  it('preserves original source locations in acquired React documents', async () => {
    const { snapshot, result } = await analyzeProject(reactDirectory)

    const { components, classes, inlineStyles } = result.findings

    expect(components.declarations).toHaveLength(4)
    expect(components.references).toHaveLength(2)
    expect(classes.references).toHaveLength(15)
    expect(inlineStyles).toHaveLength(2)

    for (const declaration of components.declarations) {
      if (!declaration.nameLocation) {
        throw new Error('Expected a named component declaration')
      }

      const { uri, range } = declaration.nameLocation
      const document = snapshot.provider.get(uri)

      expect(document).toBeDefined()
      expect(document?.content.slice(range.start.offset, range.end.offset)).toBe(declaration.name)
    }

    for (const reference of classes.references) {
      const { uri, range } = reference.location
      const document = snapshot.provider.get(uri)

      expect(document).toBeDefined()
      expect(document?.content.slice(range.start.offset, range.end.offset)).toBe(
        reference.kind === 'unresolved' ? reference.expression : reference.name,
      )
    }

    for (const finding of inlineStyles) {
      const { uri, range } = finding.location
      const document = snapshot.provider.get(uri)

      expect(document).toBeDefined()
      expect(document?.content.slice(range.start.offset, range.end.offset)).toMatch(/^style=\{\{/)
    }

    for (const { resource } of result.resourceRelationships) {
      const { uri, range } = resource.reference.specifierLocation
      const document = snapshot.provider.get(uri)

      expect(document).toBeDefined()
      expect(document?.content.slice(range.start.offset, range.end.offset)).toBe(
        resource.reference.specifier,
      )
    }
  })

  it('preserves discovery findings across contextual stylesheet analysis', async () => {
    const { result } = await analyzeProject(reactDirectory)

    expect(result.contextualFindings.components).toEqual(result.findings.components)
    expect(result.contextualFindings.classes.references).toEqual(result.findings.classes.references)
    expect(result.contextualFindings.inlineStyles).toEqual(result.findings.inlineStyles)

    expect(result.findings.components.declarations.map(({ name }) => name).sort()).toEqual([
      'App',
      'CardFooter',
      'StatusBadge',
      'StatusCard',
    ])

    expect(result.contextualFindings.classes.definitions.some(({ name }) => name === 'panel')).toBe(
      false,
    )
  })
})

describe('React project provider equivalence', () => {
  it('produces equivalent document analyses and resource relationships across providers', async () => {
    const reactDirectory = fileURLToPath(new URL('../fixtures/projects/react/', import.meta.url))

    const { snapshot, result: filesystem } = await analyzeProject(reactDirectory)

    const { analyzer } = createFixtureProjectAnalyzer(reactFixture)
    const update = await analyzer.analyze()

    if (update.kind !== 'updated') {
      throw new Error('Expected completed in-memory project analysis')
    }

    const memory = update.result
    const filesystemRoot = snapshot.rootUri.endsWith('/')
      ? snapshot.rootUri
      : `${snapshot.rootUri}/`
    const memoryRoot = 'file:///tests/fixtures/projects/react/'

    function normalize(value: unknown, rootUri: string): unknown {
      if (typeof value === 'string') {
        return value.startsWith(rootUri) ? `project:///${value.slice(rootUri.length)}` : value
      }

      if (Array.isArray(value)) {
        return value.map((item) => normalize(item, rootUri))
      }

      if (typeof value === 'object' && value !== null) {
        return Object.fromEntries(
          Object.entries(value).map(([key, item]) => [key, normalize(item, rootUri)]),
        )
      }

      return value
    }

    expect(filesystem.status).toBe(memory.status)
    expect(filesystem.documents).toHaveLength(memory.documents.length)

    for (const analysis of filesystem.documents) {
      const relativePath = analysis.document.uri.slice(filesystemRoot.length)

      const counterpart = memory.documents.find(
        ({ document }) => document.uri === `${memoryRoot}${relativePath}`,
      )

      expect(analysis.document.uri.startsWith(filesystemRoot)).toBe(true)
      expect(counterpart, `Expected counterpart for ${relativePath}`).toBeDefined()

      expect(normalize(analysis, filesystemRoot)).toEqual(normalize(counterpart, memoryRoot))
    }

    expect(filesystem.resourceRelationships).toHaveLength(memory.resourceRelationships.length)

    expect(normalize(filesystem.resourceRelationships, filesystemRoot)).toEqual(
      expect.arrayContaining(
        memory.resourceRelationships.map((relationship) => normalize(relationship, memoryRoot)),
      ),
    )

    expect(filesystem.unsupportedDocuments).toHaveLength(memory.unsupportedDocuments.length)

    expect(normalize(filesystem.unsupportedDocuments, filesystemRoot)).toEqual(
      normalize(memory.unsupportedDocuments, memoryRoot),
    )

    expect(filesystem.diagnostics).toHaveLength(memory.diagnostics.length)

    expect(normalize(filesystem.diagnostics, filesystemRoot)).toEqual(
      expect.arrayContaining(
        memory.diagnostics.map((diagnostic) => normalize(diagnostic, memoryRoot)),
      ),
    )
  })
})

describe('Angular filesystem project orchestration', () => {
  const angularDirectory = fileURLToPath(new URL('../fixtures/projects/angular/', import.meta.url))

  it('discovers Angular source and resolves authored component resources', async () => {
    const { snapshot, result } = await analyzeProject(angularDirectory)

    const rootUri = snapshot.rootUri.endsWith('/') ? snapshot.rootUri : `${snapshot.rootUri}/`

    expect(snapshot.diagnostics).toEqual([])

    expect(
      snapshot.provider
        .list()
        .map(({ uri, languageId }) => ({
          path: uri.slice(rootUri.length),
          languageId,
        }))
        .sort((left, right) => left.path.localeCompare(right.path)),
    ).toEqual([
      { path: 'App.ts', languageId: 'typescript' },
      { path: 'components/StatusCard.ts', languageId: 'typescript' },
      { path: 'styles/card.css', languageId: 'css' },
      { path: 'styles/shared.css', languageId: 'css' },
      { path: 'styles/tokens.css', languageId: 'css' },
      { path: 'styles/tokens.scss', languageId: 'scss' },
      { path: 'templates/card.html', languageId: 'html' },
    ])

    expect(result.status).toBe('partial')
    expect(result.documents).toHaveLength(6)

    expect(result.documents.map(({ adapterId }) => adapterId).sort()).toEqual([
      'angular',
      'angular',
      'css',
      'css',
      'css',
      'html',
    ])

    const unsupportedUri = `${rootUri}styles/tokens.scss`
    const unsupported = snapshot.provider.get(unsupportedUri)

    expect(unsupported).toBeDefined()
    expect(result.unsupportedDocuments).toEqual([unsupported])

    expect(result.resourceRelationships).toHaveLength(9)

    expect(
      result.resourceRelationships.filter(({ target }) => target.kind === 'resolved'),
    ).toHaveLength(8)

    expect(
      result.resourceRelationships.filter(({ target }) => target.kind === 'unsupported-language'),
    ).toMatchObject([
      {
        importerUri: `${rootUri}App.ts`,
        resource: {
          kind: 'external-style',
          reference: {
            specifier: './styles/tokens.scss',
            languageId: 'scss',
          },
        },
        target: {
          kind: 'unsupported-language',
          uri: unsupportedUri,
        },
      },
    ])

    for (const { importerUri, target } of result.resourceRelationships) {
      expect(snapshot.provider.get(importerUri)).toBeDefined()

      if (target.kind !== 'resolved' && target.kind !== 'unsupported-language') {
        throw new Error('Expected acquired Angular resource')
      }

      expect(snapshot.provider.get(target.uri)).toBeDefined()
    }

    expect(result.diagnostics.map(({ code }) => code).sort()).toEqual([
      'core-resource-unsupported-language',
      'core-unsupported-project-language',
    ])

    expect(result.embeddedStyles).toHaveLength(2)
    expect(result.externalTemplates).toHaveLength(2)
    expect(result.externalStyles).toHaveLength(3)
    expect(result.importedStyles).toHaveLength(5)

    for (const { result: analysis } of [
      ...result.embeddedStyles,
      ...result.externalTemplates,
      ...result.externalStyles,
      ...result.importedStyles,
    ]) {
      expect(analysis.status).toBe('complete')
      expect(analysis.diagnostics).toEqual([])
    }

    for (const findings of [result.findings, result.contextualFindings]) {
      expect(findings.components.declarations).toHaveLength(3)
      expect(findings.classes.references).toHaveLength(19)

      expect(findings.styleRules.some(({ location }) => location.uri === unsupportedUri)).toBe(
        false,
      )

      expect(findings.classes.definitions.some(({ name }) => name === 'preprocessor-only')).toBe(
        false,
      )
    }
  })

  it('preserves original authored locations in acquired Angular documents', async () => {
    const { snapshot, result } = await analyzeProject(angularDirectory)

    const rootUri = snapshot.rootUri.endsWith('/') ? snapshot.rootUri : `${snapshot.rootUri}/`

    const appUri = `${rootUri}App.ts`
    const templateUri = `${rootUri}templates/card.html`

    function readLocation(location: {
      readonly uri: string
      readonly range: {
        readonly start: { readonly offset: number }
        readonly end: { readonly offset: number }
      }
    }): string {
      const document = snapshot.provider.get(location.uri)

      if (!document) {
        throw new Error(`Expected acquired document for ${location.uri}`)
      }

      return document.content.slice(location.range.start.offset, location.range.end.offset)
    }

    const { components, classes } = result.findings

    expect(components.declarations).toHaveLength(3)

    expect(components.declarations.map(({ name }) => name).sort()).toEqual([
      'App',
      'StatusCard',
      'StatusSummary',
    ])

    for (const declaration of components.declarations) {
      if (!declaration.nameLocation) {
        throw new Error('Expected named Angular component declaration')
      }

      expect(readLocation(declaration.nameLocation)).toBe(declaration.name)
    }

    expect(classes.references).toHaveLength(19)

    for (const reference of classes.references) {
      const { location, component } = reference

      expect(component).toBeDefined()

      expect(
        components.declarations.some(
          ({ location: owner }) =>
            owner.uri === component?.uri &&
            owner.range.start.offset === component.range.start.offset &&
            owner.range.end.offset === component.range.end.offset,
        ),
      ).toBe(true)

      if (reference.kind === 'unresolved') {
        expect(readLocation(location)).toBe(reference.expression)
      } else if (location.uri === appUri && reference.name === 'surface') {
        expect(readLocation(location)).toBe(String.raw`surf\u0061ce`)
      } else if (location.uri === templateUri && reference.name === 'card') {
        expect(readLocation(location)).toBe('c&#97;rd')
      } else {
        expect(readLocation(location)).toBe(reference.name)
      }
    }

    expect(
      classes.references.filter(
        (reference) =>
          reference.kind === 'static' &&
          reference.name === 'surface' &&
          reference.location.uri === appUri,
      ),
    ).toHaveLength(1)

    expect(
      classes.references.filter(
        (reference) =>
          reference.kind === 'static' &&
          reference.name === 'card' &&
          reference.location.uri === templateUri,
      ),
    ).toHaveLength(2)

    expect(classes.references.filter(({ kind }) => kind === 'unresolved')).toHaveLength(3)

    expect(result.contextualFindings.classes.definitions).toHaveLength(26)

    for (const definition of result.contextualFindings.classes.definitions) {
      const { name, location } = definition

      const expected =
        location.uri === appUri && name === 'dashboard' ? String.raw`.dashb\u006fard` : `.${name}`

      expect(readLocation(location)).toBe(expected)
    }

    expect(
      result.contextualFindings.classes.definitions.filter(
        ({ name, location }) => name === 'dashboard' && location.uri === appUri,
      ),
    ).toHaveLength(1)

    expect(result.embeddedStyles).toHaveLength(2)

    expect(result.embeddedStyles.map(({ block }) => readLocation(block.location))).toEqual([
      '@import "./styles/shared.css";',
      String.raw`.dashb\u006fard { color: var(--text-color); }\n.surface { padding: 1rem; }`,
    ])

    expect(result.contextualFindings.classes.references).toEqual(classes.references)
    expect(result.contextualFindings.components).toEqual(components)
  })
})

describe('Angular project provider equivalence', () => {
  it('produces equivalent project analysis across filesystem and in-memory providers', async () => {
    const angularDirectory = fileURLToPath(
      new URL('../fixtures/projects/angular/', import.meta.url),
    )

    const { snapshot, result: filesystem } = await analyzeProject(angularDirectory)

    const { analyzer, provider } = createFixtureProjectAnalyzer(angularFixture)
    const update = await analyzer.analyze()

    if (update.kind !== 'updated') {
      throw new Error('Expected completed in-memory project analysis')
    }

    const memory = update.result
    const filesystemRoot = snapshot.rootUri.endsWith('/')
      ? snapshot.rootUri
      : `${snapshot.rootUri}/`
    const memoryRoot = 'file:///tests/fixtures/projects/angular/'

    function normalize(value: unknown, rootUri: string): unknown {
      if (typeof value === 'string') {
        return value.startsWith(rootUri) ? `project:///${value.slice(rootUri.length)}` : value
      }

      if (Array.isArray(value)) {
        return value.map((item) => normalize(item, rootUri))
      }

      if (typeof value === 'object' && value !== null) {
        return Object.fromEntries(
          Object.entries(value).map(([key, item]) => [key, normalize(item, rootUri)]),
        )
      }

      return value
    }

    function expectEquivalent(label: string, actual: unknown, expected: unknown): void {
      expect(normalize(actual, filesystemRoot), label).toEqual(normalize(expected, memoryRoot))
    }

    expect(snapshot.diagnostics).toEqual([])
    expect(filesystem.status).toBe('partial')
    expect(filesystem.status).toBe(memory.status)

    const filesystemDocuments = [...snapshot.provider.list()].sort((left, right) =>
      left.uri.localeCompare(right.uri),
    )
    const memoryDocuments = [...provider.list()].sort((left, right) =>
      left.uri.localeCompare(right.uri),
    )

    expect(filesystemDocuments).toHaveLength(7)
    expect(memoryDocuments).toHaveLength(7)

    expectEquivalent('Acquired source documents', filesystemDocuments, memoryDocuments)

    const filesystemAnalyses = [...filesystem.documents].sort((left, right) =>
      left.document.uri.localeCompare(right.document.uri),
    )
    const memoryAnalyses = [...memory.documents].sort((left, right) =>
      left.document.uri.localeCompare(right.document.uri),
    )

    expect(filesystemAnalyses).toHaveLength(6)
    expect(memoryAnalyses).toHaveLength(6)

    expectEquivalent('Standalone document analyses', filesystemAnalyses, memoryAnalyses)

    expectEquivalent('Project diagnostics', filesystem.diagnostics, memory.diagnostics)

    expectEquivalent(
      'Unsupported documents',
      filesystem.unsupportedDocuments,
      memory.unsupportedDocuments,
    )

    expectEquivalent(
      'Resource relationships',
      filesystem.resourceRelationships,
      memory.resourceRelationships,
    )

    expectEquivalent(
      'Embedded stylesheet analyses',
      filesystem.embeddedStyles,
      memory.embeddedStyles,
    )

    expectEquivalent(
      'External template analyses',
      filesystem.externalTemplates,
      memory.externalTemplates,
    )

    expectEquivalent(
      'External stylesheet analyses',
      filesystem.externalStyles,
      memory.externalStyles,
    )

    expectEquivalent(
      'Imported stylesheet analyses',
      filesystem.importedStyles,
      memory.importedStyles,
    )

    expectEquivalent('Base project findings', filesystem.findings, memory.findings)

    expectEquivalent(
      'Contextual project findings',
      filesystem.contextualFindings,
      memory.contextualFindings,
    )
  })
})

describe('Svelte filesystem project orchestration', () => {
  const svelteDirectory = fileURLToPath(new URL('../fixtures/projects/svelte/', import.meta.url))

  it('discovers Svelte components and resolves stylesheet imports', async () => {
    const { snapshot, result } = await analyzeProject(svelteDirectory)

    expect(snapshot.diagnostics).toEqual([])
    expect(snapshot.provider.list()).toHaveLength(4)
    expect(
      snapshot.provider
        .list()
        .map(({ languageId }) => languageId)
        .sort(),
    ).toEqual(['css', 'css', 'svelte', 'svelte'])

    expect(result.status).toBe('partial')
    expect(result.unsupportedDocuments).toEqual([])
    expect(result.documents.map(({ adapterId }) => adapterId).sort()).toEqual([
      'css',
      'css',
      'svelte',
      'svelte',
    ])

    expect(result.embeddedStyles).toHaveLength(2)
    expect(result.importedStyles).toHaveLength(2)
    expect(result.externalStyles).toEqual([])
    expect(result.externalTemplates).toEqual([])

    expect(result.resourceRelationships).toHaveLength(2)

    for (const { target } of result.resourceRelationships) {
      expect(target.kind).toBe('resolved')

      if (target.kind !== 'resolved') {
        throw new Error('Expected resolved Svelte stylesheet import')
      }

      expect(snapshot.provider.get(target.uri)).toBeDefined()
    }

    expect(result.diagnostics).toHaveLength(2)

    const selectors = result.diagnostics.map((diagnostic) => {
      expect(diagnostic).toMatchObject({
        code: 'css-unsupported-specificity',
        severity: 'warning',
        source: 'css',
      })

      const { location } = diagnostic

      if (!location) {
        throw new Error('Expected original selector location')
      }

      const document = snapshot.provider.get(location.uri)

      expect(document).toBeDefined()
      expect(location.uri.endsWith('/App.svelte')).toBe(true)

      return document?.content.slice(location.range.start.offset, location.range.end.offset)
    })

    expect(selectors).toEqual(['.dashboard :global(.card-title)', ':global(.surface)'])
  })

  it('preserves authored locations and contextual component ownership', async () => {
    const { snapshot, result } = await analyzeProject(svelteDirectory)
    const { components, classes } = result.findings

    expect(components.declarations).toHaveLength(2)
    expect(components.references).toHaveLength(1)
    expect(classes.references).toHaveLength(10)

    for (const reference of classes.references) {
      const { location, component } = reference
      const document = snapshot.provider.get(location.uri)

      expect(document).toBeDefined()
      expect(component?.uri).toBe(location.uri)
      expect(document?.content.slice(location.range.start.offset, location.range.end.offset)).toBe(
        reference.kind === 'unresolved' ? reference.expression : reference.name,
      )
    }

    for (const definition of result.contextualFindings.classes.definitions) {
      const { location, name } = definition
      const document = snapshot.provider.get(location.uri)

      expect(document).toBeDefined()
      expect(document?.content.slice(location.range.start.offset, location.range.end.offset)).toBe(
        `.${name}`,
      )
    }

    const importedDefinitions = result.contextualFindings.classes.definitions.filter(
      ({ name }) => name === 'ready' || name === 'pending',
    )

    const app = snapshot.provider.list().find(({ uri }) => uri.endsWith('/App.svelte'))

    expect(app).toBeDefined()
    expect(importedDefinitions).toHaveLength(4)

    const globalDefinitions = importedDefinitions.filter(({ scopes }) =>
      scopes.some(({ kind }) => kind === 'global'),
    )

    const componentDefinitions = importedDefinitions.filter(({ scopes }) =>
      scopes.some(({ kind }) => kind === 'component'),
    )

    expect(globalDefinitions.map(({ name }) => name).sort()).toEqual(['pending', 'ready'])

    expect(componentDefinitions.map(({ name }) => name).sort()).toEqual(['pending', 'ready'])

    for (const definition of globalDefinitions) {
      expect(definition.scopes).toEqual([{ kind: 'global' }])
    }

    for (const definition of componentDefinitions) {
      const original = globalDefinitions.find(({ name }) => name === definition.name)

      expect(original).toBeDefined()
      expect(definition.location).toEqual(original?.location)
      expect(definition.selectorLocation).toEqual(original?.selectorLocation)

      expect(definition.scopes).toMatchObject([
        {
          kind: 'component',
          owner: { uri: app?.uri },
        },
      ])
    }

    expect(result.contextualFindings.components).toEqual(components)
    expect(result.contextualFindings.classes.references).toEqual(classes.references)
  })
})
