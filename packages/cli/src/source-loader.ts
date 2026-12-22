import type { SourceDocument } from '@deansu/contracts'
import { Buffer } from 'node:buffer'
import { constants } from 'node:fs'
import { lstat, open, type FileHandle } from 'node:fs/promises'
import { extname } from 'node:path'
import { pathToFileURL } from 'node:url'

import type { ProjectDiscoveryDiagnostic } from './discovery-diagnostic.js'

export const defaultMaxFileBytes = 1024 * 1024

const readChunkBytes = 64 * 1024

export type SourceLanguageId = 'css' | 'html'

export type SourceLoadResult =
  | {
      readonly kind: 'loaded'
      readonly document: SourceDocument
    }
  | {
      readonly kind: 'skipped'
      readonly diagnostic: ProjectDiscoveryDiagnostic
    }

export function getSourceLanguageId(filePath: string): SourceLanguageId | undefined {
  switch (extname(filePath).toLowerCase()) {
    case '.css':
      return 'css'

    case '.html':
      return 'html'

    default:
      return undefined
  }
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

export async function loadSourceDocument(
  filePath: string,
  languageId: SourceLanguageId,
  maxFileBytes = defaultMaxFileBytes,
): Promise<SourceLoadResult> {
  validateMaxFileBytes(maxFileBytes)

  const uri = pathToFileURL(filePath).href

  function skip(code: string, message: string): SourceLoadResult {
    return {
      kind: 'skipped',
      diagnostic: {
        uri,
        code,
        message,
        severity: 'warning',
        source: 'cli',
      },
    }
  }

  function tooLarge(): SourceLoadResult {
    return skip(
      'cli-file-too-large',
      `Source file exceeds the maximum size of ${maxFileBytes} bytes`,
    )
  }

  try {
    const entry = await lstat(filePath)

    if (!entry.isFile()) {
      return skip('cli-not-regular-file', 'Source path is not a regular file')
    }

    const handle = await open(
      filePath,
      constants.O_RDONLY | constants.O_NOFOLLOW | constants.O_NONBLOCK,
    )

    try {
      const metadata = await handle.stat()

      if (!metadata.isFile() || metadata.dev !== entry.dev || metadata.ino !== entry.ino) {
        return skip('cli-file-changed', 'Source file changed before it could be read')
      }

      if (metadata.size > maxFileBytes) {
        return tooLarge()
      }

      const content = await readBoundedFile(handle, maxFileBytes)

      if (content === undefined) {
        return tooLarge()
      }

      return {
        kind: 'loaded',
        document: {
          uri,
          languageId,
          content,
        },
      }
    } finally {
      await handle.close()
    }
  } catch {
    return skip('cli-unreadable-file', 'Unable to read source file')
  }
}
