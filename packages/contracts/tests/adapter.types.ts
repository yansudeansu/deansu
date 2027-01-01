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
  ExternalTemplateAnalysisContext,
  ExternalTemplateAnalysisResult,
  ExternalTemplateAnalyzer,
  ExternalTemplateReference,
  FrameworkAdapter,
  FrameworkAnalysisResult,
  LanguageId,
  MappedSourceContent,
  MarkupElement,
  ResourceResolutionLimitation,
  ResourceResolutionMode,
  SourceDocument,
  SourceLocation,
  StyleCondition,
  StyleRule,
  StyleScope,
  StylingAdapter,
  StylingAnalysisResult,
  StylesheetApplicability,
  StylesheetImport,
  StylesheetLimitation,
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

// Stylesheet applicability
expectTypeOf<StylesheetApplicability['conditions']>().toEqualTypeOf<readonly StyleCondition[]>()
expectTypeOf<StylesheetApplicability['limitations']>().toEqualTypeOf<
  readonly StylesheetLimitation[]
>()
expectTypeOf<StylesheetApplicability>().toEqualTypeOf<Readonly<StylesheetApplicability>>()
expectTypeOf<StylesheetLimitation['kind']>().toEqualTypeOf<
  'disabled' | 'alternate' | 'inert' | 'unsupported'
>()
expectTypeOf<StylesheetLimitation['reason']>().toEqualTypeOf<string>()
expectTypeOf<StylesheetLimitation['location']>().toEqualTypeOf<SourceLocation>()
expectTypeOf<StylesheetLimitation>().toEqualTypeOf<Readonly<StylesheetLimitation>>()

// Resource resolution semantics
expectTypeOf<ResourceResolutionMode>().toEqualTypeOf<'relative-url' | 'module'>()

// Resource resolution limitations
expectTypeOf<ResourceResolutionLimitation['reason']>().toEqualTypeOf<string>()
expectTypeOf<ResourceResolutionLimitation['location']>().toEqualTypeOf<SourceLocation>()
expectTypeOf<ResourceResolutionLimitation>().toEqualTypeOf<Readonly<ResourceResolutionLimitation>>()

// Embedded stylesheets
expectTypeOf<EmbeddedStyleBlock['resolutionLimitation']>().toEqualTypeOf<
  ResourceResolutionLimitation | undefined
>()
expectTypeOf<
  Omit<EmbeddedStyleBlock, 'applicability' | 'resolutionLimitation'>
>().toExtend<EmbeddedStyleBlock>()
expectTypeOf<EmbeddedStyleBlock['applicability']>().toEqualTypeOf<
  StylesheetApplicability | undefined
>()
expectTypeOf<EmbeddedStyleBlock>().toEqualTypeOf<Readonly<EmbeddedStyleBlock>>()
expectTypeOf<Omit<EmbeddedStyleBlock, 'applicability'>>().toExtend<EmbeddedStyleBlock>()
expectTypeOf<EmbeddedStyleBlock['location']>().toEqualTypeOf<SourceLocation>()
expectTypeOf<EmbeddedStyleBlock['mappedContent']>().toEqualTypeOf<MappedSourceContent | undefined>()
expectTypeOf<EmbeddedStyleBlock['component']>().toEqualTypeOf<SourceLocation | undefined>()
expectTypeOf<EmbeddedStyleBlock['scopes']>().toEqualTypeOf<readonly StyleScope[]>()

// External stylesheet references
expectTypeOf<ExternalStyleReference['resolutionMode']>().toEqualTypeOf<
  ResourceResolutionMode | undefined
>()
expectTypeOf<Omit<ExternalStyleReference, 'resolutionMode'>>().toExtend<ExternalStyleReference>()
expectTypeOf<ExternalStyleReference['resolutionLimitation']>().toEqualTypeOf<
  ResourceResolutionLimitation | undefined
>()
expectTypeOf<
  Omit<ExternalStyleReference, 'applicability' | 'resolutionLimitation'>
>().toExtend<ExternalStyleReference>()
expectTypeOf<ExternalStyleReference['applicability']>().toEqualTypeOf<
  StylesheetApplicability | undefined
>()
expectTypeOf<ExternalStyleReference>().toEqualTypeOf<Readonly<ExternalStyleReference>>()
expectTypeOf<Omit<ExternalStyleReference, 'applicability'>>().toExtend<ExternalStyleReference>()
expectTypeOf<FrameworkAnalysisResult['externalStyleReferences']>().toEqualTypeOf<
  readonly ExternalStyleReference[] | undefined
>()
expectTypeOf<ExternalStyleReference['specifier']>().toEqualTypeOf<string>()
expectTypeOf<ExternalStyleReference['languageId']>().toEqualTypeOf<LanguageId | undefined>()
expectTypeOf<ExternalStyleReference['location']>().toEqualTypeOf<SourceLocation>()
expectTypeOf<ExternalStyleReference['specifierLocation']>().toEqualTypeOf<SourceLocation>()
expectTypeOf<ExternalStyleReference['scopes']>().toEqualTypeOf<readonly StyleScope[]>()
expectTypeOf<ExternalStyleReference['component']>().toEqualTypeOf<SourceLocation | undefined>()

// External template references
expectTypeOf<FrameworkAnalysisResult['externalTemplateReferences']>().toEqualTypeOf<
  readonly ExternalTemplateReference[] | undefined
>()
expectTypeOf<ExternalTemplateReference['specifier']>().toEqualTypeOf<string>()
expectTypeOf<ExternalTemplateReference['languageId']>().toEqualTypeOf<LanguageId | undefined>()
expectTypeOf<ExternalTemplateReference['location']>().toEqualTypeOf<SourceLocation>()
expectTypeOf<ExternalTemplateReference['specifierLocation']>().toEqualTypeOf<SourceLocation>()
expectTypeOf<ExternalTemplateReference['component']>().toEqualTypeOf<SourceLocation>()
expectTypeOf<ExternalTemplateReference>().toEqualTypeOf<Readonly<ExternalTemplateReference>>()

// External template analysis
expectTypeOf<ExternalTemplateAnalysisContext['importer']>().toEqualTypeOf<SourceDocument>()
expectTypeOf<ExternalTemplateAnalysisContext>().toEqualTypeOf<
  Readonly<ExternalTemplateAnalysisContext>
>()
expectTypeOf<
  (document: SourceDocument, reference: ExternalTemplateReference) => ExternalTemplateAnalysisResult
>().toExtend<ExternalTemplateAnalyzer['analyze']>()
expectTypeOf<FrameworkAdapter['externalTemplates']>().toEqualTypeOf<
  ExternalTemplateAnalyzer | undefined
>()
expectTypeOf<ExternalTemplateAnalyzer['supportedLanguageIds']>().toEqualTypeOf<
  readonly LanguageId[]
>()
type ExternalTemplateAnalysisParameters = Parameters<ExternalTemplateAnalyzer['analyze']>

expectTypeOf<ExternalTemplateAnalysisParameters[0]>().toEqualTypeOf<SourceDocument>()
expectTypeOf<ExternalTemplateAnalysisParameters[1]>().toEqualTypeOf<ExternalTemplateReference>()
expectTypeOf<ExternalTemplateAnalysisParameters[2]>().toEqualTypeOf<
  ExternalTemplateAnalysisContext | undefined
>()
expectTypeOf<ExternalTemplateAnalysisParameters['length']>().toEqualTypeOf<2 | 3>()
expectTypeOf<
  [SourceDocument, ExternalTemplateReference]
>().toExtend<ExternalTemplateAnalysisParameters>()
expectTypeOf<
  [SourceDocument, ExternalTemplateReference, ExternalTemplateAnalysisContext]
>().toExtend<ExternalTemplateAnalysisParameters>()
expectTypeOf<ReturnType<ExternalTemplateAnalyzer['analyze']>>().toEqualTypeOf<
  ExternalTemplateAnalysisResult | Promise<ExternalTemplateAnalysisResult>
>()
expectTypeOf<ExternalTemplateAnalysisResult['classReferences']>().toEqualTypeOf<
  readonly ClassReference[]
>()
expectTypeOf<ExternalTemplateAnalysisResult['elements']>().toEqualTypeOf<
  readonly MarkupElement[] | undefined
>()
expectTypeOf<ExternalTemplateAnalysisResult>().toExtend<AdapterAnalysisResult>()

// Stylesheet imports
expectTypeOf<StylingAnalysisResult['imports']>().toEqualTypeOf<
  readonly StylesheetImport[] | undefined
>()
