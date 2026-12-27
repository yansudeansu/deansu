import {
  createLocalResourceResolver,
  type ResourceSpecifierResolver,
  type ResourceUriNormalizer,
} from '@deansu/core'
import { URL } from 'node:url'

const normalizeFileUri: ResourceUriNormalizer = (specifier, baseUri) => {
  try {
    const uri = new URL(specifier, baseUri)

    return uri.protocol === 'file:' ? uri.href : undefined
  } catch {
    return undefined
  }
}

/**
 * Resolves relative resource specifiers within a filesystem project.
 *
 * Resolution is lexical and does not access the filesystem.
 * Resources must already be available through a document provider.
 */
export function createFilesystemResourceResolver(rootUri: string): ResourceSpecifierResolver {
  return createLocalResourceResolver({
    rootUri,
    normalizeUri: normalizeFileUri,
  })
}
