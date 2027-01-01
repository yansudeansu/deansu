import type {
  InlineStyleDeclarationInput,
  InlineStyleFinding,
  SourceDocument,
  SourceLocation,
  StyleDeclaration,
  StylingAdapter,
} from '@deansu/contracts'
import type { AdapterRegistry } from './adapter-registry.js'
import {
  createEmbeddedSourceLocationMapper,
  createMappedSourceLocationMapper,
} from './source-mapping.js'
import { snapshotDeclaration } from './style-snapshot.js'

export interface InlineStyleAnalysis {
  readonly finding: InlineStyleFinding
  readonly adapterId: string | null
  readonly declarations: readonly StyleDeclaration[]
  readonly status: 'complete' | 'incomplete' | 'unsupported' | 'failed'
}

/**
 * Checks whether a location identifies authored evidence within
 * the supplied document.
 */
function isAuthoredLocation(document: SourceDocument, location: SourceLocation): boolean {
  const { start, end } = location.range

  return (
    location.uri === document.uri &&
    Number.isInteger(start.offset) &&
    Number.isInteger(end.offset) &&
    start.offset >= 0 &&
    end.offset >= start.offset &&
    end.offset <= document.content.length
  )
}

/**
 * Interprets an individual normalized declaration input without
 * inventing a selector or treating serialized offsets as authored
 * source locations.
 */
async function interpretDeclarationInput(
  document: SourceDocument,
  input: InlineStyleDeclarationInput,
  languageId: SourceDocument['languageId'],
  adapter: StylingAdapter,
): Promise<StyleDeclaration | undefined> {
  if (
    !adapter.analyzeDeclarationList ||
    !isAuthoredLocation(document, input.location) ||
    !isAuthoredLocation(document, input.propertyLocation) ||
    !isAuthoredLocation(document, input.valueLocation)
  ) {
    return undefined
  }

  const { start, end } = input.location.range

  if (
    input.propertyLocation.range.start.offset < start.offset ||
    input.propertyLocation.range.end.offset > end.offset ||
    input.valueLocation.range.start.offset < start.offset ||
    input.valueLocation.range.end.offset > end.offset
  ) {
    return undefined
  }

  const fragment: SourceDocument = Object.freeze({
    uri: `deansu-inline-input:${encodeURIComponent(document.uri)}:${start.offset}:${end.offset}`,
    languageId,
    content: `${input.property}:${input.value};`,
  })

  const interpreted = await adapter.analyzeDeclarationList(fragment)

  if (!interpreted.complete || interpreted.declarations.length !== 1) {
    return undefined
  }

  const declaration = interpreted.declarations[0]

  if (
    !declaration ||
    declaration.property !== input.property ||
    declaration.important ||
    declaration.value !== input.value ||
    declaration.valueEvidence === 'grammar-mismatch'
  ) {
    return undefined
  }

  return snapshotDeclaration({
    ...declaration,
    important: input.important === true,
    location: input.location,
    propertyLocation: input.propertyLocation,
    valueLocation: input.valueLocation,
  })
}

export async function analyzeInlineStyle(
  document: SourceDocument,
  finding: InlineStyleFinding,
  registry: AdapterRegistry,
): Promise<InlineStyleAnalysis> {
  let adapterId: string | null = null

  function result(
    status: InlineStyleAnalysis['status'],
    declarations: readonly StyleDeclaration[] = [],
  ): InlineStyleAnalysis {
    return Object.freeze({
      finding,
      adapterId,
      status,
      declarations: Object.freeze([...declarations]),
    })
  }

  try {
    if (finding.location.uri !== document.uri || finding.element.uri !== document.uri) {
      return result('failed')
    }

    const inputs = finding.declarationInputs

    if (inputs) {
      if (finding.content) {
        return result('unsupported')
      }

      const adapter = registry.select(inputs.languageId, 'styling')

      if (!adapter?.analyzeDeclarationList) {
        return result('unsupported')
      }

      adapterId = adapter.id

      const declarations: StyleDeclaration[] = []
      let complete = inputs.complete

      for (const input of inputs.declarations) {
        const declaration = await interpretDeclarationInput(
          document,
          input,
          inputs.languageId,
          adapter,
        )

        if (!declaration) {
          complete = false
          continue
        }

        declarations.push(declaration)
      }

      return result(complete ? 'complete' : 'incomplete', declarations)
    }

    const content = finding.content

    if (!content) {
      return result(finding.entries.length === 0 ? 'complete' : 'unsupported')
    }

    const { start, end } = content.location.range
    const fragment: SourceDocument = Object.freeze({
      uri: `deansu-inline:${encodeURIComponent(document.uri)}:${start.offset}:${end.offset}`,
      languageId: content.languageId,
      content: content.mappedContent?.value ?? document.content.slice(start.offset, end.offset),
    })

    const map = content.mappedContent
      ? createMappedSourceLocationMapper(
          document,
          fragment,
          content.location,
          content.mappedContent,
        )
      : createEmbeddedSourceLocationMapper(document, fragment, content.location)

    const adapter = registry.select(content.languageId, 'styling')

    if (!adapter?.analyzeDeclarationList) {
      return result('unsupported')
    }

    adapterId = adapter.id

    const interpreted = await adapter.analyzeDeclarationList(fragment)

    const declarations = interpreted.declarations.map((declaration) =>
      snapshotDeclaration(declaration, map),
    )

    return result(
      interpreted.complete && finding.entries.length === 0 ? 'complete' : 'incomplete',
      declarations,
    )
  } catch {
    return result('failed')
  }
}

export async function analyzeInlineStyles(
  document: SourceDocument,
  findings: readonly InlineStyleFinding[],
  registry: AdapterRegistry,
): Promise<readonly InlineStyleAnalysis[]> {
  return Object.freeze(
    await Promise.all(findings.map((finding) => analyzeInlineStyle(document, finding, registry))),
  )
}
