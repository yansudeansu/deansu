import { resolveResource } from '@deansu/core'
import { mkdtemp, rm, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { pathToFileURL } from 'node:url'
import { afterEach, describe, expect, it } from 'vitest'
import { createFilesystemDocumentProvider } from '../src/filesystem-document-provider.js'
import { createFilesystemResourceResolver } from '../src/filesystem-resource-resolution.js'

const directories: string[] = []

const rootUri = 'file:///project'
const importerUri = 'file:///project/components/Card.vue'

afterEach(async () => {
  await Promise.all(
    directories.splice(0).map((directory) => rm(directory, { recursive: true, force: true })),
  )
})

describe('createFilesystemResourceResolver', () => {
  it.each([rootUri, `${rootUri}/`])('normalizes the project root %s', (root) => {
    const resolve = createFilesystemResourceResolver(root)

    expect(resolve('./card.css', importerUri)).toEqual({
      kind: 'resolved',
      uri: 'file:///project/components/card.css',
    })
  })

  it('resolves parent-relative resources within the project', () => {
    const resolve = createFilesystemResourceResolver(rootUri)

    expect(resolve('../styles/theme.css', importerUri)).toEqual({
      kind: 'resolved',
      uri: 'file:///project/styles/theme.css',
    })
  })

  it('supports encoded project directory names', () => {
    const resolve = createFilesystemResourceResolver('file:///my%20project')

    expect(resolve('./styles.css', 'file:///my%20project/Card.vue')).toEqual({
      kind: 'resolved',
      uri: 'file:///my%20project/styles.css',
    })
  })

  it('normalizes Unicode resource names', () => {
    const resolve = createFilesystemResourceResolver(rootUri)

    expect(resolve('./日本語.css', importerUri)).toEqual({
      kind: 'resolved',
      uri: 'file:///project/components/%E6%97%A5%E6%9C%AC%E8%AA%9E.css',
    })
  })

  it.each([
    'https://example.com/project/',
    'http://example.com/project/',
    'playground:///project/',
    'not-a-uri',
    'file://%',
  ])('rejects invalid or non-file project roots: %s', (root) => {
    expect(() => createFilesystemResourceResolver(root)).toThrow('Invalid project root URI')
  })

  it.each([
    'https://example.com/project/Card.vue',
    'playground:///project/Card.vue',
    'file:///other/Card.vue',
    'file:///project-other/Card.vue',
    'file://%',
  ])('rejects unsupported importer URIs: %s', (importer) => {
    const resolve = createFilesystemResourceResolver(rootUri)

    expect(resolve('./card.css', importer)).toEqual({ kind: 'unsupported' })
  })

  it.each([
    '../../outside.css',
    '../../project-other/styles.css',
    'https://example.com/styles.css',
    'file:///project/styles.css',
    '//example.com/styles.css',
    '/styles.css',
    '@styles/theme.css',
    './my%20styles.css',
  ])('rejects unsupported resource specifiers: %s', (specifier) => {
    const resolve = createFilesystemResourceResolver(rootUri)

    expect(resolve(specifier, importerUri)).toEqual({ kind: 'unsupported' })
  })

  it('resolves resources already acquired by the filesystem provider', async () => {
    const directory = await mkdtemp(join(tmpdir(), 'deansu-filesystem-resolver-'))

    directories.push(directory)

    const importer = join(directory, 'Card.vue')
    const stylesheet = join(directory, 'card.css')

    await Promise.all([
      writeFile(importer, '<style src="./card.css" />', 'utf8'),
      writeFile(stylesheet, '.card {}', 'utf8'),
    ])

    const snapshot = await createFilesystemDocumentProvider(directory, {
      selectLanguageId: (relativePath) => (relativePath.endsWith('.vue') ? 'vue' : 'css'),
    })

    const resolve = createFilesystemResourceResolver(snapshot.rootUri)

    expect(
      resolveResource('./card.css', pathToFileURL(importer).href, snapshot.provider, resolve),
    ).toEqual({
      kind: 'resolved',
      document: snapshot.provider.get(pathToFileURL(stylesheet).href),
    })
  })

  it('does not acquire files created after snapshot acquisition', async () => {
    const directory = await mkdtemp(join(tmpdir(), 'deansu-filesystem-resolver-'))

    directories.push(directory)

    const importer = join(directory, 'Card.vue')
    const stylesheet = join(directory, 'card.css')

    await writeFile(importer, '<style src="./card.css" />', 'utf8')

    const snapshot = await createFilesystemDocumentProvider(directory, {
      selectLanguageId: (relativePath) => (relativePath.endsWith('.vue') ? 'vue' : 'css'),
    })

    await writeFile(stylesheet, '.card {}', 'utf8')

    const resolve = createFilesystemResourceResolver(snapshot.rootUri)

    expect(
      resolveResource('./card.css', pathToFileURL(importer).href, snapshot.provider, resolve),
    ).toEqual({
      kind: 'missing',
      uri: pathToFileURL(stylesheet).href,
    })
  })
})
