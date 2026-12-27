import type {
  SelectorArgument,
  SelectorAttribute,
  SelectorCombinator,
  SelectorPseudo,
  SourceLocation,
  StyleSelector,
} from '@deansu/contracts'
import { expectTypeOf } from 'vitest'

expectTypeOf<SelectorArgument['text']>().toEqualTypeOf<string>()
expectTypeOf<SelectorArgument['location']>().toEqualTypeOf<SourceLocation>()

expectTypeOf<SelectorPseudo['kind']>().toEqualTypeOf<'pseudo-class' | 'pseudo-element'>()
expectTypeOf<SelectorPseudo['name']>().toEqualTypeOf<string>()
expectTypeOf<SelectorPseudo['location']>().toEqualTypeOf<SourceLocation>()
expectTypeOf<SelectorPseudo['argument']>().toEqualTypeOf<SelectorArgument | undefined>()

expectTypeOf<SelectorAttribute['name']>().toEqualTypeOf<string>()
expectTypeOf<SelectorAttribute['location']>().toEqualTypeOf<SourceLocation>()
expectTypeOf<SelectorAttribute['matcher']>().toEqualTypeOf<string | null>()
expectTypeOf<SelectorAttribute['value']>().toEqualTypeOf<string | null>()
expectTypeOf<SelectorAttribute['flags']>().toEqualTypeOf<string | null>()

expectTypeOf<StyleSelector['pseudos']>().toEqualTypeOf<readonly SelectorPseudo[] | undefined>()

expectTypeOf<StyleSelector['attributes']>().toEqualTypeOf<
  readonly SelectorAttribute[] | undefined
>()

expectTypeOf<SelectorCombinator['name']>().toEqualTypeOf<string>()
expectTypeOf<SelectorCombinator['location']>().toEqualTypeOf<SourceLocation>()

expectTypeOf<StyleSelector['combinators']>().toEqualTypeOf<
  readonly SelectorCombinator[] | undefined
>()
