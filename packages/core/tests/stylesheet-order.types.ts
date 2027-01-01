import { expectTypeOf } from 'vitest'
import {
  getProjectStylesheetOrder,
  type EmbeddedStyleAnalysis,
  type ExternalStyleAnalysis,
  type ImportedStyleAnalysis,
  type OrderedStylesheetOccurrence,
  type ProjectAnalysisResult,
  type ProjectStylesheetOrder,
  type ProjectStylesheetOrderSource,
  type StylesheetOrderLimitation,
  type StylesheetOrderStatus,
  type StylesheetRootOccurrence,
} from '../src/index.js'

// Public query
expectTypeOf<Parameters<typeof getProjectStylesheetOrder>>().toEqualTypeOf<
  [project: ProjectStylesheetOrderSource, documentUri: string]
>()
expectTypeOf<ReturnType<typeof getProjectStylesheetOrder>>().toEqualTypeOf<ProjectStylesheetOrder>()
expectTypeOf<ProjectAnalysisResult>().toExtend<ProjectStylesheetOrderSource>()

// Ordering evidence
expectTypeOf<StylesheetOrderStatus>().toEqualTypeOf<'complete' | 'incomplete' | 'unavailable'>()
expectTypeOf<ProjectStylesheetOrder['documentUri']>().toEqualTypeOf<string>()
expectTypeOf<ProjectStylesheetOrder['status']>().toEqualTypeOf<StylesheetOrderStatus>()
expectTypeOf<ProjectStylesheetOrder['limitations']>().toEqualTypeOf<
  readonly StylesheetOrderLimitation[]
>()
expectTypeOf<StylesheetOrderLimitation>().toEqualTypeOf<Readonly<StylesheetOrderLimitation>>()
expectTypeOf<ProjectStylesheetOrder['roots']>().toEqualTypeOf<readonly StylesheetRootOccurrence[]>()
expectTypeOf<ProjectStylesheetOrder['orderedStyles']>().toEqualTypeOf<
  readonly OrderedStylesheetOccurrence[]
>()
expectTypeOf<ProjectStylesheetOrder>().toEqualTypeOf<Readonly<ProjectStylesheetOrder>>()

// Authored root occurrences
type EmbeddedRoot = Extract<StylesheetRootOccurrence, { kind: 'embedded' }>
type ExternalRoot = Extract<StylesheetRootOccurrence, { kind: 'external' }>

expectTypeOf<StylesheetRootOccurrence['kind']>().toEqualTypeOf<'embedded' | 'external'>()
expectTypeOf<EmbeddedRoot['analysis']>().toEqualTypeOf<EmbeddedStyleAnalysis>()
expectTypeOf<ExternalRoot['analysis']>().toEqualTypeOf<ExternalStyleAnalysis | undefined>()
expectTypeOf<ExternalRoot['relationship']['resource']['kind']>().toEqualTypeOf<'external-style'>()
expectTypeOf<Omit<ExternalRoot, 'analysis'>>().toExtend<ExternalRoot>()
expectTypeOf<EmbeddedRoot>().toEqualTypeOf<Readonly<EmbeddedRoot>>()
expectTypeOf<ExternalRoot>().toEqualTypeOf<Readonly<ExternalRoot>>()

// Supported import expansion occurrences
type OrderedEmbedded = Extract<OrderedStylesheetOccurrence, { kind: 'embedded' }>
type OrderedExternal = Extract<OrderedStylesheetOccurrence, { kind: 'external' }>
type OrderedImported = Extract<OrderedStylesheetOccurrence, { kind: 'imported' }>

expectTypeOf<OrderedStylesheetOccurrence['kind']>().toEqualTypeOf<
  'embedded' | 'external' | 'imported'
>()
expectTypeOf<OrderedEmbedded['analysis']>().toEqualTypeOf<EmbeddedStyleAnalysis>()
expectTypeOf<OrderedExternal['analysis']>().toEqualTypeOf<ExternalStyleAnalysis>()
expectTypeOf<OrderedImported['analysis']>().toEqualTypeOf<ImportedStyleAnalysis>()
expectTypeOf<OrderedEmbedded>().toEqualTypeOf<Readonly<OrderedEmbedded>>()
expectTypeOf<OrderedExternal>().toEqualTypeOf<Readonly<OrderedExternal>>()
expectTypeOf<OrderedImported>().toEqualTypeOf<Readonly<OrderedImported>>()

// Minimal project evidence
expectTypeOf<keyof ProjectStylesheetOrderSource>().toEqualTypeOf<
  | 'effectiveDocuments'
  | 'effectiveEmbeddedStyles'
  | 'externalStyles'
  | 'importedStyles'
  | 'resourceRelationships'
>()
expectTypeOf<ProjectStylesheetOrderSource>().toEqualTypeOf<Readonly<ProjectStylesheetOrderSource>>()
