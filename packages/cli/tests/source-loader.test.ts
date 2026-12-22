import { Buffer } from 'node:buffer'
import { mkdir, mkdtemp, rm, symlink, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { pathToFileURL } from 'node:url'
import { afterEach, describe, expect, it } from 'vitest'

import {
  defaultMaxFileBytes,
  getSourceLanguageId,
  loadSourceDocument,
  validateMaxFileBytes,
} from '../src/source-loader.js'

const directories: string[] = []

async function createDirectory(): Promise<string> {
  const directory = await mkdtemp(join(tmpdir(), 'deansu-source-loader-'))

  directories.push(directory)

  return directory
}

async function createFile(name: string, content: string): Promise<string> {
  const directory = await createDirectory()
  const filePath = join(directory, name)

  await writeFile(filePath, content, 'utf8')

  return filePath
}

afterEach(async () => {
  await Promise.all(
    directories.splice(0).map((directory) => rm(directory, { recursive: true, force: true })),
  )
})

describe('getSourceLanguageId', () => {
  it.each([
    ['styles.css', 'css'],
    ['styles.CSS', 'css'],
    ['index.html', 'html'],
    ['index.HTML', 'html'],
    ['src/components/button.css', 'css'],
  ])('recognizes %s as %s', (filePath, expected) => {
    expect(getSourceLanguageId(filePath)).toBe(expected)
  })

  it.each(['styles.scss', 'component.vue', 'index.js', 'styles.css.map', 'README'])(
    'does not recognize unsupported file %s',
    (filePath) => {
      expect(getSourceLanguageId(filePath)).toBeUndefined()
    },
  )
})

describe('validateMaxFileBytes', () => {
  it.each([1, 1024, defaultMaxFileBytes])('accepts a limit of %s bytes', (limit) => {
    expect(() => validateMaxFileBytes(limit)).not.toThrow()
  })

  it.each([0, -1, 1.5, Number.NaN, Number.POSITIVE_INFINITY, Number.MAX_SAFE_INTEGER + 1])(
    'rejects invalid limits: %s',
    (limit) => {
      expect(() => validateMaxFileBytes(limit)).toThrow(RangeError)
    },
  )
})

describe('loadSourceDocument', () => {
  it('loads a CSS source document', async () => {
    const content = '.button { color: red; }\n'
    const filePath = await createFile('styles.css', content)

    expect(await loadSourceDocument(filePath, 'css')).toEqual({
      kind: 'loaded',
      document: {
        uri: pathToFileURL(filePath).href,
        languageId: 'css',
        content,
      },
    })
  })

  it('loads an HTML source document with an encoded file URI', async () => {
    const content = '<div class="button">Example</div>'
    const filePath = await createFile('page #1.html', content)

    expect(await loadSourceDocument(filePath, 'html')).toEqual({
      kind: 'loaded',
      document: {
        uri: pathToFileURL(filePath).href,
        languageId: 'html',
        content,
      },
    })
  })

  it('preserves empty files', async () => {
    const filePath = await createFile('empty.css', '')

    expect(await loadSourceDocument(filePath, 'css')).toMatchObject({
      kind: 'loaded',
      document: { content: '' },
    })
  })

  it('preserves UTF-8 content', async () => {
    const content = '.example::before { content: "こんにちは 🎨"; }'
    const filePath = await createFile('unicode.css', content)

    expect(await loadSourceDocument(filePath, 'css')).toMatchObject({
      kind: 'loaded',
      document: { content },
    })
  })

  it('loads files spanning multiple read chunks', async () => {
    const content = '/* example */\n'.repeat(10000)
    const filePath = await createFile('large.css', content)

    expect(await loadSourceDocument(filePath, 'css')).toMatchObject({
      kind: 'loaded',
      document: { content },
    })
  })

  it('accepts a file exactly at the byte limit', async () => {
    const content = '🎨'
    const filePath = await createFile('exact.css', content)

    expect(await loadSourceDocument(filePath, 'css', Buffer.byteLength(content))).toMatchObject({
      kind: 'loaded',
      document: { content },
    })
  })

  it('rejects files exceeding the configured byte limit', async () => {
    const filePath = await createFile('oversized.css', '🎨')

    expect(await loadSourceDocument(filePath, 'css', 3)).toEqual({
      kind: 'skipped',
      diagnostic: {
        uri: pathToFileURL(filePath).href,
        code: 'cli-file-too-large',
        message: 'Source file exceeds the maximum size of 3 bytes',
        severity: 'warning',
        source: 'cli',
      },
    })
  })

  it('reports missing files without throwing', async () => {
    const directory = await createDirectory()
    const filePath = join(directory, 'missing.css')

    expect(await loadSourceDocument(filePath, 'css')).toEqual({
      kind: 'skipped',
      diagnostic: {
        uri: pathToFileURL(filePath).href,
        code: 'cli-unreadable-file',
        message: 'Unable to read source file',
        severity: 'warning',
        source: 'cli',
      },
    })
  })

  it('rejects directories', async () => {
    const directory = await createDirectory()
    const filePath = join(directory, 'directory.css')

    await mkdir(filePath)

    expect(await loadSourceDocument(filePath, 'css')).toMatchObject({
      kind: 'skipped',
      diagnostic: { code: 'cli-not-regular-file' },
    })
  })

  it('rejects symbolic links', async () => {
    const target = await createFile('target.css', '.example {}')
    const directory = await createDirectory()
    const filePath = join(directory, 'link.css')

    await symlink(target, filePath, 'file')

    expect(await loadSourceDocument(filePath, 'css')).toMatchObject({
      kind: 'skipped',
      diagnostic: { code: 'cli-not-regular-file' },
    })
  })

  it('rejects invalid size limits before loading a file', async () => {
    const filePath = await createFile('styles.css', '')

    await expect(loadSourceDocument(filePath, 'css', 0)).rejects.toThrow(RangeError)
  })
})
