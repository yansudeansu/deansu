import { appendFile, mkdtemp, open, rm, writeFile, type FileHandle } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { loadSourceDocument } from '../src/source-loader.js'

vi.mock('node:fs/promises', async (importOriginal) => {
  const actual = await importOriginal<typeof import('node:fs/promises')>()

  return {
    ...actual,
    open: vi.fn(actual.open),
  }
})

const actualFs = await vi.importActual<typeof import('node:fs/promises')>('node:fs/promises')

const directories: string[] = []

async function createFile(content: string): Promise<string> {
  const directory = await mkdtemp(join(tmpdir(), 'deansu-source-failure-'))
  const filePath = join(directory, 'styles.css')

  directories.push(directory)

  await writeFile(filePath, content, 'utf8')

  return filePath
}

function interceptOpen(inspect: (handle: FileHandle) => Promise<void>): void {
  vi.mocked(open).mockImplementationOnce(async (path, flags, mode) => {
    const handle = await actualFs.open(path, flags, mode)

    await inspect(handle)

    return handle
  })
}

afterEach(async () => {
  await Promise.all(
    directories.splice(0).map((directory) => rm(directory, { recursive: true, force: true })),
  )
})

describe('source loading failures', () => {
  it('reports files that cannot be opened', async () => {
    const filePath = await createFile('.button {}')

    vi.mocked(open).mockRejectedValueOnce(
      Object.assign(new Error('Permission denied'), { code: 'EACCES' }),
    )

    expect(await loadSourceDocument(filePath, 'css')).toMatchObject({
      kind: 'skipped',
      diagnostic: { code: 'node-unreadable-file' },
    })
  })

  it('rejects a file that is no longer a regular file after opening', async () => {
    const filePath = await createFile('.button {}')

    interceptOpen(async (handle) => {
      const metadata = await handle.stat()

      vi.spyOn(handle, 'stat').mockResolvedValueOnce(
        Object.assign(metadata, {
          isFile: () => false,
        }),
      )
    })

    expect(await loadSourceDocument(filePath, 'css')).toMatchObject({
      kind: 'skipped',
      diagnostic: { code: 'node-file-changed' },
    })
  })

  it.each(['dev', 'ino'] as const)(
    'rejects files whose %s changes before opening',
    async (property) => {
      const filePath = await createFile('.button {}')

      interceptOpen(async (handle) => {
        const metadata = await handle.stat()

        vi.spyOn(handle, 'stat').mockResolvedValueOnce(
          Object.assign(metadata, {
            [property]: metadata[property] + 1,
          }),
        )
      })

      expect(await loadSourceDocument(filePath, 'css')).toMatchObject({
        kind: 'skipped',
        diagnostic: { code: 'node-file-changed' },
      })
    },
  )

  it('rejects files that grow beyond the byte limit after the size check', async () => {
    const filePath = await createFile('1234')

    interceptOpen(async (handle) => {
      const metadata = await handle.stat()

      vi.spyOn(handle, 'stat').mockImplementationOnce(async () => {
        await appendFile(filePath, '5678')

        return metadata
      })
    })

    expect(await loadSourceDocument(filePath, 'css', 4)).toMatchObject({
      kind: 'skipped',
      diagnostic: { code: 'node-file-too-large' },
    })
  })

  it('closes the file handle when reading fails', async () => {
    const filePath = await createFile('.button {}')
    const onClose = vi.fn()

    interceptOpen(async (handle) => {
      const close = handle.close.bind(handle)

      vi.spyOn(handle, 'read').mockRejectedValueOnce(new Error('Read failed'))

      vi.spyOn(handle, 'close').mockImplementationOnce(async () => {
        await close()

        onClose()
      })
    })

    expect(await loadSourceDocument(filePath, 'css')).toMatchObject({
      kind: 'skipped',
      diagnostic: { code: 'node-unreadable-file' },
    })

    expect(onClose).toHaveBeenCalledExactlyOnceWith()
  })
})
