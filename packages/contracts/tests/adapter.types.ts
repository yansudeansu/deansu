import { expectTypeOf } from 'vitest'
import type {
  AdapterAnalysisResult,
  AdapterMetadata,
  AnalysisDiagnostic,
  AnalysisStatus,
  ClassDefinition,
  ClassReference,
  DiagnosticSeverity,
  EmbeddedStyleBlock,
  ExternalStyleReference,
  FrameworkAdapter,
  FrameworkAnalysisResult,
  LanguageId,
  SourceDocument,
  SourceLocation,
  StyleRule,
  StyleScope,
  StylingAdapter,
  StylingAnalysisResult,
} from '../src/index.js'

// Language identification
expectTypeOf<LanguageId>().toEqualTypeOf<string>()
expectTypeOf<SourceDocument['languageId']>().toEqualTypeOf<LanguageId>()
expectTypeOf<AdapterMetadata['supportedLanguageIds']>().toEqualTypeOf<readonly LanguageId[]>()

// Analysis results and diagnostics
expectTypeOf<AnalysisStatus>().toEqualTypeOf<'complete' | 'partial' | 'failed'>()
expectTypeOf<DiagnosticSeverity>().toEqualTypeOf<'error' | 'warning' | 'info' | 'hint'>()
expectTypeOf<AnalysisDiagnostic['location']>().toEqualTypeOf<SourceLocation | undefined>()
expectTypeOf<AdapterAnalysisResult['diagnostics']>().toEqualTypeOf<readonly AnalysisDiagnostic[]>()

// Styling adapters
expectTypeOf<StylingAdapter['kind']>().toEqualTypeOf<'styling'>()
expectTypeOf<Parameters<StylingAdapter['analyze']>>().toEqualTypeOf<[document: SourceDocument]>()
expectTypeOf<ReturnType<StylingAdapter['analyze']>>().toEqualTypeOf<
  StylingAnalysisResult | Promise<StylingAnalysisResult>
>()
expectTypeOf<StylingAnalysisResult['rules']>().toEqualTypeOf<readonly StyleRule[]>()
expectTypeOf<StylingAnalysisResult['classDefinitions']>().toEqualTypeOf<
  readonly ClassDefinition[]
>()

// Framework adapters
expectTypeOf<FrameworkAdapter['kind']>().toEqualTypeOf<'framework'>()
expectTypeOf<Parameters<FrameworkAdapter['analyze']>>().toEqualTypeOf<[document: SourceDocument]>()
expectTypeOf<ReturnType<FrameworkAdapter['analyze']>>().toEqualTypeOf<
  FrameworkAnalysisResult | Promise<FrameworkAnalysisResult>
>()
expectTypeOf<FrameworkAnalysisResult['classReferences']>().toEqualTypeOf<
  readonly ClassReference[]
>()
expectTypeOf<FrameworkAnalysisResult['styleBlocks']>().toEqualTypeOf<
  readonly EmbeddedStyleBlock[]
>()

// Embedded stylesheets
expectTypeOf<EmbeddedStyleBlock['location']>().toEqualTypeOf<SourceLocation>()
expectTypeOf<EmbeddedStyleBlock['scopes']>().toEqualTypeOf<readonly StyleScope[]>()

// External stylesheet references
expectTypeOf<FrameworkAnalysisResult['externalStyleReferences']>().toEqualTypeOf<
  readonly ExternalStyleReference[] | undefined
>()
expectTypeOf<ExternalStyleReference['specifier']>().toEqualTypeOf<string>()
expectTypeOf<ExternalStyleReference['languageId']>().toEqualTypeOf<LanguageId | undefined>()
expectTypeOf<ExternalStyleReference['location']>().toEqualTypeOf<SourceLocation>()
expectTypeOf<ExternalStyleReference['specifierLocation']>().toEqualTypeOf<SourceLocation>()
expectTypeOf<ExternalStyleReference['scopes']>().toEqualTypeOf<readonly StyleScope[]>()
