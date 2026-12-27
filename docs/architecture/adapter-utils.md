# Adapter utilities

## Overview

The `@deansu/adapter-utils` package provides reusable utilities
for framework and styling adapters.

It currently provides HTML attribute value decoding and source
mapping shared by the HTML and Vue adapters.

The package depends on `entities` for HTML character reference
decoding and remains independent of concrete framework parsers.

## Package boundaries

```mermaid
flowchart LR
    HTML["@deansu/adapter-html"] --> Utils["@deansu/adapter-utils"]
    Vue["@deansu/adapter-vue"] --> Utils
    Utils --> Entities["entities"]
```

Arrows indicate package dependencies.

Shared utilities avoid duplicating language normalization behavior
across adapters.

## Attribute value mapping

The `mapAttributeValue` operation accepts an authored attribute
value and returns its normalized value together with original
source ranges.

Each UTF-16 code unit in the normalized value has a corresponding
range in the original attribute value.

Ranges use inclusive start offsets and exclusive end offsets.
Offsets are relative to the supplied attribute value.

The operation supports:

- HTML character reference decoding in attribute context.
- CRLF and CR normalization to LF.
- Null character replacement.
- Source range preservation for decoded characters.
- Multiple UTF-16 code units originating from one character reference.

## Programmatic analysis

```typescript
import { mapAttributeValue } from '@deansu/adapter-utils'

const mapped = mapAttributeValue('a&amp;b')

console.log(mapped.value)
// a&b

console.log(mapped.ranges)
// [
//   { startOffset: 0, endOffset: 1 },
//   { startOffset: 1, endOffset: 6 },
//   { startOffset: 6, endOffset: 7 },
// ]
```

The decoded ampersand retains the complete authored character
reference range.

Adapters can translate these relative offsets into document source
locations using the original attribute value position.

## Current limitations

Attribute value mapping does not perform:

- Markup parsing.
- Attribute discovery.
- Dynamic expression evaluation.
- Document-level source location resolution.
- General compiler source map interpretation.

These responsibilities remain with the relevant adapters and
analysis modules.

## Related architecture

- [Adapter architecture](./adapters.md)
- [HTML adapter](./html-adapter.md)
- [Vue adapter](./vue-adapter.md)
- [Unified style analysis model](./style-model.md)
