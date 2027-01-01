# @deansu/adapter-utils

Shared utilities for Deansu analysis adapters.

## Overview

This package provides reusable normalization and source mapping
utilities independently of concrete framework parsers.

Its utilities are shared by the HTML, React, Vue, Angular, and Svelte
adapters according to their normalization and expression analysis needs.

## Usage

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

## Public API

| Export                        | Purpose                                                     |
| ----------------------------- | ----------------------------------------------------------- |
| `mapAttributeValue`           | Normalize HTML attribute values and preserve source ranges. |
| `mapJavaScriptString`         | Map decoded JavaScript string content.                      |
| `createStringMapping`         | Construct decoded content and relative source ranges.       |
| `extractClassTokens`          | Extract class names and relative source offsets.            |
| `extractMappedClassTokens`    | Extract class names with mapped source offsets.             |
| `classifyPrimitiveTruthiness` | Classify supported primitive truthiness.                    |
| `analyzeStringComposition`    | Analyze known and unknown string fragments.                 |

Exported types include `MappedString`, `StringSourceRange`,
`ClassToken`, `ExpressionTruthiness`, `StringCompositionFragment`,
and `StringCompositionFinding`.

Each UTF-16 code unit in a mapped string retains its
corresponding authored source range.

### Shared framework evidence

Shared utilities support authored module import discovery,
attribute and class evidence, inline style normalization and
source mapping.

Framework adapters use these operations to preserve independently
identifiable findings within partially unresolved expressions.

Import discovery preserves authored references. Project analysis
is responsible for resource resolution and contextual participation.

## Requirements

- Node.js 24 or later for package development.

The package uses `entities` for HTML character reference decoding.

## Current limitations

Attribute value mapping does not perform markup parsing, dynamic
expression evaluation, or document-level source location resolution.

## Documentation

- [Adapter utilities](https://github.com/yansudeansu/deansu/blob/master/docs/architecture/adapter-utils.md)
- [Adapter architecture](https://github.com/yansudeansu/deansu/blob/master/docs/architecture/adapters.md)
- [Public adapter utilities documentation](https://deansu.jp/docs/packages/adapter-utils)
