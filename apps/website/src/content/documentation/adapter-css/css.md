---
title: CSS analysis
label: Overview
description: Analyze authored CSS using the CSS adapter and its configurable selector analysis capabilities.
keywords:
  - CSS
  - CSS adapter
  - cssAdapter
  - createCssAdapter
  - CssAdapterOptions
  - CSS analysis
---

The `@deansu/adapter-css` package analyzes authored CSS and
converts styling information into Deansu's shared analysis model.

It preserves original source locations without requiring a browser
DOM or executing application code.

## Getting started

```typescript
import { cssAdapter } from '@deansu/adapter-css'

const result = await cssAdapter.analyze({
  uri: 'file:///project/styles.css',
  languageId: 'css',
  content: '.card { color: var(--brand, blue); }',
})

console.log(result.status)
console.log(result.rules)
console.log(result.classDefinitions)
console.log(result.customProperties)
console.log(result.imports)
console.log(result.diagnostics)
```

The adapter accepts documents with the `css` language identifier.

The URI identifies the source document. The adapter analyzes
the supplied content rather than reading the URI.

## Configuration

Use `createCssAdapter` when additional selector information
or selector grammar configuration is required.

```typescript
import { createCssAdapter } from '@deansu/adapter-css'

const adapter = createCssAdapter({
  includeSelectorPatterns: true,
})
```

| Option                    | Default | Purpose                                                                      |
| ------------------------- | ------- | ---------------------------------------------------------------------------- |
| `includeSelectorPatterns` | `false` | Include supported structured selector patterns for further analysis.         |
| `selectorArgumentPseudos` | `[]`    | Parse arguments of additional functional pseudo-selectors as selector lists. |

Additional pseudo-selector grammar does not establish support
for the runtime semantics of those pseudo-selectors.

Existing CSS grammar handlers are preserved.

See [Vue single-file components](/docs/frameworks/vue) for
framework-specific selector configuration.

## Supported analysis

| Feature            | Available analysis                                                     |
| ------------------ | ---------------------------------------------------------------------- |
| Selectors          | Authored selector text, specificity and supported subject constraints. |
| Declarations       | Property names, values, importance and source locations.               |
| Classes            | Authored class selector occurrences.                                   |
| Custom properties  | Definitions, references and fallback expressions.                      |
| CSS nesting        | Explicit and implicit nested rules and inherited declaration groups.   |
| Conditional rules  | Authored conditions and supported media type information.              |
| Cascade layers     | Named and anonymous layer contexts.                                    |
| CSS scopes         | Authored scope boundaries.                                             |
| Stylesheet imports | Supported top-level import references.                                 |

The adapter discovers styling information. Cross-document
relationships and potential conflicts are analyzed by `@deansu/core`.

The shared project analyzer also uses styling adapters to analyze
embedded and external stylesheets discovered by framework adapters.
Original source locations and applicable styling scopes are
preserved during project analysis.

See [programmatic project analysis](/docs/programmatic/projects)
for framework and styling adapter integration.

## Documentation

- [Rules and styling contexts](/docs/styling/css/rules) — Understand normalized CSS rules, declarations, nesting and surrounding styling contexts.
- [Selectors and specificity](/docs/styling/css/selectors) — Understand CSS selector analysis, specificity and optional structured selector patterns.
- [Class definitions](/docs/styling/css/classes) — Discover authored class selector occurrences and their original source locations.
- [Custom properties](/docs/styling/css/custom-properties) — Discover CSS custom property definitions, references and authored fallback expressions.
- [Stylesheet imports](/docs/styling/css/imports) — Discover authored CSS import references, placement information and import modifiers.

## Source locations and diagnostics

Findings retain original document identities and source ranges.

Recoverable parser problems can produce partial results.
Unsupported syntax can also produce diagnostics.

A parser diagnostic does not necessarily mean that the source
is invalid according to the CSS specification.

See [analysis results and diagnostics](/docs/programmatic/results)
for source position conventions and result interpretation.

## API reference

| Export                        | Purpose                                             |
| ----------------------------- | --------------------------------------------------- |
| `cssAdapter`                  | CSS adapter using the default configuration.        |
| `createCssAdapter(options?)`  | Create a configured CSS adapter.                    |
| `CssAdapterOptions`           | CSS adapter configuration.                          |
| `extractCssImports(document)` | Extract top-level stylesheet imports independently. |
| `CssImportExtractionResult`   | Extracted imports and parser diagnostics.           |

Both adapter instances implement the shared `StylingAdapter`
contract.

The adapter identifier and supported language identifier
are both `css`.

See [shared analysis contracts](/docs/packages/contracts)
for the normalized styling result model.

## Current limitations

The CSS adapter does not currently provide:

- Complete CSS grammar validation.
- Selector matching or nesting expansion.
- Complete custom property value resolution.
- Custom property registration analysis through `@property`.
- Complete conditional expression evaluation.
- Cascade layer ordering and identity resolution.
- Import resolution or resource acquisition.
- CSS preprocessing or framework-specific transformations.
- Computed browser styles or runtime style inspection.

Non-selector constructs such as keyframes and font-face rules
are not currently normalized into style rules.

Native CSS nesting is supported. Preprocessor-specific nesting
semantics require an appropriate styling language adapter.

Complete analysis means that supported adapter capabilities
completed successfully, not that every CSS feature is understood.
