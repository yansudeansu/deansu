import { expectTypeOf } from 'vitest'

import type {
  FrameworkAnalysisResult,
  MarkupAttribute,
  MarkupClassEvidence,
  MarkupDynamicAttribute,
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

// Dynamic attributes
expectTypeOf<MarkupDynamicAttribute['kind']>().toEqualTypeOf<
  'expression' | 'spread' | 'dynamic-name' | 'class-toggle'
>()

type DynamicNameAttribute = Extract<MarkupDynamicAttribute, { kind: 'dynamic-name' }>

type ClassToggleAttribute = Extract<MarkupDynamicAttribute, { kind: 'class-toggle' }>

expectTypeOf<DynamicNameAttribute['nameExpression']>().toEqualTypeOf<string>()
expectTypeOf<DynamicNameAttribute['nameLocation']>().toEqualTypeOf<SourceLocation>()
expectTypeOf<ClassToggleAttribute['name']>().toEqualTypeOf<string>()
expectTypeOf<ClassToggleAttribute['expression']>().toEqualTypeOf<string>()
expectTypeOf<ClassToggleAttribute['nameLocation']>().toEqualTypeOf<SourceLocation>()
expectTypeOf<MarkupElement['dynamicAttributes']>().toEqualTypeOf<
  readonly MarkupDynamicAttribute[] | undefined
>()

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

expectTypeOf<ClassToggleAttribute['truthiness']>().toEqualTypeOf<
  'truthy' | 'falsy' | 'unknown' | undefined
>()

// Element-level class membership evidence
expectTypeOf<MarkupClassEvidence['established']>().toEqualTypeOf<readonly string[]>()
expectTypeOf<MarkupClassEvidence['possible']>().toEqualTypeOf<readonly string[]>()
expectTypeOf<MarkupClassEvidence['complete']>().toEqualTypeOf<boolean>()
expectTypeOf<MarkupElement['classEvidence']>().toEqualTypeOf<MarkupClassEvidence | undefined>()
