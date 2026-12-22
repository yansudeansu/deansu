import type {
  AnalysisStatus,
  FrameworkAnalysisResult,
  SourceDocument,
  SourceLocation,
  StylingAnalysisResult,
} from '@deansu/contracts'

function createLocation(document: SourceDocument): SourceLocation {
  return {
    uri: document.uri,
    range: {
      start: { line: 0, column: 0, offset: 0 },
      end: {
        line: 0,
        column: document.content.length,
        offset: document.content.length,
      },
    },
  }
}

export function createStylingResult(
  document: SourceDocument,
  status: AnalysisStatus = 'complete',
  includeCustomProperties = true,
): StylingAnalysisResult {
  const name = document.content
  const location = createLocation(document)
  const provenance = { kind: 'authored' } as const

  const selector = {
    text: `.${name}`,
    location,
    specificity: [0, 1, 0] as const,
    subject: { pseudoElement: null },
    provenance,
  }

  const declaration = {
    property: `--${name}`,
    value: `var(--${name}-dependency)`,
    important: false,
    location,
    provenance,
  }

  const context = {
    selectors: [selector],
    conditions: [],
    scopes: [{ kind: 'global' as const }],
    location,
  }

  return {
    documentUri: document.uri,
    status,
    diagnostics: [],
    rules: [
      {
        ...context,
        declarations: [declaration],
        provenance,
      },
    ],
    classDefinitions: [
      {
        name,
        location,
        selectorLocation: location,
        scopes: context.scopes,
        provenance,
      },
    ],
    ...(includeCustomProperties
      ? {
          customProperties: {
            definitions: [
              {
                name: `--${name}`,
                location,
                declaration,
                context,
              },
            ],
            references: [
              {
                name: `--${name}-dependency`,
                location,
                functionLocation: location,
                declaration,
                context,
              },
            ],
          },
        }
      : {}),
  }
}

export function createFrameworkResult(
  document: SourceDocument,
  status: AnalysisStatus = 'complete',
): FrameworkAnalysisResult {
  return {
    documentUri: document.uri,
    status,
    diagnostics: [],
    classReferences: [
      {
        kind: 'static',
        name: document.content,
        location: createLocation(document),
      },
    ],
    styleBlocks: [],
  }
}
