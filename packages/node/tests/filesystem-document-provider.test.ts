import { mkdir, mkdtemp, rm, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { pathToFileURL } from 'node:url'
import { afterEach, describe, expect, it } from 'vitest'
import { createFilesystemDocumentProvider } from '../src/filesystem-document-provider.js'
import type { ProjectDiscoveryOptions } from '../src/discovery.js'

const directories: string[] = []

const options: ProjectDiscoveryOptions = {
  selectLanguageId: (relativePath) => (relativePath.endsWith('.css') ? 'css' : undefined),
}

async function createDirectory(): Promise<string> {
  const directory = await mkdtemp(join(tmpdir(), 'deansu-filesystem-provider-'))

  directories.push(directory)

  return directory
}

afterEach(async () => {
  await Promise.all(
    directories.splice(0).map((directory) => rm(directory, { recursive: true, force: true })),
  )
})

describe('createFilesystemDocumentProvider', () => {
  it('provides discovered documents by URI', async () => {
    const directory = await createDirectory()
    const filePath = join(directory, 'styles.css')
    const uri = pathToFileURL(filePath).href

    await writeFile(filePath, '.example {}', 'utf8')

    const snapshot = await createFilesystemDocumentProvider(directory, options)

    expect(snapshot.rootUri).toBe(pathToFileURL(directory).href)

    expect(snapshot.provider.get(uri)).toEqual({
      uri,
      languageId: 'css',
      content: '.example {}',
    })

    expect(snapshot.provider.list()).toEqual([snapshot.provider.get(uri)])

    expect(snapshot.diagnostics).toEqual([])
  })

  it('returns undefined for unknown document URIs', async () => {
    const directory = await createDirectory()
    const snapshot = await createFilesystemDocumentProvider(directory, options)

    expect(
      snapshot.provider.get(pathToFileURL(join(directory, 'missing.css')).href),
    ).toBeUndefined()
  })

  it('preserves deterministic document ordering', async () => {
    const directory = await createDirectory()

    await Promise.all([
      writeFile(join(directory, 'z.css'), '.last {}', 'utf8'),
      writeFile(join(directory, 'a.css'), '.first {}', 'utf8'),
    ])

    const snapshot = await createFilesystemDocumentProvider(directory, options)

    expect(snapshot.provider.list().map(({ uri }) => uri)).toEqual([
      pathToFileURL(join(directory, 'a.css')).href,
      pathToFileURL(join(directory, 'z.css')).href,
    ])
  })

  it('exposes an immutable read-only provider', async () => {
    const directory = await createDirectory()
    const filePath = join(directory, 'styles.css')

    await writeFile(filePath, '.example {}', 'utf8')

    const snapshot = await createFilesystemDocumentProvider(directory, options)
    const documents = snapshot.provider.list()

    expect(Object.isFrozen(snapshot)).toBe(true)
    expect(Object.isFrozen(snapshot.provider)).toBe(true)
    expect(Object.isFrozen(documents)).toBe(true)
    expect(Object.isFrozen(documents[0])).toBe(true)
    expect(Object.isFrozen(snapshot.diagnostics)).toBe(true)

    expect(Object.keys(snapshot.provider).sort()).toEqual(['get', 'isExcluded', 'list'])
  })

  it('preserves document identity within a snapshot', async () => {
    const directory = await createDirectory()
    const filePath = join(directory, 'styles.css')
    const uri = pathToFileURL(filePath).href

    await writeFile(filePath, '.example {}', 'utf8')

    const snapshot = await createFilesystemDocumentProvider(directory, options)

    expect(snapshot.provider.get(uri)).toBe(snapshot.provider.get(uri))
    expect(snapshot.provider.list()[0]).toBe(snapshot.provider.get(uri))
    expect(snapshot.provider.list()[0]).toBe(snapshot.provider.list()[0])
  })

  it('preserves previous snapshots when files are modified, added or removed', async () => {
    const directory = await createDirectory()
    const modified = join(directory, 'modified.css')
    const removed = join(directory, 'removed.css')
    const added = join(directory, 'added.css')

    await Promise.all([
      writeFile(modified, '.before {}', 'utf8'),
      writeFile(removed, '.removed {}', 'utf8'),
    ])

    const previous = await createFilesystemDocumentProvider(directory, options)

    await Promise.all([
      writeFile(modified, '.after {}', 'utf8'),
      rm(removed),
      writeFile(added, '.added {}', 'utf8'),
    ])

    const current = await createFilesystemDocumentProvider(directory, options)

    expect(previous.provider.get(pathToFileURL(modified).href)?.content).toBe('.before {}')
    expect(previous.provider.get(pathToFileURL(removed).href)?.content).toBe('.removed {}')
    expect(previous.provider.get(pathToFileURL(added).href)).toBeUndefined()

    expect(current.provider.get(pathToFileURL(modified).href)?.content).toBe('.after {}')
    expect(current.provider.get(pathToFileURL(removed).href)).toBeUndefined()
    expect(current.provider.get(pathToFileURL(added).href)?.content).toBe('.added {}')

    expect(previous.provider.list()).toHaveLength(2)
    expect(current.provider.list()).toHaveLength(2)
  })

  it('respects language selection and discovery exclusions', async () => {
    const directory = await createDirectory()

    await mkdir(join(directory, 'generated'))

    await Promise.all([
      writeFile(join(directory, 'styles.css'), '.example {}', 'utf8'),
      writeFile(join(directory, 'Card.vue'), '<template></template>', 'utf8'),
      writeFile(join(directory, 'generated/styles.css'), '.generated {}', 'utf8'),
    ])

    const snapshot = await createFilesystemDocumentProvider(directory, {
      ...options,
      exclude: ['generated/**'],
    })

    expect(snapshot.provider.list().map(({ uri }) => uri)).toEqual([
      pathToFileURL(join(directory, 'styles.css')).href,
    ])
  })

  it('distinguishes excluded resources from missing resources', async () => {
    const directory = await createDirectory()

    await mkdir(join(directory, 'generated'))
    await mkdir(join(directory, 'generated-other'))
    await mkdir(join(directory, 'node_modules'))

    await Promise.all([
      writeFile(join(directory, '.gitignore'), 'ignored.css\n'),
      writeFile(join(directory, 'ignored.css'), '.ignored {}'),
      writeFile(join(directory, 'excluded.css'), '.excluded {}'),
      writeFile(join(directory, 'generated/styles.css'), '.generated {}'),
      writeFile(join(directory, 'generated-other/styles.css'), '.available {}'),
      writeFile(join(directory, 'node_modules/styles.css'), '.dependency {}'),
      writeFile(join(directory, 'styles.css'), '.available {}'),
    ])

    const { provider } = await createFilesystemDocumentProvider(directory, {
      ...options,
      exclude: ['excluded.css', 'generated/**'],
    })

    const isExcluded = (name: string) =>
      provider.isExcluded?.(pathToFileURL(join(directory, name)).href)

    expect(isExcluded('ignored.css')).toBe(true)
    expect(isExcluded('excluded.css')).toBe(true)
    expect(isExcluded('generated/styles.css')).toBe(true)
    expect(isExcluded('generated/missing.css')).toBe(true)
    expect(isExcluded('node_modules/styles.css')).toBe(true)

    expect(isExcluded('generated-other/styles.css')).toBe(false)
    expect(isExcluded('styles.css')).toBe(false)
    expect(isExcluded('missing.css')).toBe(false)
  })

  it('preserves exclusion metadata across filesystem snapshots', async () => {
    const directory = await createDirectory()
    const uri = pathToFileURL(join(directory, 'styles.css')).href

    await writeFile(join(directory, 'styles.css'), '.example {}')
    await writeFile(join(directory, '.gitignore'), 'styles.css\n')

    const previous = await createFilesystemDocumentProvider(directory, options)

    await rm(join(directory, '.gitignore'))

    const current = await createFilesystemDocumentProvider(directory, options)

    expect(previous.provider.isExcluded?.(uri)).toBe(true)
    expect(previous.provider.get(uri)).toBeUndefined()

    expect(current.provider.isExcluded?.(uri)).toBe(false)
    expect(current.provider.get(uri)).toBeDefined()
  })

  it('preserves immutable discovery diagnostics alongside available documents', async () => {
    const directory = await createDirectory()

    await Promise.all([
      writeFile(join(directory, 'large.css'), '123456789', 'utf8'),
      writeFile(join(directory, 'small.css'), '.a {}', 'utf8'),
    ])

    const snapshot = await createFilesystemDocumentProvider(directory, {
      ...options,
      maxFileBytes: 8,
    })

    expect(snapshot.provider.list()).toHaveLength(1)

    expect(snapshot.diagnostics).toEqual([
      {
        uri: pathToFileURL(join(directory, 'large.css')).href,
        code: 'node-file-too-large',
        message: 'Source file exceeds the maximum size of 8 bytes',
        severity: 'warning',
        source: 'node',
      },
    ])

    expect(Object.isFrozen(snapshot.diagnostics)).toBe(true)
    expect(Object.isFrozen(snapshot.diagnostics[0])).toBe(true)
  })

  it('returns an empty provider for an unavailable project root', async () => {
    const directory = await createDirectory()
    const missing = join(directory, 'missing')

    const snapshot = await createFilesystemDocumentProvider(missing, options)

    expect(snapshot.rootUri).toBe(pathToFileURL(missing).href)
    expect(snapshot.provider.list()).toEqual([])

    expect(snapshot.diagnostics).toMatchObject([
      {
        code: 'node-unreadable-directory',
        severity: 'error',
        source: 'node',
      },
    ])
  })

  it('rejects invalid discovery configuration', async () => {
    const directory = await createDirectory()

    await expect(
      createFilesystemDocumentProvider(directory, {
        ...options,
        maxFileBytes: 0,
      }),
    ).rejects.toThrow(RangeError)
  })
})
