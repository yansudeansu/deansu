import { Buffer } from 'node:buffer'
import { constants } from 'node:fs'
import { lstat, open, type FileHandle } from 'node:fs/promises'

const readChunkBytes = 64 * 1024

export type BoundedFileResult =
  | { readonly kind: 'loaded'; readonly content: string }
  | {
      readonly kind:
        'missing' | 'not-regular-file' | 'file-changed' | 'file-too-large' | 'unreadable-file'
    }

export function validateMaxFileBytes(maxFileBytes: number): void {
  if (!Number.isSafeInteger(maxFileBytes) || maxFileBytes < 1) {
    throw new RangeError('Maximum file size must be a positive safe integer')
  }
}

async function readBoundedFile(
  handle: FileHandle,
  maxFileBytes: number,
): Promise<string | undefined> {
  const chunks: Buffer[] = []

  async function readNext(total: number): Promise<string | undefined> {
    const buffer = Buffer.alloc(Math.min(readChunkBytes, maxFileBytes - total + 1))
    const { bytesRead } = await handle.read(buffer, 0, buffer.length, null)

    if (bytesRead === 0) {
      return Buffer.concat(chunks, total).toString('utf8')
    }

    if (total + bytesRead > maxFileBytes) {
      return undefined
    }

    chunks.push(buffer.subarray(0, bytesRead))

    return readNext(total + bytesRead)
  }

  return readNext(0)
}

export async function readBoundedTextFile(
  filePath: string,
  maxFileBytes: number,
): Promise<BoundedFileResult> {
  validateMaxFileBytes(maxFileBytes)

  try {
    let entry

    try {
      entry = await lstat(filePath)
    } catch (error) {
      if (error instanceof Error && 'code' in error && error.code === 'ENOENT') {
        return { kind: 'missing' }
      }

      return { kind: 'unreadable-file' }
    }

    if (!entry.isFile()) {
      return { kind: 'not-regular-file' }
    }

    const handle = await open(
      filePath,
      constants.O_RDONLY | constants.O_NOFOLLOW | constants.O_NONBLOCK,
    )

    try {
      const metadata = await handle.stat()

      if (!metadata.isFile() || metadata.dev !== entry.dev || metadata.ino !== entry.ino) {
        return { kind: 'file-changed' }
      }

      if (metadata.size > maxFileBytes) {
        return { kind: 'file-too-large' }
      }

      const content = await readBoundedFile(handle, maxFileBytes)

      return content === undefined ? { kind: 'file-too-large' } : { kind: 'loaded', content }
    } finally {
      await handle.close()
    }
  } catch {
    return { kind: 'unreadable-file' }
  }
}
