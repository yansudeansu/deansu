import type {
  DeclarationListAnalysisResult,
  SourceDocument,
  StyleDeclaration,
} from '@deansu/contracts'
import { normalizeDeclaration } from './declaration.js'
import { defaultCssParser } from './selector-grammar.js'
import { createCssSourceReader } from './source.js'
import { hasCompleteValueTokens } from './value-token-completeness.js'

export type CssDeclarationListResult = DeclarationListAnalysisResult

/**
 * Parses authored CSS declarations without introducing a synthetic selector.
 *
 * Completeness describes the available parsing evidence, not runtime
 * applicability or computed-value validity.
 */
export function parseCssDeclarationList(document: SourceDocument): CssDeclarationListResult {
  const declarations: StyleDeclaration[] = []
  let complete = true

  try {
    const list = defaultCssParser(document.content, {
      context: 'declarationList',
      filename: document.uri,
      positions: true,
      onParseError() {
        complete = false
      },
    })

    if (list.type !== 'DeclarationList') {
      return { declarations: [], complete: false }
    }

    const source = createCssSourceReader(document)

    list.children.forEach((node) => {
      if (node.type !== 'Declaration') {
        complete = false
        return
      }

      const declaration = normalizeDeclaration(node, source)

      // CSS Tree intentionally retains custom property values as
      // raw token sequences. This alone does not indicate recovery
      // from a declaration parsing error.
      if (
        node.value.type === 'Raw' &&
        (!declaration.normalizedProperty?.startsWith('--') ||
          !hasCompleteValueTokens(declaration.value))
      ) {
        complete = false
      }

      declarations.push(declaration)
    })
  } catch {
    complete = false
  }

  return { declarations, complete }
}
