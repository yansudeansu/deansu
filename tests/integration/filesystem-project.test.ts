import { mkdtemp, rm, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'
import { describe, expect, it } from 'vitest'
import { cssAdapter } from '../../packages/adapter-css/src/index.js'
import { htmlAdapter } from '../../packages/adapter-html/src/index.js'
import { vueAdapter } from '../../packages/adapter-vue/src/index.js'
import { createAdapterRegistry, createProjectAnalyzer } from '../../packages/core/src/index.js'
import {
  createFilesystemDocumentProvider,
  createFilesystemResourceResolver,
  type ProjectDiscoveryOptions,
} from '../../packages/node/src/index.js'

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
          return extension
        default:
          return undefined
      }
    },
    ...options,
  })

  const analyzer = createProjectAnalyzer({
    registry: createAdapterRegistry([cssAdapter, htmlAdapter, vueAdapter]),
    provider: snapshot.provider,
    resolveSpecifier: createFilesystemResourceResolver(snapshot.rootUri),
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
