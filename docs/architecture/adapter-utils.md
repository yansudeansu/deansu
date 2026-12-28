# Adapter utilities

## Overview

The `@deansu/adapter-utils` package provides reusable utilities
for framework and styling adapters.

It currently provides HTML attribute value decoding, JavaScript
string decoding, reusable relative source mapping, class token
extraction, primitive truthiness, and string composition utilities.

HTML attribute value mapping is shared by the HTML, Vue, Svelte,
and Angular adapters.

JavaScript string mapping is shared by the React, Vue, Svelte,
and Angular adapters.

The package depends on `entities` for HTML character reference
decoding and remains independent of concrete framework parsers.

## Package boundaries

```mermaid
flowchart LR
    HTML["@deansu/adapter-html"] --> Utils["@deansu/adapter-utils"]
    Vue["@deansu/adapter-vue"] --> Utils
    React["@deansu/adapter-react"] --> Utils
    Svelte["@deansu/adapter-svelte"] --> Utils
    Angular["@deansu/adapter-angular"] --> Utils
    Utils --> Entities["entities"]
    Utils --> Contracts["@deansu/contracts"]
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

## JavaScript string mapping

The `mapJavaScriptString` operation accepts authored string content,
an expected decoded value, and a string kind.

Supported string kinds are `string` and `template`.

The operation supports:

- Common character escape sequences.
- Hexadecimal and Unicode escape sequences.
- Unicode code point escapes.
- Escaped delimiters and backslashes.
- Escaped line continuations.
- CRLF and CR normalization within template literals.

Unsupported escape sequences or inconsistent decoded values
produce an undefined result.

The operation maps string content rather than parsing complete
JavaScript expressions or template literal substitutions.

The expected decoded value allows adapters to validate the mapping
against their parser-provided string value.

## Shared string mapping

The `createStringMapping` operation provides a reusable builder
for decoded content and relative source ranges.

The builder provides:

| Operation       | Responsibility                                               |
| --------------- | ------------------------------------------------------------ |
| `append`        | Associates decoded content with an authored source range.    |
| `appendLiteral` | Associates unchanged content with consecutive source ranges. |
| `finish`        | Validates the decoded value and corresponding range count.   |

Each decoded UTF-16 code unit retains a corresponding source range.

Multiple decoded code units can share the same authored range.
Removed characters, such as escaped line continuations, do not
produce decoded code units or corresponding ranges.

The exported `MappedString` and `StringSourceRange` types are
aliases of `MappedSourceContent` and `SourceOffsetRange` from
`@deansu/contracts`.

The utilities produce relative source ranges rather than complete
document source locations.

Adapters and the core engine translate these ranges into original
document locations where required.

## Class token extraction

The `extractClassTokens` operation extracts class names using HTML
ASCII whitespace separation.

Each token retains its name and inclusive start and exclusive end
offsets. Repeated names remain distinct tokens.

The `extractMappedClassTokens` operation translates token offsets
through a supplied `MappedString`. It returns undefined when a
required source range is unavailable.

Both operations return `ClassToken` values.

## Primitive truthiness

The `classifyPrimitiveTruthiness` operation classifies supported
primitive values as `truthy`, `falsy`, or `unknown`.

The result is represented by `ExpressionTruthiness`.

Objects, functions, and other unsupported values remain unknown.
The operation does not invoke object coercion or evaluate expressions.

## String composition

The `analyzeStringComposition` operation accepts an ordered
collection of `StringCompositionFragment` values.

Known fragments contain mapped string content and its relative
start offset. Unknown fragments retain their original source ranges.

Adjacent known fragments are combined before class token extraction.
Unknown fragments do not establish class token boundaries.

The operation returns `StringCompositionFinding` values representing
independently identifiable class names and unresolved fragment ranges.

Inconsistent source mappings produce an undefined result.

Expression parsing and interpretation remain the responsibility
of the corresponding framework adapter.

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

JavaScript string mapping follows the same relative source range
conventions.

```typescript
import { mapJavaScriptString } from '@deansu/adapter-utils'

const mapped = mapJavaScriptString(String.raw`c\u0061rd`, 'card', 'string')

console.log(mapped?.value)
// card

console.log(mapped?.ranges)
// [
//   { startOffset: 0, endOffset: 1 },
//   { startOffset: 1, endOffset: 7 },
//   { startOffset: 7, endOffset: 8 },
//   { startOffset: 8, endOffset: 9 },
// ]
```

The decoded character `a` retains the complete authored Unicode
escape range.

## Current limitations

String and attribute value mapping do not perform:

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
- [React adapter](./react-adapter.md)
- [Vue adapter](./vue-adapter.md)
- [Svelte adapter](./svelte-adapter.md)
- [Angular adapter](./angular-adapter.md)
- [Unified style analysis model](./style-model.md)
