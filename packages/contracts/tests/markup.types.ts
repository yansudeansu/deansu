import { expectTypeOf } from 'vitest'

import type {
  FrameworkAnalysisResult,
  MarkupAttribute,
  MarkupElement,
  SourceLocation,
} from '../src/index.js'

type AuthoredElement = Extract<MarkupElement, { origin: 'authored' }>
type ImplicitElement = Extract<MarkupElement, { origin: 'implicit' }>

// Attributes
expectTypeOf<MarkupAttribute['name']>().toEqualTypeOf<string>()
expectTypeOf<MarkupAttribute['value']>().toEqualTypeOf<string>()
expectTypeOf<MarkupAttribute['namespace']>().toEqualTypeOf<string | undefined>()
expectTypeOf<MarkupAttribute['prefix']>().toEqualTypeOf<string | undefined>()
expectTypeOf<MarkupAttribute['location']>().toEqualTypeOf<SourceLocation | undefined>()
expectTypeOf<MarkupAttribute['nameLocation']>().toEqualTypeOf<SourceLocation | undefined>()
expectTypeOf<MarkupAttribute['valueLocation']>().toEqualTypeOf<SourceLocation | undefined>()

// Elements
expectTypeOf<MarkupElement['tagName']>().toEqualTypeOf<string>()
expectTypeOf<MarkupElement['namespace']>().toEqualTypeOf<string | undefined>()
expectTypeOf<MarkupElement['origin']>().toEqualTypeOf<'authored' | 'implicit'>()
expectTypeOf<MarkupElement['attributes']>().toEqualTypeOf<readonly MarkupAttribute[]>()
expectTypeOf<MarkupElement['children']>().toEqualTypeOf<readonly MarkupElement[]>()
expectTypeOf<MarkupElement['templateContent']>().toEqualTypeOf<
  readonly MarkupElement[] | undefined
>()

// Authored elements
expectTypeOf<AuthoredElement['location']>().toEqualTypeOf<SourceLocation>()
expectTypeOf<AuthoredElement['startTagLocation']>().toEqualTypeOf<SourceLocation | undefined>()
expectTypeOf<AuthoredElement['endTagLocation']>().toEqualTypeOf<SourceLocation | undefined>()

// Implicit elements
expectTypeOf<ImplicitElement['location']>().toEqualTypeOf<undefined>()
expectTypeOf<ImplicitElement['startTagLocation']>().toEqualTypeOf<undefined>()
expectTypeOf<ImplicitElement['endTagLocation']>().toEqualTypeOf<undefined>()

// Framework integration
expectTypeOf<FrameworkAnalysisResult['elements']>().toEqualTypeOf<
  readonly MarkupElement[] | undefined
>()
