import { expectTypeOf } from 'vitest'
import type { MappedSourceContent, SourceOffsetRange } from '../src/index.js'

expectTypeOf<SourceOffsetRange['startOffset']>().toEqualTypeOf<number>()
expectTypeOf<SourceOffsetRange['endOffset']>().toEqualTypeOf<number>()
expectTypeOf<SourceOffsetRange>().toEqualTypeOf<Readonly<SourceOffsetRange>>()

expectTypeOf<MappedSourceContent['value']>().toEqualTypeOf<string>()
expectTypeOf<MappedSourceContent['ranges']>().toEqualTypeOf<readonly SourceOffsetRange[]>()
expectTypeOf<MappedSourceContent>().toEqualTypeOf<Readonly<MappedSourceContent>>()
