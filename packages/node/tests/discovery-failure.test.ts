import { lstat, mkdir, mkdtemp, open, readdir, rm, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { dirname, join } from 'node:path'
import { pathToFileURL } from 'node:url'
import { afterEach, describe, expect, it, vi } from 'vitest'
import {
  discoverProject as discoverNodeProject,
  type ProjectDiscoveryOptions,
} from '../src/discovery.js'

vi.mock('node:fs/promises', async (importOriginal) => {
  const actual = await importOriginal<typeof import('node:fs/promises')>()

  return {
    ...actual,
    lstat: vi.fn(actual.lstat),
    open: vi.fn(actual.open),
    readdir: vi.fn(actual.readdir),
  }
})

const actualFs = await vi.importActual<typeof import('node:fs/promises')>('node:fs/promises')

function discoverProject(
  directory: string,
  options: Omit<ProjectDiscoveryOptions, 'selectLanguageId'> = {},
) {
  return discoverNodeProject(directory, {
    ...options,
    selectLanguageId: (relativePath) => {
      const path = relativePath.toLowerCase()

      if (path.endsWith('.css')) {
        return 'css'
      }

      if (path.endsWith('.html')) {
        return 'html'
      }

      return undefined
    },
  })
}

const directories: string[] = []

async function createProject(files: Readonly<Record<string, string>> = {}): Promise<string> {
  const directory = await mkdtemp(join(tmpdir(), 'deansu-discovery-failure-'))

  directories.push(directory)

  await Promise.all(
    Object.entries(files).map(async ([name, content]) => {
      const filePath = join(directory, name)

      await mkdir(dirname(filePath), { recursive: true })
      await writeFile(filePath, content, 'utf8')
    }),
  )

  return directory
}

afterEach(async () => {
  vi.mocked(lstat).mockReset()
  vi.mocked(lstat).mockImplementation(actualFs.lstat)

  await Promise.all(
    directories.splice(0).map((directory) => rm(directory, { recursive: true, force: true })),
  )
})

describe('project discovery failures', () => {
  it('reports an unreadable project root as an error', async () => {
    const directory = await createProject()

    vi.mocked(readdir).mockRejectedValueOnce(
      Object.assign(new Error('Permission denied'), { code: 'EACCES' }),
    )

    expect(await discoverProject(directory)).toMatchObject({
      documents: [],
      diagnostics: [
        {
          uri: pathToFileURL(directory).href,
          code: 'node-unreadable-directory',
          severity: 'error',
        },
      ],
    })
  })

  it('continues discovery after encountering an unreadable subdirectory', async () => {
    const directory = await createProject({
      'private/styles.css': '.private {}',
      'styles.css': '.public {}',
    })

    vi.mocked(readdir)
      .mockImplementationOnce(actualFs.readdir)
      .mockRejectedValueOnce(Object.assign(new Error('Permission denied'), { code: 'EACCES' }))

    const result = await discoverProject(directory)

    expect(result.documents.map(({ uri }) => uri)).toEqual([
      pathToFileURL(join(directory, 'styles.css')).href,
    ])

    expect(result.diagnostics).toMatchObject([
      {
        uri: pathToFileURL(join(directory, 'private')).href,
        code: 'node-unreadable-directory',
        severity: 'warning',
      },
    ])
  })

  it('handles a directory being replaced before traversal', async () => {
    const directory = await createProject({
      'nested/styles.css': '.nested {}',
      'styles.css': '.example {}',
    })

    const metadata = await actualFs.lstat(join(directory, 'styles.css'))

    vi.mocked(lstat).mockImplementation(async (filePath, options) => {
      if (filePath === join(directory, 'nested')) {
        return metadata
      }

      return actualFs.lstat(filePath, options)
    })

    const result = await discoverProject(directory)

    expect(result.documents.map(({ uri }) => uri)).toEqual([
      pathToFileURL(join(directory, 'styles.css')).href,
    ])

    expect(result.diagnostics).toMatchObject([
      {
        uri: pathToFileURL(join(directory, 'nested')).href,
        code: 'node-not-directory',
        severity: 'warning',
      },
    ])
  })

  it('continues discovery after encountering an unreadable source file', async () => {
    const directory = await createProject({
      'first.css': '.first {}',
      'second.css': '.second {}',
    })

    vi.mocked(open).mockRejectedValueOnce(
      Object.assign(new Error('Permission denied'), { code: 'EACCES' }),
    )

    const result = await discoverProject(directory)

    expect(result.documents.map(({ uri }) => uri)).toEqual([
      pathToFileURL(join(directory, 'second.css')).href,
    ])

    expect(result.diagnostics).toMatchObject([
      {
        uri: pathToFileURL(join(directory, 'first.css')).href,
        code: 'node-unreadable-file',
        severity: 'warning',
      },
    ])
  })

  it('prunes excluded directories before attempting to read them', async () => {
    const directory = await createProject({
      'node_modules/example/styles.css': '.dependency {}',
      'generated/styles.css': '.generated {}',
      'src/styles.css': '.example {}',
    })

    const result = await discoverProject(directory, {
      exclude: ['generated/**'],
    })

    expect(result.documents.map(({ uri }) => uri)).toEqual([
      pathToFileURL(join(directory, 'src/styles.css')).href,
    ])

    expect(result.diagnostics).toEqual([])

    expect(readdir).toHaveBeenCalledTimes(2)

    expect(readdir).toHaveBeenCalledWith(directory, {
      withFileTypes: true,
    })

    expect(readdir).toHaveBeenCalledWith(join(directory, 'src'), {
      withFileTypes: true,
    })
  })
})
