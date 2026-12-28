---
title: 'Adapter utilities'
label: 'Overview'
description: 'Normalize HTML attribute values, map JavaScript strings and preserve original source ranges using shared adapter utilities.'
keywords:
  - 'adapter utilities'
  - 'mapAttributeValue'
  - 'mapJavaScriptString'
  - 'createStringMapping'
  - 'attribute values'
  - 'normalization'
  - 'source mapping'
  - 'discoverStyleImports'
  - 'stylesheet imports'
---

The `@deansu/adapter-utils` package provides shared normalization,
source mapping and stylesheet import discovery utilities for
analysis adapters.

HTML attribute normalization is shared by the HTML, Vue and
Angular adapters.

JavaScript string mapping is shared by the React and Angular
adapters.

Static stylesheet import discovery is shared by the React
and Angular adapters.

These utilities operate independently of concrete framework parsers.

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

| Export                                          | Purpose                                                                    |
| ----------------------------------------------- | -------------------------------------------------------------------------- |
| `mapAttributeValue(rawValue)`                   | Normalize an HTML attribute value while preserving original source ranges. |
| `mapJavaScriptString(raw, expectedValue, kind)` | Map decoded JavaScript string or template literal content.                 |
| `createStringMapping()`                         | Construct a decoded string and its original source ranges.                 |
| `MappedString`                                  | Alias for the shared `MappedSourceContent` contract.                       |
| `StringSourceRange`                             | Alias for the shared `SourceOffsetRange` contract.                         |
| `extractClassTokens(value)`                     | Extract class tokens and relative source offsets.                          |
| `extractMappedClassTokens(mapped)`              | Extract class tokens with mapped source offsets.                           |
| `classifyPrimitiveTruthiness(value)`            | Classify supported primitive truthiness.                                   |
| `analyzeStringComposition(fragments)`           | Analyze known and unknown string fragments.                                |
| `discoverStyleImports(ast, source)`             | Discover static stylesheet import references.                              |
| `ClassToken`                                    | Class name and relative source range.                                      |
| `ExpressionTruthiness`                          | Truthy, falsy, or unknown classification.                                  |
| `StringCompositionFragment`                     | Known mapped content or an unknown source fragment.                        |
| `StringCompositionFinding`                      | Known class token or unresolved fragment range.                            |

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

### `mapJavaScriptString`

Maps authored string content to its expected decoded value.

```typescript
import { mapJavaScriptString } from '@deansu/adapter-utils'

const mapped = mapJavaScriptString(String.raw`c\u0061rd`, 'card', 'string')
```

Pass the original content without surrounding string delimiters.

The `kind` argument accepts `string` or `template`.

The function supports JavaScript escape sequences, line
continuations and template literal newline normalization.

It returns undefined when mapping is unsupported or the decoded
content does not match the expected value.

### `createStringMapping`

Creates a builder for constructing decoded content and
corresponding source ranges.

| Method          | Purpose                                                               |
| --------------- | --------------------------------------------------------------------- |
| `append`        | Associate decoded content with an original source range.              |
| `appendLiteral` | Append literal content with individual source ranges.                 |
| `finish`        | Validate the expected decoded value and return the completed mapping. |

The shared mapping types are available as `MappedString` and
`StringSourceRange`.

### `extractClassTokens`

Extracts class tokens from a string using HTML ASCII whitespace
separation.

```typescript
import { extractClassTokens } from '@deansu/adapter-utils'

const tokens = extractClassTokens('card active')
```

Each token contains its name, start offset and end offset.
Repeated class names remain distinct tokens.

### `extractMappedClassTokens`

Extracts class tokens from a mapped string and preserves their
original source offsets.

Returns undefined when required source ranges are unavailable.

### `classifyPrimitiveTruthiness`

Classifies supported primitive values as `truthy`, `falsy`, or
`unknown` without invoking object coercion.

### `analyzeStringComposition`

Analyzes ordered known and unknown string fragments.

Known fragments provide mapped string content and relative start
offsets. Unknown fragments preserve their original source ranges.

The operation preserves independently identifiable class tokens
without assuming that unknown fragments establish token boundaries.

Inconsistent source mappings produce an undefined result.

### `discoverStyleImports`

Discovers static stylesheet imports from a parsed JavaScript
or TypeScript module.

The function accepts a module AST and a source location
mapping operation. It returns external stylesheet references
with authored specifiers, language identifiers, source
locations and styling scopes.

Recognized stylesheet extensions include CSS, SCSS, Sass,
Less and Stylus.

Ordinary stylesheet imports have global scope, while CSS
Module references have unknown scope.

Type-only imports and imports without the required source
positions are ignored.

The function does not parse source code, resolve package
specifiers, acquire stylesheets or interpret CSS Module bindings.

## Current limitations

The utilities do not currently provide:

- Markup parsing or attribute discovery.
- Dynamic expression evaluation.
- Class reference discovery as a standalone operation.
- Document-level source location resolution.
- General compiler source map interpretation.

Consumers remain responsible for identifying original source
fragments and interpreting their decoded content.
