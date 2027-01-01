import type {
  SelectorAttributeCaseSensitivity,
  SelectorAttributeOperator,
  SelectorAttributeTest,
  SelectorCompound,
  SelectorFunctionalTest,
  SelectorStructuralTest,
  SelectorTest,
  SourceLocation,
} from '../src/index.js'
import { expectTypeOf } from 'vitest'

expectTypeOf<SelectorCompound['combinator']>().toEqualTypeOf<
  'child' | 'descendant' | 'adjacent-sibling' | 'subsequent-sibling' | null
>()

type PresenceTest = Extract<SelectorAttributeTest, { operator: null }>
type ComparisonTest = Exclude<SelectorAttributeTest, PresenceTest>

expectTypeOf<SelectorAttributeOperator>().toEqualTypeOf<'=' | '~=' | '|=' | '^=' | '$=' | '*='>()

expectTypeOf<SelectorAttributeCaseSensitivity>().toEqualTypeOf<
  'default' | 'sensitive' | 'ascii-insensitive'
>()

expectTypeOf<PresenceTest['kind']>().toEqualTypeOf<'attribute'>()
expectTypeOf<PresenceTest['name']>().toEqualTypeOf<string>()
expectTypeOf<PresenceTest['operator']>().toEqualTypeOf<null>()

expectTypeOf<ComparisonTest['operator']>().toEqualTypeOf<SelectorAttributeOperator>()
expectTypeOf<ComparisonTest['value']>().toEqualTypeOf<string>()
expectTypeOf<ComparisonTest['caseSensitivity']>().toEqualTypeOf<SelectorAttributeCaseSensitivity>()

expectTypeOf<Extract<SelectorTest, { kind: 'attribute' }>>().toEqualTypeOf<SelectorAttributeTest>()

expectTypeOf<SelectorFunctionalTest['kind']>().toEqualTypeOf<'functional'>()

expectTypeOf<SelectorFunctionalTest['name']>().toEqualTypeOf<'is' | 'where' | 'not'>()

expectTypeOf<SelectorFunctionalTest['selectors']>().toEqualTypeOf<
  readonly (readonly SelectorCompound[])[]
>()

expectTypeOf<
  Extract<SelectorTest, { kind: 'functional' }>
>().toEqualTypeOf<SelectorFunctionalTest>()

const nestedFunctionalTest = {
  kind: 'functional',
  name: 'not',
  selectors: [
    [
      {
        combinator: null,
        tests: [
          {
            kind: 'functional',
            name: 'is',
            selectors: [
              [
                {
                  combinator: null,
                  tests: [{ kind: 'class', name: 'disabled' }],
                },
              ],
              [
                {
                  combinator: null,
                  tests: [{ kind: 'class', name: 'hidden' }],
                },
              ],
            ],
          },
        ],
      },
    ],
  ],
} as const satisfies SelectorFunctionalTest

expectTypeOf(nestedFunctionalTest).toExtend<SelectorTest>()

expectTypeOf<
  Extract<SelectorTest, { kind: 'structural' }>
>().toEqualTypeOf<SelectorStructuralTest>()

expectTypeOf<SelectorTest['location']>().toEqualTypeOf<SourceLocation | undefined>()

expectTypeOf<SelectorAttributeTest['location']>().toEqualTypeOf<SourceLocation | undefined>()

expectTypeOf<SelectorFunctionalTest['location']>().toEqualTypeOf<SourceLocation | undefined>()

expectTypeOf<SelectorStructuralTest['location']>().toEqualTypeOf<SourceLocation | undefined>()

expectTypeOf<SelectorCompound['location']>().toEqualTypeOf<SourceLocation | undefined>()

expectTypeOf<SelectorCompound['combinatorLocation']>().toEqualTypeOf<SourceLocation | undefined>()
