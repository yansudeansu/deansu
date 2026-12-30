import type { DocumentProvider, ResourceResolutionMode, SourceDocument } from '@deansu/contracts'

export type ResourceSpecifierResolution =
  | { readonly kind: 'resolved'; readonly uri: string }
  | { readonly kind: 'missing'; readonly uri?: string }
  | { readonly kind: 'excluded'; readonly uri?: string }
  | { readonly kind: 'unsupported' }

/**
 * Resolves an authored resource specifier to a structured outcome.
 *
 * Unsupported references return an unsupported outcome. Implementations must not
 * acquire resources or execute application code.
 */
export type ResourceSpecifierResolver = (
  specifier: string,
  importerUri: string,
  mode?: ResourceResolutionMode,
) => ResourceSpecifierResolution

export type ResourceResolution =
  | {
      readonly kind: 'resolved'
      readonly document: SourceDocument
    }
  | {
      readonly kind: 'missing'
      readonly uri?: string
    }
  | {
      readonly kind: 'excluded'
      readonly uri?: string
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
  mode?: ResourceResolutionMode,
): ResourceResolution {
  const resolution =
    mode === undefined
      ? resolveSpecifier(specifier, importerUri)
      : resolveSpecifier(specifier, importerUri, mode)

  if (resolution.kind !== 'resolved') {
    return resolution
  }

  const { uri } = resolution
  const document = provider.get(uri)

  if (document === undefined) {
    return {
      kind: provider.isExcluded?.(uri) ? 'excluded' : 'missing',
      uri,
    }
  }

  return { kind: 'resolved', document }
}
