import { expectTypeOf } from 'vitest'
import type { DocumentProvider, SourceDocument } from '../src/index.js'

expectTypeOf<keyof DocumentProvider>().toEqualTypeOf<'get' | 'list' | 'isExcluded'>()

expectTypeOf<Parameters<DocumentProvider['get']>>().toEqualTypeOf<[uri: string]>()
expectTypeOf<ReturnType<DocumentProvider['get']>>().toEqualTypeOf<SourceDocument | undefined>()

expectTypeOf<Parameters<DocumentProvider['list']>>().toEqualTypeOf<[]>()
expectTypeOf<ReturnType<DocumentProvider['list']>>().toEqualTypeOf<readonly SourceDocument[]>()

expectTypeOf<DocumentProvider['isExcluded']>().toEqualTypeOf<
  ((uri: string) => boolean) | undefined
>()

expectTypeOf<DocumentProvider>().toEqualTypeOf<Readonly<DocumentProvider>>()
