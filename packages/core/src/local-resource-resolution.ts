import type { ResourceSpecifierResolver } from './resource-resolution.js'

/**
 * Normalizes a URI using the consuming environment's URI implementation.
 *
 * Invalid URIs return undefined.
 */
export type ResourceUriNormalizer = (specifier: string, baseUri: string) => string | undefined

export interface LocalResourceResolverOptions {
  readonly rootUri: string
  readonly normalizeUri: ResourceUriNormalizer
}

/**
 * Creates a resolver for relative resources within a project directory.
 *
 * This resolver does not access the filesystem or acquire resources.
 */
export function createLocalResourceResolver({
  rootUri,
  normalizeUri,
}: LocalResourceResolverOptions): ResourceSpecifierResolver {
  const directoryUri = rootUri.endsWith('/') ? rootUri : `${rootUri}/`
  const root = normalizeUri(directoryUri, directoryUri)

  if (root === undefined || !root.endsWith('/') || /[?#]/.test(root)) {
    throw new Error('Invalid project root URI')
  }

  return (specifier, importerUri) => {
    if (
      specifier.length === 0 ||
      specifier !== specifier.trim() ||
      /[\s\\:?#%]/u.test(specifier) ||
      specifier.startsWith('/') ||
      specifier.startsWith('@') ||
      specifier.startsWith('~')
    ) {
      return { kind: 'unsupported' }
    }

    const importer = normalizeUri(importerUri, root)

    if (
      importer === undefined ||
      !importer.startsWith(root) ||
      importer.endsWith('/') ||
      /[?#]/.test(importer)
    ) {
      return { kind: 'unsupported' }
    }

    const target = normalizeUri(specifier, importer)

    if (
      target === undefined ||
      !target.startsWith(root) ||
      target.endsWith('/') ||
      /[?#]/.test(target)
    ) {
      return { kind: 'unsupported' }
    }

    return { kind: 'resolved', uri: target }
  }
}
