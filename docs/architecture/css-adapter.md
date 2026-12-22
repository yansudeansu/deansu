# CSS adapter

## Overview

The `@deansu/adapter-css` package analyzes CSS source documents and
converts styling information into Deansu's unified style analysis model.

It implements the `StylingAdapter` contract defined in
`@deansu/contracts` without exposing parser-specific types through
its public API.

## Parser selection

CSS Tree was selected as the CSS parser after considering PostCSS
and Lightning CSS.

The selection was based on the following requirements:

- Structured selector and declaration representations.
- Support for CSS nesting and conditional at-rules.
- Accurate source offsets.
- Recoverable parsing diagnostics.
- Environment-independent operation.
- Minimal external dependencies.

CSS Tree provides the parser structure required by the adapter
without requiring separate selector and value parsers.

## Architecture

The CSS adapter is divided into the following internal modules:

| Module           | Responsibility                                    |
| ---------------- | ------------------------------------------------- |
| `adapter.ts`     | Implements the public styling adapter contract.   |
| `parser.ts`      | Parses CSS and collects syntax diagnostics.       |
| `source.ts`      | Resolves original source text and locations.      |
| `selector.ts`    | Normalizes authored selectors.                    |
| `declaration.ts` | Normalizes CSS declarations.                      |
| `rule.ts`        | Constructs authored and inherited style rules.    |
| `block.ts`       | Preserves declaration groups and block ordering.  |
| `context.ts`     | Accumulates styling contexts.                     |
| `stylesheet.ts`  | Recursively traverses and normalizes stylesheets. |
| `index.ts`       | Exposes the public package API.                   |

The adapter depends on `@deansu/contracts`, `@deansu/core`,
and CSS Tree.

The contracts and core packages remain independent of CSS Tree.

## Public API

```typescript
import { cssAdapter } from '@deansu/adapter-css'

const result = await cssAdapter.analyze({
  uri: 'file:///styles.css',
  languageId: 'css',
  content: '.button { color: red; }',
})
```

The result conforms to `StylingAnalysisResult`.

The adapter currently supports documents identified by the `css`
language identifier.

## Source locations

Source locations follow the shared Deansu conventions:

- Zero-based lines and columns.
- UTF-16 offsets.
- Inclusive range starts.
- Exclusive range ends.
- Original document URIs.

The adapter converts parser offsets using the reusable source
location resolver provided by `@deansu/core`.

The resolver indexes line endings and uses binary search for
subsequent position lookups.

LF, CRLF, and CR line endings are supported.

## Selectors and declarations

Selectors are preserved as authored source text.

Functional pseudo-class arguments are not emitted as independent
top-level selectors.

Declarations retain the following information:

- Original property spelling.
- Original value text and whitespace.
- Standard importance information.
- Declaration source location.
- Property source location, when available.
- Value source location.

Property and value normalization for semantic comparisons belongs
to subsequent analysis stages.

## CSS nesting

Nested selectors are preserved without expansion.

The adapter maintains enclosing style rules in their original
nesting order.

Declarations preceding nested rules belong to the authored rule.
Subsequent declaration groups and declarations inside nested
conditional at-rules inherit their selectors from the nearest
enclosing authored style rule.

Inherited groups preserve the original selector locations and have
their own declaration group locations.

Rule traversal preserves the relative source order of declaration
groups, nested rules, and nested at-rules.

Authored rules without declarations are retained.

## Styling contexts

The adapter supports the following styling contexts:

| At-rule           | Normalized representation |
| ----------------- | ------------------------- |
| `@media`          | Media condition           |
| `@supports`       | Supports condition        |
| `@container`      | Container condition       |
| `@starting-style` | Other condition           |
| `@layer`          | Cascade layer             |
| `@scope`          | CSS scope                 |

Conditions, scopes, and layers are accumulated without mutating
their enclosing contexts.

Condition and CSS scope text preserves the authored at-rule header,
including formatting and comments.

Named cascade layers retain their authored prelude text.
Anonymous cascade layers are represented by a null name.

Layer ordering and identity resolution are outside the current
adapter's responsibilities.

## Diagnostics

The adapter retains recoverable CSS syntax diagnostics and
normalizes the remaining available styling information.

Analysis results distinguish between:

- Complete: supported analysis finishes without diagnostics.
- Partial: analysis produces results but encounters diagnostics.
- Failed: the document cannot be analyzed.

Unsupported block at-rules are reported without interpreting
their contents as ordinary style rules.

Parser and normalization failures are converted into analysis
diagnostics.

## Validation

The adapter includes unit and integration tests covering:

- Valid and malformed CSS documents.
- Source text and location preservation.
- Selector and declaration normalization.
- Conditional at-rules and styling contexts.
- Named and anonymous cascade layers.
- Nested rules and inherited declaration groups.
- Declaration ordering.
- Parser and normalization failure handling.
- Public adapter behavior.

Tests exercise real parser output, with controlled failure
simulation for defensive error-handling paths.

## Current limitations

The adapter does not currently perform:

- Selector specificity calculation.
- Selector matching or nesting expansion.
- Class definition or reference discovery.
- CSS custom property dependency tracing.
- Style conflict detection.
- Cascade layer ordering and identity resolution.
- Complete CSS cascade resolution.
- Import resolution.
- CSS preprocessing or framework-specific transformations.
- Runtime style inspection.

Non-selector constructs, including keyframes and font-face rules,
are not currently normalized into style rules.

Recovery from malformed CSS depends on the parser. Certain syntax
errors may prevent otherwise valid neighboring rules from being
recovered.

Analysis completeness refers to supported adapter capabilities,
rather than complete CSS interpretation.
