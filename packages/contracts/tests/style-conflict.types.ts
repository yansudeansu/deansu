import { expectTypeOf } from 'vitest'

import type {
  AnalysisEvidence,
  PotentialStyleConflict,
  SelectorSubject,
  StyleCondition,
  StyleConflictCandidate,
  StyleConflictComparison,
  StyleConflictConditionOverlap,
  StyleDeclaration,
  StyleRule,
  StyleSelector,
} from '../src/index.js'

expectTypeOf<SelectorSubject['typeName']>().toEqualTypeOf<string | undefined>()
expectTypeOf<SelectorSubject['id']>().toEqualTypeOf<string | undefined>()
expectTypeOf<SelectorSubject['pseudoElement']>().toEqualTypeOf<string | null | undefined>()

expectTypeOf<StyleSelector['subject']>().toEqualTypeOf<SelectorSubject | undefined>()

expectTypeOf<StyleDeclaration['normalizedProperty']>().toEqualTypeOf<string | undefined>()

expectTypeOf<StyleCondition['mediaType']>().toEqualTypeOf<'screen' | 'print' | undefined>()

expectTypeOf<StyleConflictCandidate['selector']>().toEqualTypeOf<StyleSelector>()
expectTypeOf<StyleConflictCandidate['declaration']>().toEqualTypeOf<StyleDeclaration>()
expectTypeOf<StyleConflictCandidate['rule']>().toEqualTypeOf<StyleRule>()

expectTypeOf<StyleConflictComparison>().toEqualTypeOf<'first' | 'second' | 'equal' | 'unknown'>()

expectTypeOf<StyleConflictConditionOverlap>().toEqualTypeOf<
  'unconditional' | 'shared-conditions' | 'potentially-overlapping'
>()

expectTypeOf<PotentialStyleConflict['first']>().toEqualTypeOf<StyleConflictCandidate>()
expectTypeOf<PotentialStyleConflict['second']>().toEqualTypeOf<StyleConflictCandidate>()
expectTypeOf<PotentialStyleConflict['overlappingProperties']>().toEqualTypeOf<readonly string[]>()
expectTypeOf<PotentialStyleConflict['importance']>().toEqualTypeOf<'first' | 'second' | 'equal'>()
expectTypeOf<PotentialStyleConflict['specificity']>().toEqualTypeOf<StyleConflictComparison>()
expectTypeOf<
  PotentialStyleConflict['conditionOverlap']
>().toEqualTypeOf<StyleConflictConditionOverlap>()
expectTypeOf<PotentialStyleConflict['evidence']>().toEqualTypeOf<
  Extract<AnalysisEvidence, { readonly kind: 'inferred' }>
>()
