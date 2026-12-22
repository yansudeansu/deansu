import { expectTypeOf } from 'vitest'

import type {
  AnalysisEvidence,
  CustomPropertyContext,
  CustomPropertyDefinition,
  CustomPropertyDependency,
  CustomPropertyFallback,
  CustomPropertyFindings,
  CustomPropertyReference,
  SourceLocation,
  StyleDeclaration,
  StyleRule,
  StylingAnalysisResult,
} from '../src/index.js'

expectTypeOf<CustomPropertyContext>().toEqualTypeOf<
  Pick<
    StyleRule,
    'selectors' | 'selectorOrigin' | 'conditions' | 'scopes' | 'layers' | 'nesting' | 'location'
  >
>()

expectTypeOf<CustomPropertyDefinition['name']>().toEqualTypeOf<string>()
expectTypeOf<CustomPropertyDefinition['location']>().toEqualTypeOf<SourceLocation>()
expectTypeOf<CustomPropertyDefinition['declaration']>().toEqualTypeOf<StyleDeclaration>()
expectTypeOf<CustomPropertyDefinition['context']>().toEqualTypeOf<CustomPropertyContext>()

expectTypeOf<CustomPropertyReference['name']>().toEqualTypeOf<string>()
expectTypeOf<CustomPropertyReference['location']>().toEqualTypeOf<SourceLocation>()
expectTypeOf<CustomPropertyReference['functionLocation']>().toEqualTypeOf<SourceLocation>()
expectTypeOf<CustomPropertyReference['fallback']>().toEqualTypeOf<
  CustomPropertyFallback | undefined
>()
expectTypeOf<CustomPropertyReference['declaration']>().toEqualTypeOf<StyleDeclaration>()
expectTypeOf<CustomPropertyReference['context']>().toEqualTypeOf<CustomPropertyContext>()

expectTypeOf<CustomPropertyFallback['text']>().toEqualTypeOf<string>()
expectTypeOf<CustomPropertyFallback['location']>().toEqualTypeOf<SourceLocation>()

expectTypeOf<CustomPropertyDependency['reference']>().toEqualTypeOf<CustomPropertyReference>()
expectTypeOf<CustomPropertyDependency['definition']>().toEqualTypeOf<CustomPropertyDefinition>()
expectTypeOf<CustomPropertyDependency['evidence']>().toEqualTypeOf<
  Extract<AnalysisEvidence, { readonly kind: 'inferred' }>
>()

expectTypeOf<CustomPropertyFindings['definitions']>().toEqualTypeOf<
  readonly CustomPropertyDefinition[]
>()
expectTypeOf<CustomPropertyFindings['references']>().toEqualTypeOf<
  readonly CustomPropertyReference[]
>()

expectTypeOf<StylingAnalysisResult['customProperties']>().toEqualTypeOf<
  CustomPropertyFindings | undefined
>()
