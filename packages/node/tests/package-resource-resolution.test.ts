import { discoverProject } from '../src/discovery.js'
import { createFilesystemResourceAcquisition } from '../src/resource-acquisition.js'
import { mkdir, mkdtemp, realpath, rm, symlink, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { dirname, join } from 'node:path'
import { pathToFileURL } from 'node:url'
import { afterEach, describe, expect, it } from 'vitest'
import {
  resolvePackageRelativeResource,
  resolvePackageResource,
} from '../src/package-resource-resolution.js'

const directories: string[] = []
const specifier = '@example/styles/styles.css'

async function createProject(origin: 'workspace' | 'dependency' = 'workspace') {
  const root = await realpath(await mkdtemp(join(tmpdir(), 'deansu-package-resource-')))

  directories.push(root)

  const importer = join(root, 'apps/site/src/main.ts')
  const link = join(root, 'apps/site/node_modules/@example/styles')
  const packageRoot = join(
    root,
    origin === 'workspace'
      ? 'packages/styles'
      : 'node_modules/.pnpm/styles@1.0.0/node_modules/@example/styles',
  )
  const target = join(packageRoot, 'dist/styles.css')

  await mkdir(dirname(importer), { recursive: true })
  await mkdir(dirname(link), { recursive: true })
  await mkdir(dirname(target), { recursive: true })

  await writeFile(importer, '', 'utf8')
  await writeFile(target, '.example { color: red; }', 'utf8')
  await writeFile(
    join(packageRoot, 'package.json'),
    JSON.stringify({
      name: '@example/styles',
      exports: { './styles.css': './dist/styles.css' },
    }),
    'utf8',
  )

  await symlink(packageRoot, link, 'dir')

  return {
    root,
    packageRoot,
    target,
    importerUri: pathToFileURL(importer).href,
    targetUri: pathToFileURL(target).href,
    options: {
      workspaceRoot: root,
      resources: {
        workspace: true,
        dependencies: true,
      },
    },
  }
}

afterEach(async () => {
  await Promise.all(
    directories.splice(0).map((directory) => rm(directory, { recursive: true, force: true })),
  )
})

describe('resolvePackageResource', () => {
  it.each(['workspace', 'dependency'] as const)(
    'resolves a %s resource with canonical provenance',
    async (origin) => {
      const project = await createProject(origin)

      expect(await resolvePackageResource(specifier, project.importerUri, project.options)).toEqual(
        {
          kind: 'resolved',
          uri: project.targetUri,
          provenance: {
            origin,
            packageName: '@example/styles',
            packageRootUri: pathToFileURL(project.packageRoot).href,
          },
        },
      )
    },
  )

  it.each(['workspace', 'dependency'] as const)(
    'respects disabled %s acquisition',
    async (origin) => {
      const project = await createProject(origin)

      expect(
        await resolvePackageResource(specifier, project.importerUri, {
          ...project.options,
          resources: {
            workspace: origin !== 'workspace',
            dependencies: origin !== 'dependency',
          },
        }),
      ).toEqual({
        kind: 'excluded',
        uri: project.targetUri,
      })
    },
  )

  it('respects explicit resource exclusions', async () => {
    const project = await createProject()

    expect(
      await resolvePackageResource(specifier, project.importerUri, {
        ...project.options,
        isExcluded: (uri) => uri === project.targetUri,
      }),
    ).toEqual({
      kind: 'excluded',
      uri: project.targetUri,
    })
  })

  it('reports missing export targets', async () => {
    const project = await createProject()

    await rm(project.target)

    expect(await resolvePackageResource(specifier, project.importerUri, project.options)).toEqual({
      kind: 'missing',
    })
  })

  it('reports missing packages', async () => {
    const project = await createProject()

    expect(
      await resolvePackageResource(
        '@example/missing/styles.css',
        project.importerUri,
        project.options,
      ),
    ).toEqual({ kind: 'missing' })
  })

  it('rejects private package subpaths', async () => {
    const project = await createProject()

    expect(
      await resolvePackageResource(
        '@example/styles/dist/styles.css',
        project.importerUri,
        project.options,
      ),
    ).toEqual({ kind: 'unsupported' })
  })

  it('rejects targets escaping their package through symbolic links', async () => {
    const project = await createProject()
    const outside = join(project.root, 'outside.css')

    await writeFile(outside, '.outside {}', 'utf8')
    await rm(project.target)
    await symlink(outside, project.target)

    expect(await resolvePackageResource(specifier, project.importerUri, project.options)).toEqual({
      kind: 'unsupported',
    })
  })

  it('canonicalizes symbolic links within the package', async () => {
    const project = await createProject()
    const actual = join(project.packageRoot, 'actual.css')

    await writeFile(actual, '.actual {}', 'utf8')
    await rm(project.target)
    await symlink(actual, project.target)

    expect(
      await resolvePackageResource(specifier, project.importerUri, project.options),
    ).toMatchObject({
      kind: 'resolved',
      uri: pathToFileURL(actual).href,
    })
  })

  it('checks exclusions against canonical targets', async () => {
    const project = await createProject()
    const actual = join(project.packageRoot, 'actual.css')
    const actualUri = pathToFileURL(actual).href

    await writeFile(actual, '.actual {}', 'utf8')
    await rm(project.target)
    await symlink(actual, project.target)

    expect(
      await resolvePackageResource(specifier, project.importerUri, {
        ...project.options,
        isExcluded: (uri) => uri === actualUri,
      }),
    ).toEqual({
      kind: 'excluded',
      uri: actualUri,
    })
  })

  it.each(['.git', '.hg', '.svn', 'node_modules'])(
    'rejects symbolic links into %s',
    async (directory) => {
      const project = await createProject()
      const target = join(project.packageRoot, directory, 'styles.css')

      await mkdir(dirname(target), { recursive: true })
      await writeFile(target, '.hidden {}', 'utf8')
      await rm(project.target)
      await symlink(target, project.target)

      expect(await resolvePackageResource(specifier, project.importerUri, project.options)).toEqual(
        { kind: 'unsupported' },
      )
    },
  )

  it('rejects directory targets', async () => {
    const project = await createProject()

    await rm(project.target)
    await mkdir(project.target)

    expect(await resolvePackageResource(specifier, project.importerUri, project.options)).toEqual({
      kind: 'unsupported',
    })
  })

  it.each(['./styles.css', '../styles.css', 'https://example.com/styles.css'])(
    'rejects non-package specifier %s',
    async (reference) => {
      const project = await createProject()

      expect(await resolvePackageResource(reference, project.importerUri, project.options)).toEqual(
        { kind: 'unsupported' },
      )
    },
  )
})

describe('resolvePackageRelativeResource', () => {
  async function createRelativeProject() {
    const project = await createProject()
    const result = await resolvePackageResource(specifier, project.importerUri, project.options)

    if (result.kind !== 'resolved') {
      throw new Error('Expected resolved package resource')
    }

    return { ...project, provenance: result.provenance }
  }

  it.each(['./tokens.css', 'tokens.css'])(
    'resolves package-relative import %s',
    async (reference) => {
      const project = await createRelativeProject()
      const target = join(dirname(project.target), 'tokens.css')

      await writeFile(target, '.tokens {}', 'utf8')

      expect(
        await resolvePackageRelativeResource(
          reference,
          project.targetUri,
          project.provenance,
          project.options,
        ),
      ).toEqual({
        kind: 'resolved',
        uri: pathToFileURL(target).href,
        provenance: project.provenance,
      })
    },
  )

  it('allows parent traversal within the package', async () => {
    const project = await createRelativeProject()
    const target = join(project.packageRoot, 'tokens.css')

    await writeFile(target, '.tokens {}', 'utf8')

    expect(
      await resolvePackageRelativeResource(
        '../tokens.css',
        project.targetUri,
        project.provenance,
        project.options,
      ),
    ).toMatchObject({
      kind: 'resolved',
      uri: pathToFileURL(target).href,
    })
  })

  it('rejects traversal outside the package', async () => {
    const project = await createRelativeProject()

    expect(
      await resolvePackageRelativeResource(
        '../../outside.css',
        project.targetUri,
        project.provenance,
        project.options,
      ),
    ).toEqual({ kind: 'unsupported' })
  })

  it('reports missing relative resources', async () => {
    const project = await createRelativeProject()

    expect(
      await resolvePackageRelativeResource(
        './missing.css',
        project.targetUri,
        project.provenance,
        project.options,
      ),
    ).toEqual({ kind: 'missing' })
  })

  it('rejects relative symbolic links escaping the package', async () => {
    const project = await createRelativeProject()
    const outside = join(project.root, 'outside.css')

    await writeFile(outside, '.outside {}', 'utf8')
    await symlink(outside, join(dirname(project.target), 'linked.css'))

    expect(
      await resolvePackageRelativeResource(
        './linked.css',
        project.targetUri,
        project.provenance,
        project.options,
      ),
    ).toEqual({ kind: 'unsupported' })
  })
})

describe('package resource acquisition policies', () => {
  async function createSourceProject(origin: 'workspace' | 'dependency' = 'workspace') {
    const project = await createProject(origin)
    const target = join(project.packageRoot, 'src/styles.css')

    await mkdir(dirname(target), { recursive: true })
    await writeFile(target, '.source {}', 'utf8')
    await writeFile(
      join(project.packageRoot, 'package.json'),
      JSON.stringify({
        name: '@example/styles',
        exports: { './styles.css': './src/styles.css' },
      }),
      'utf8',
    )

    return {
      ...project,
      targetUri: pathToFileURL(target).href,
      options: {
        ...project.options,
        gitignore: {
          rootPath: project.root,
          diagnostics: [],
        },
      },
    }
  }

  it('respects Gitignore for workspace source resources', async () => {
    const project = await createSourceProject()

    await writeFile(join(project.root, '.gitignore'), '*.css\n', 'utf8')

    expect(await resolvePackageResource(specifier, project.importerUri, project.options)).toEqual({
      kind: 'excluded',
      uri: project.targetUri,
    })
  })

  it('allows workspace source resources when Gitignore is disabled', async () => {
    const project = await createSourceProject()

    await writeFile(join(project.root, '.gitignore'), '*.css\n', 'utf8')

    expect(
      await resolvePackageResource(specifier, project.importerUri, {
        workspaceRoot: project.root,
        resources: project.options.resources,
      }),
    ).toMatchObject({
      kind: 'resolved',
      uri: project.targetUri,
    })
  })

  it('allows ignored generated workspace resources', async () => {
    const project = await createProject()

    await writeFile(join(project.root, '.gitignore'), 'dist/\n', 'utf8')

    expect(
      await resolvePackageResource(specifier, project.importerUri, {
        ...project.options,
        gitignore: {
          rootPath: project.root,
          diagnostics: [],
        },
      }),
    ).toMatchObject({
      kind: 'resolved',
      uri: project.targetUri,
    })
  })

  it('allows ignored installed dependency resources', async () => {
    const project = await createSourceProject('dependency')

    await writeFile(join(project.root, '.gitignore'), 'node_modules/\n', 'utf8')

    expect(
      await resolvePackageResource(specifier, project.importerUri, project.options),
    ).toMatchObject({
      kind: 'resolved',
      uri: project.targetUri,
    })
  })

  it.each(['workspace', 'dependency'] as const)(
    'prioritizes explicit exclusions for generated %s resources',
    async (origin) => {
      const project = await createProject(origin)

      await writeFile(join(project.root, '.gitignore'), 'dist/\n', 'utf8')

      expect(
        await resolvePackageResource(specifier, project.importerUri, {
          ...project.options,
          isExcluded: (uri) => uri === project.targetUri,
          gitignore: {
            rootPath: project.root,
            diagnostics: [],
          },
        }),
      ).toEqual({
        kind: 'excluded',
        uri: project.targetUri,
      })
    },
  )
})

describe('Filesystem resource acquisition', () => {
  function selectLanguageId(path: string) {
    if (path.endsWith('.css')) {
      return 'css'
    }

    if (path.endsWith('.ts')) {
      return 'typescript'
    }

    return undefined
  }

  async function createAcquisition(
    project: Awaited<ReturnType<typeof createProject>>,
    options: Omit<Parameters<typeof discoverProject>[1], 'selectLanguageId'> = {},
  ) {
    await writeFile(join(project.root, 'pnpm-workspace.yaml'), 'packages: []', 'utf8')

    const discovery = await discoverProject(project.root, {
      ...options,
      selectLanguageId,
    })

    const acquisition = await createFilesystemResourceAcquisition({
      discovery,
      selectLanguageId,
    })

    const importer = discovery.documents.find(({ uri }) => uri === project.importerUri)

    if (!importer) {
      throw new Error('Expected discovered importer')
    }

    return { discovery, acquisition, importer }
  }

  it.each(['workspace', 'dependency'] as const)(
    'selectively acquires %s resources and their relative imports',
    async (origin) => {
      const project = await createProject(origin)
      const tokens = join(dirname(project.target), 'tokens.css')

      await writeFile(tokens, '.tokens {}', 'utf8')
      await writeFile(join(dirname(project.target), 'unused.css'), '.unused {}', 'utf8')

      const { discovery, acquisition, importer } = await createAcquisition(project)

      expect(discovery.documents).toEqual([importer])

      const result = await acquisition.acquireResource(importer, specifier)

      expect(result).toEqual({
        kind: 'acquired',
        document: {
          uri: project.targetUri,
          languageId: 'css',
          content: '.example { color: red; }',
          provenance: {
            origin,
            packageName: '@example/styles',
            packageRootUri: pathToFileURL(project.packageRoot).href,
          },
        },
      })

      if (result.kind !== 'acquired') {
        throw new Error('Expected acquired stylesheet')
      }

      expect(await acquisition.acquireResource(result.document, './tokens.css')).toEqual({
        kind: 'acquired',
        document: {
          uri: pathToFileURL(tokens).href,
          languageId: 'css',
          content: '.tokens {}',
          provenance: result.document.provenance,
        },
      })

      expect(discovery.documents).toEqual([importer])
      expect(acquisition.diagnostics).toEqual([])
    },
  )

  it.each(['workspace', 'dependency'] as const)(
    'preserves relative URL semantics within %s packages',
    async (origin) => {
      const project = await createProject(origin)
      const tokens = join(dirname(project.target), 'tokens.css')
      await writeFile(tokens, '.tokens {}', 'utf8')

      const { acquisition, importer } = await createAcquisition(project)
      const result = await acquisition.acquireResource(importer, specifier, 'module')

      if (result.kind !== 'acquired') {
        throw new Error('Expected acquired stylesheet')
      }

      expect(
        await acquisition.acquireResource(result.document, 'tokens.css', 'relative-url'),
      ).toEqual({
        kind: 'acquired',
        document: {
          uri: pathToFileURL(tokens).href,
          languageId: 'css',
          content: '.tokens {}',
          provenance: result.document.provenance,
        },
      })

      expect(await acquisition.acquireResource(result.document, specifier, 'relative-url')).toEqual(
        { kind: 'unsupported' },
      )

      expect(
        await acquisition.acquireResource(result.document, 'missing.css', 'relative-url'),
      ).toMatchObject({ kind: 'missing' })
    },
  )

  it('prevents relative URLs from falling back to unscoped packages', async () => {
    const project = await createProject('dependency')
    const vendor = join(project.packageRoot, 'node_modules/vendor')

    await mkdir(vendor, { recursive: true })
    await writeFile(
      join(vendor, 'package.json'),
      JSON.stringify({
        name: 'vendor',
        exports: { './styles.css': './styles.css' },
      }),
      'utf8',
    )
    await writeFile(join(vendor, 'styles.css'), '.vendor {}', 'utf8')

    const { acquisition, importer } = await createAcquisition(project)
    const result = await acquisition.acquireResource(importer, specifier, 'module')

    if (result.kind !== 'acquired') {
      throw new Error('Expected acquired stylesheet')
    }

    expect(
      await acquisition.acquireResource(result.document, 'vendor/styles.css', 'relative-url'),
    ).toMatchObject({ kind: 'missing' })

    expect(
      await acquisition.acquireResource(result.document, 'vendor/styles.css', 'module'),
    ).toMatchObject({
      kind: 'acquired',
      document: {
        uri: pathToFileURL(join(vendor, 'styles.css')).href,
        content: '.vendor {}',
      },
    })
  })

  it('deduplicates multiple exports targeting the same canonical file', async () => {
    const project = await createProject()

    await symlink(project.target, join(dirname(project.target), 'alias.css'))

    await writeFile(
      join(project.packageRoot, 'package.json'),
      JSON.stringify({
        name: '@example/styles',
        exports: {
          './styles.css': './dist/styles.css',
          './alias.css': './dist/alias.css',
        },
      }),
      'utf8',
    )

    const { acquisition, importer } = await createAcquisition(project)

    expect(await acquisition.acquireResource(importer, specifier)).toMatchObject({
      kind: 'acquired',
      document: { uri: project.targetUri },
    })

    expect(await acquisition.acquireResource(importer, '@example/styles/alias.css')).toEqual({
      kind: 'resolved',
      uri: project.targetUri,
    })
  })

  it('reuses an already discovered workspace document', async () => {
    const project = await createProject()
    const target = join(project.packageRoot, 'styles.css')

    await writeFile(target, '.source {}', 'utf8')
    await writeFile(
      join(project.packageRoot, 'package.json'),
      JSON.stringify({
        name: '@example/styles',
        exports: { './styles.css': './styles.css' },
      }),
      'utf8',
    )

    const { discovery, acquisition, importer } = await createAcquisition(project)
    const uri = pathToFileURL(target).href

    expect(discovery.documents.find((document) => document.uri === uri)).toEqual({
      uri,
      languageId: 'css',
      content: '.source {}',
    })

    const document = discovery.documents.find((document) => document.uri === uri)

    if (!document) {
      throw new Error('Expected discovered workspace stylesheet')
    }

    const expected = {
      kind: 'excluded',
      uri: project.targetUri,
    }

    expect(await acquisition.acquireResource(document, './dist/styles.css')).toEqual(expected)

    expect(await acquisition.acquireResource(importer, specifier)).toEqual({
      kind: 'resolved',
      uri,
    })

    expect(await acquisition.acquireResource(document, './dist/styles.css')).toEqual(expected)
  })

  it('preserves local exclusions after acquiring a package resource', async () => {
    const project = await createProject()
    const { acquisition, importer } = await createAcquisition(project)
    const localSpecifier = '../../../packages/styles/dist/styles.css'

    const expected = {
      kind: 'excluded',
      uri: project.targetUri,
    }

    expect(await acquisition.acquireResource(importer, localSpecifier)).toEqual(expected)

    expect(await acquisition.acquireResource(importer, specifier)).toMatchObject({
      kind: 'acquired',
      document: { uri: project.targetUri },
    })

    expect(await acquisition.acquireResource(importer, localSpecifier)).toEqual(expected)
  })

  it('prioritizes discovered local resources over package lookup', async () => {
    const project = await createProject()
    const target = join(project.root, 'apps/site/src/styles.css')

    await writeFile(target, '.local {}', 'utf8')

    const { acquisition, importer } = await createAcquisition(project)

    expect(await acquisition.acquireResource(importer, 'styles.css')).toEqual({
      kind: 'resolved',
      uri: pathToFileURL(target).href,
    })
  })

  it('does not fall back to package lookup for explicit relative references', async () => {
    const project = await createProject()
    const { acquisition, importer } = await createAcquisition(project)

    expect(await acquisition.acquireResource(importer, './missing.css')).toEqual({
      kind: 'resolved',
      uri: pathToFileURL(join(project.root, 'apps/site/src/missing.css')).href,
    })
  })

  it.each(['workspace', 'dependency'] as const)(
    'respects disabled %s acquisition',
    async (origin) => {
      const project = await createProject(origin)

      const { acquisition, importer } = await createAcquisition(project, {
        resources: {
          workspace: origin !== 'workspace',
          dependencies: origin !== 'dependency',
        },
      })

      expect(await acquisition.acquireResource(importer, specifier)).toEqual({
        kind: 'excluded',
        uri: project.targetUri,
      })
    },
  )

  it('preserves explicit exclusions for generated package resources', async () => {
    const project = await createProject()

    const { acquisition, importer } = await createAcquisition(project, {
      exclude: ['packages/styles/dist/**'],
    })

    expect(await acquisition.acquireResource(importer, specifier)).toEqual({
      kind: 'excluded',
      uri: project.targetUri,
    })
  })

  it('respects the configured maximum source file size', async () => {
    const project = await createProject()

    const { acquisition, importer } = await createAcquisition(project, {
      maxFileBytes: 16,
    })

    expect(await acquisition.acquireResource(importer, specifier)).toEqual({
      kind: 'missing',
      uri: project.targetUri,
    })

    expect(acquisition.diagnostics).toMatchObject([
      {
        uri: project.targetUri,
        code: 'node-file-too-large',
        severity: 'warning',
      },
    ])
  })

  it('respects explicit exclusions through workspace package aliases', async () => {
    const project = await createProject()

    const { acquisition, importer } = await createAcquisition(project, {
      exclude: ['**/node_modules/@example/styles/**'],
    })

    expect(await acquisition.acquireResource(importer, specifier)).toEqual({
      kind: 'excluded',
      uri: project.targetUri,
    })
  })

  it('preserves snapshot analysis when the project disappears after discovery', async () => {
    const project = await createProject()
    const { discovery, importer } = await createAcquisition(project)

    await rm(project.root, { recursive: true, force: true })

    const acquisition = await createFilesystemResourceAcquisition({
      discovery,
      selectLanguageId,
    })

    expect(acquisition.diagnostics).toMatchObject([
      {
        code: 'node-resource-acquisition-unavailable',
        severity: 'warning',
      },
    ])

    expect(await acquisition.acquireResource(importer, specifier)).toEqual({
      kind: 'unsupported',
    })
  })

  it('bounds package resolution attempts', async () => {
    const project = await createProject()
    const { acquisition, importer } = await createAcquisition(project)

    for (let index = 0; index < 4096; index += 1) {
      await acquisition.acquireResource(importer, specifier)
    }

    expect(await acquisition.acquireResource(importer, specifier)).toEqual({
      kind: 'unsupported',
    })

    expect(await acquisition.acquireResource(importer, specifier)).toEqual({
      kind: 'unsupported',
    })

    expect(acquisition.diagnostics).toMatchObject([
      {
        code: 'node-resource-acquisition-limit',
        severity: 'warning',
      },
    ])
  }, 30000)

  it('bounds the number of acquired documents', async () => {
    const project = await createProject()
    const exports: Record<string, string> = {}

    for (let index = 0; index < 1025; index += 1) {
      const filename = `resource-${index}.css`

      exports[`./${filename}`] = `./dist/${filename}`
      await writeFile(join(dirname(project.target), filename), '.example {}', 'utf8')
    }

    await writeFile(
      join(project.packageRoot, 'package.json'),
      JSON.stringify({ name: '@example/styles', exports }),
      'utf8',
    )

    const { acquisition, importer } = await createAcquisition(project)

    for (let index = 0; index < 1024; index += 1) {
      expect(
        await acquisition.acquireResource(importer, `@example/styles/resource-${index}.css`),
      ).toMatchObject({ kind: 'acquired' })
    }

    expect(
      await acquisition.acquireResource(importer, '@example/styles/resource-1024.css'),
    ).toEqual({ kind: 'unsupported' })

    expect(acquisition.diagnostics).toMatchObject([
      {
        code: 'node-resource-acquisition-limit',
        severity: 'warning',
      },
    ])
  }, 30000)

  it('bounds the aggregate size of acquired source documents', async () => {
    const project = await createProject()
    const exports: Record<string, string> = {}
    const content = ' '.repeat(1024 * 1024)

    for (let index = 0; index < 33; index += 1) {
      const filename = `resource-${index}.css`

      exports[`./${filename}`] = `./dist/${filename}`
      await writeFile(join(dirname(project.target), filename), content, 'utf8')
    }

    await writeFile(
      join(project.packageRoot, 'package.json'),
      JSON.stringify({ name: '@example/styles', exports }),
      'utf8',
    )

    const { acquisition, importer } = await createAcquisition(project)

    for (let index = 0; index < 32; index += 1) {
      expect(
        await acquisition.acquireResource(importer, `@example/styles/resource-${index}.css`),
      ).toMatchObject({ kind: 'acquired' })
    }

    expect(await acquisition.acquireResource(importer, '@example/styles/resource-32.css')).toEqual({
      kind: 'unsupported',
    })

    expect(acquisition.diagnostics).toMatchObject([
      {
        code: 'node-resource-acquisition-limit',
        severity: 'warning',
      },
    ])
  })
})
