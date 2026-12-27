---
title: 'Adapter utilities'
label: 'Overview'
description: 'Normalize HTML attribute values and preserve original source ranges using shared adapter utilities.'
keywords:
  - 'adapter utilities'
  - 'mapAttributeValue'
  - 'attribute values'
  - 'normalization'
  - 'source mapping'
---

The `@deansu/adapter-utils` package provides shared normalization
and source mapping utilities for analysis adapters.

Its current functionality is shared by the HTML and Vue adapters
and operates independently of concrete framework parsers.

## Getting started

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

Pass the original attribute value without surrounding quotation
marks or the attribute name.

The returned value contains the normalized text and corresponding
original source ranges.

## Documentation

- [Attribute value normalization](/docs/packages/adapter-utils/normalization) — Decode HTML attribute values using HTML character reference and normalization rules.
- [Source mapping](/docs/packages/adapter-utils/source-mapping) — Map normalized UTF-16 code units and class references back to their original source ranges.

## API reference

| Export                        | Purpose                                                                    |
| ----------------------------- | -------------------------------------------------------------------------- |
| `mapAttributeValue(rawValue)` | Normalize an HTML attribute value while preserving original source ranges. |

### `mapAttributeValue`

The function accepts a string containing the original attribute
value and returns an object with the following properties:

| Property | Type           | Purpose                                                     |
| -------- | -------------- | ----------------------------------------------------------- |
| `value`  | `string`       | Normalized attribute value.                                 |
| `ranges` | Readonly array | Original source range for each normalized UTF-16 code unit. |

Each range contains numeric `startOffset` and `endOffset`
properties.

The function is synchronous and does not expose configuration
options.

The result and range interfaces are not separately exported
from the package.

Consumers can derive the result type when necessary:

```typescript
import { mapAttributeValue } from '@deansu/adapter-utils'

type MappedValue = ReturnType<typeof mapAttributeValue>
```

## Current limitations

The utility does not currently provide:

- Markup parsing or attribute discovery.
- Dynamic expression evaluation.
- Class reference discovery as a standalone operation.
- Document-level source location resolution.
- General compiler source map interpretation.

Consumers remain responsible for identifying the original
attribute value and interpreting its normalized content.
