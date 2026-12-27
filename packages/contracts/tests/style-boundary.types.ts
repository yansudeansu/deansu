import type {
  AnalysisEvidence,
  ScopeAttributeCandidate,
  SelectorBoundary,
  SourceLocation,
  StyleBoundaryFindings,
} from '../src/index.js'
import { expectTypeOf } from 'vitest'

type InferredEvidence = Extract<AnalysisEvidence, { readonly kind: 'inferred' }>

expectTypeOf<SelectorBoundary['kind']>().toEqualTypeOf<
  'deep' | 'global' | 'slotted' | 'host' | 'host-context'
>()

expectTypeOf<SelectorBoundary['framework']>().toEqualTypeOf<string>()
expectTypeOf<SelectorBoundary['owner']>().toEqualTypeOf<SourceLocation>()
expectTypeOf<SelectorBoundary['location']>().toEqualTypeOf<SourceLocation>()
expectTypeOf<SelectorBoundary['selectorLocation']>().toEqualTypeOf<SourceLocation>()
expectTypeOf<SelectorBoundary['argumentLocation']>().toEqualTypeOf<SourceLocation | undefined>()
expectTypeOf<SelectorBoundary['evidence']>().toEqualTypeOf<InferredEvidence>()

expectTypeOf<ScopeAttributeCandidate['kind']>().toEqualTypeOf<'component' | 'slot'>()

expectTypeOf<ScopeAttributeCandidate['framework']>().toEqualTypeOf<string>()
expectTypeOf<ScopeAttributeCandidate['name']>().toEqualTypeOf<string>()
expectTypeOf<ScopeAttributeCandidate['location']>().toEqualTypeOf<SourceLocation>()
expectTypeOf<ScopeAttributeCandidate['selectorLocation']>().toEqualTypeOf<SourceLocation>()
expectTypeOf<ScopeAttributeCandidate['evidence']>().toEqualTypeOf<InferredEvidence>()

expectTypeOf<StyleBoundaryFindings['boundaries']>().toEqualTypeOf<readonly SelectorBoundary[]>()

expectTypeOf<StyleBoundaryFindings['scopeAttributes']>().toEqualTypeOf<
  readonly ScopeAttributeCandidate[]
>()
