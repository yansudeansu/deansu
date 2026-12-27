---
title: 'Source mapping'
label: 'Source mapping'
description: 'Map normalized UTF-16 code units and class references back to their original source ranges.'
keywords:
  - 'source mapping'
  - 'UTF-16'
  - 'source offsets'
  - 'class references'
  - 'mapAttributeValue'
---

The `mapAttributeValue` function preserves original source
ranges alongside normalized attribute values.

This allows analysis adapters to interpret decoded content
without losing its authored source positions.

## Source mapping

Each UTF-16 code unit in the normalized value has a corresponding
entry in the `ranges` collection.

Ranges use zero-based offsets relative to the original attribute
value, with inclusive starts and exclusive ends.

For the attribute value `a&amp;b`, the mapping is:

| Normalized character | Original source | Start offset | End offset |
| -------------------- | --------------- | ------------ | ---------- |
| `a`                  | `a`             | 0            | 1          |
| `&`                  | `&amp;`         | 1            | 6          |
| `b`                  | `b`             | 6            | 7          |

Decoded characters can occupy multiple UTF-16 code units.

For example:

```typescript
const mapped = mapAttributeValue('&#x1F600;')

console.log(mapped.value.length)
// 2

console.log(mapped.ranges)
// [
//   { startOffset: 0, endOffset: 9 },
//   { startOffset: 0, endOffset: 9 },
// ]
```

Both UTF-16 code units retain the complete original character
reference range.

Source ranges are therefore not necessarily unique or
non-overlapping.

## Mapping class references

Consider an authored HTML attribute:

```html
<div class="card&#32;featured"></div>
```

The normalized attribute value contains two class names separated
by a decoded space.

```typescript
import { mapAttributeValue } from '@deansu/adapter-utils'

const mapped = mapAttributeValue('card&#32;featured')

for (const match of mapped.value.matchAll(/[^\t\n\f\r ]+/g)) {
  const name = match[0]
  const first = mapped.ranges[match.index]
  const last = mapped.ranges[match.index + name.length - 1]

  if (!first || !last) {
    throw new Error('Missing source mapping')
  }

  console.log({
    name,
    startOffset: first.startOffset,
    endOffset: last.endOffset,
  })
}
```

The resulting ranges identify the original authored class names,
rather than their positions in the decoded attribute value.

| Class name | Start offset | End offset |
| ---------- | ------------ | ---------- |
| `card`     | 0            | 4          |
| `featured` | 9            | 17         |

Add the original attribute value's document offset to these
relative offsets to obtain document-level offsets.

Use the source location utilities provided by
[@deansu/core](/docs/packages/core) to construct complete
document source locations.
