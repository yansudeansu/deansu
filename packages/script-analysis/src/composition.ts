import type { FrameworkCapabilities } from '@deansu/contracts'
import type { AnalysisDiagnostic, FrameworkAnalysisResult, SourceDocument } from '@deansu/contracts'
import { discoverScriptImportEvidence } from './import-evidence.js'
import type { ScriptImportEvidence } from './import-evidence.js'
import { parseScriptDocument } from './parser.js'
import type { ScriptParseResult } from './parser.js'

type ImportSource = Parameters<typeof discoverScriptImportEvidence>[1]

/**
 * A framework-owned interpretation of an already parsed script.
 *
 * Shared module and stylesheet imports are discovered separately.
 */
export interface ScriptInterpreter extends FrameworkCapabilities {
  readonly id: string
  readonly supportedLanguageIds: readonly SourceDocument['languageId'][]
  readonly interpret: (
    document: SourceDocument,
    parsed: ScriptParseResult,
  ) => FrameworkAnalysisResult
}

export interface ScriptInterpretation {
  readonly frameworkId: string
  readonly result: FrameworkAnalysisResult
}

export interface ScriptCompositionResult {
  readonly diagnostics: readonly AnalysisDiagnostic[]
  readonly importEvidence?: ScriptImportEvidence
  readonly interpretations: readonly ScriptInterpretation[]
}

/**
 * Shares authored script evidence without imposing framework precedence.
 */
export function composeScriptAnalysis(
  document: SourceDocument,
  source: ImportSource,
  interpreters: readonly ScriptInterpreter[],
): ScriptCompositionResult {
  const identities = new Set<string>()

  for (const interpreter of interpreters) {
    if (identities.has(interpreter.id)) {
      throw new Error(`Duplicate script interpreter: ${interpreter.id}`)
    }

    identities.add(interpreter.id)
  }

  const parsed = parseScriptDocument(document, {
    location: (start, end) => source.location(start, end),
  })

  if (!parsed.ast) {
    return {
      diagnostics: parsed.diagnostics,
      interpretations: [],
    }
  }

  const importEvidence = discoverScriptImportEvidence(parsed.ast, source)
  const interpretations: ScriptInterpretation[] = []

  for (const interpreter of interpreters) {
    if (!interpreter.supportedLanguageIds.includes(document.languageId)) {
      continue
    }

    let result: FrameworkAnalysisResult

    try {
      result = interpreter.interpret(document, parsed)

      if (result.documentUri !== document.uri) {
        throw new Error('Interpreter returned findings for a different document')
      }
    } catch (error) {
      result = {
        documentUri: document.uri,
        status: 'failed',
        classReferences: [],
        styleBlocks: [],
        diagnostics: [
          {
            code: `${interpreter.id}-analysis-failed`,
            source: interpreter.id,
            severity: 'error',
            message: error instanceof Error ? error.message : String(error),
          },
        ],
      }
    }

    interpretations.push({
      frameworkId: interpreter.id,
      result,
    })
  }

  return {
    diagnostics: parsed.diagnostics,
    importEvidence,
    interpretations,
  }
}
