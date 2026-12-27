# @deansu/adapter-utils

Shared utilities for Deansu analysis adapters.

## Overview

This package provides reusable normalization and source mapping
utilities independently of concrete framework parsers.

Its current functionality is shared by the HTML and Vue adapters.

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

| Export              | Purpose                                                                    |
| ------------------- | -------------------------------------------------------------------------- |
| `mapAttributeValue` | Normalize an HTML attribute value while preserving original source ranges. |

Each UTF-16 code unit in the normalized value retains its
corresponding authored source range.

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
