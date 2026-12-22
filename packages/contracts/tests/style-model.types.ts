import { expectTypeOf } from 'vitest'

import type {
  AnalysisEvidence,
  ClassReference,
  ClassReferenceRelationship,
  SelectorSpecificity,
  SourceLocation,
  StyleDeclaration,
  StyleLayer,
  StyleNestingContext,
  StyleProvenance,
  StyleRule,
  StyleSelector,
} from '../src/index.js'

expectTypeOf<SelectorSpecificity>().toEqualTypeOf<readonly [number, number, number]>()

expectTypeOf<StyleSelector['specificity']>().toEqualTypeOf<SelectorSpecificity | undefined>()

expectTypeOf<StyleRule['selectors']>().toEqualTypeOf<readonly StyleSelector[]>()

expectTypeOf<StyleRule['declarations']>().toEqualTypeOf<readonly StyleDeclaration[]>()

expectTypeOf<StyleRule['layers']>().toEqualTypeOf<readonly StyleLayer[] | undefined>()

expectTypeOf<ClassReference['kind']>().toEqualTypeOf<'static' | 'possible' | 'unresolved'>()

expectTypeOf<ClassReferenceRelationship['reference']['kind']>().toEqualTypeOf<
  'static' | 'possible'
>()

expectTypeOf<Extract<StyleProvenance, { kind: 'generated' }>['originalLocations']>().toEqualTypeOf<
  readonly SourceLocation[]
>()

expectTypeOf<AnalysisEvidence['kind']>().toEqualTypeOf<'source' | 'inferred' | 'runtime'>()

expectTypeOf<
  Extract<AnalysisEvidence, { kind: 'runtime' }>['observationId']
>().toEqualTypeOf<string>()

expectTypeOf<StyleRule['nesting']>().toEqualTypeOf<readonly StyleNestingContext[] | undefined>()

expectTypeOf<StyleNestingContext['selectors']>().toEqualTypeOf<readonly StyleSelector[]>()

expectTypeOf<StyleNestingContext['location']>().toEqualTypeOf<SourceLocation>()

expectTypeOf<StyleRule['selectorOrigin']>().toEqualTypeOf<'authored' | 'inherited' | undefined>()
