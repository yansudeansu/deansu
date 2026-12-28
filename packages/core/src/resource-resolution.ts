import type { DocumentProvider, SourceDocument } from '@deansu/contracts'

/**
 * Resolves an authored resource specifier to a document URI.
 *
 * Unsupported references return undefined. Implementations must not
 * acquire resources or execute application code.
 */
export type ResourceSpecifierResolver = (
  specifier: string,
  importerUri: string,
) => string | undefined

export type ResourceResolution =
  | {
      readonly kind: 'resolved'
      readonly document: SourceDocument
    }
  | {
      readonly kind: 'missing'
      readonly uri: string
    }
  | {
      readonly kind: 'excluded'
      readonly uri: string
    }
  | {
      readonly kind: 'unsupported'
    }

/**
 * Resolves a resource against documents supplied by the consumer.
 *
 * Resolution never acquires additional source documents.
 */
export function resolveResource(
  specifier: string,
  importerUri: string,
  provider: DocumentProvider,
  resolveSpecifier: ResourceSpecifierResolver,
): ResourceResolution {
  const uri = resolveSpecifier(specifier, importerUri)

  if (uri === undefined) {
    return { kind: 'unsupported' }
  }

  const document = provider.get(uri)

  if (document === undefined) {
    return {
      kind: provider.isExcluded?.(uri) ? 'excluded' : 'missing',
      uri,
    }
  }

  return { kind: 'resolved', document }
}
