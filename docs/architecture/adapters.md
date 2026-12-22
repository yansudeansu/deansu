# Adapter architecture

## Overview

Deansu uses adapters to separate framework-specific and
styling-specific knowledge from its core analysis engine.

Adapter contracts are defined in `@deansu/contracts` and build upon
the [unified style analysis model](./style-model.md).

## Design principles

- Framework independence.
- Extensible language identification.
- Consistent analysis results.
- Source location preservation.
- Explicit representation of analysis limitations.
- Support for synchronous and asynchronous implementations.
- No parser-specific structures in public contracts.

## Adapter metadata

Every adapter provides a stable identifier and a collection of
supported language identifiers.

Language identifiers are open-ended strings rather than a fixed union.

This allows additional adapters to support new languages without
modifying the shared contracts.

## Adapter categories

### Framework adapters

Framework adapters understand the structure of components and
markup documents.

Their responsibilities include:

- Discovering class references.
- Discovering embedded stylesheets.
- Preserving original source locations.
- Representing component-related styling scopes.
- Reporting analysis diagnostics.

Potential implementations include HTML, Vue, React, Angular,
and Svelte adapters.

### Styling adapters

Styling adapters understand styling languages and systems.

Their responsibilities include:

- Discovering style rules.
- Discovering selectors and declarations.
- Discovering class definitions.
- Preserving styling conditions, scopes, and provenance.
- Reporting analysis diagnostics.

Potential implementations include CSS, SCSS, Sass, CSS Modules,
Tailwind CSS, and Less adapters.

More advanced styling systems may require additional project context
or configuration in future versions.

## Embedded stylesheets

Framework adapters represent embedded stylesheet content through
`EmbeddedStyleBlock`.

An embedded stylesheet identifies:

- Its language.
- Its location within the original source document.
- Additional scopes established by the surrounding component.

The source location identifies the stylesheet content without
including surrounding markup or delimiters.

The content can therefore be extracted from the original document
without storing a duplicate copy.

Future orchestration must translate locations from extracted
stylesheets back to their original source documents.

## Analysis results

Every adapter returns a normalized analysis result containing:

- The analyzed document URI.
- An analysis status.
- Analysis diagnostics.
- Findings specific to the adapter category.

### Analysis status

| Status     | Meaning                                                         |
| ---------- | --------------------------------------------------------------- |
| `complete` | Analysis completed within the adapter's supported capabilities. |
| `partial`  | Reliable findings are available, but analysis was incomplete.   |
| `failed`   | Reliable findings could not be produced.                        |

A complete analysis does not guarantee that all dynamic expressions
were resolved or that runtime behavior has been verified.

Consumers must distinguish empty findings from failed or incomplete
analysis.

## Diagnostics

Adapters report problems using `AnalysisDiagnostic`.

Diagnostics contain a stable code, severity, human-readable message,
and reporting source.

They may also include primary and related source locations.

Diagnostic codes should remain stable within their reporting source
so consumers can identify and filter individual diagnostics.

## Extensibility

Adapters implement shared contracts without requiring the core
to import concrete framework or styling parser implementations.

For example, an external styling adapter can declare support for
a custom language:

```typescript
import type { SourceDocument, StylingAdapter, StylingAnalysisResult } from '@deansu/contracts'

const exampleAdapter = {
  id: 'example-styling',
  kind: 'styling',
  supportedLanguageIds: ['example-css'],

  analyze: (document: SourceDocument): StylingAnalysisResult => ({
    documentUri: document.uri,
    status: 'failed',
    rules: [],
    classDefinitions: [],
    diagnostics: [
      {
        code: 'not-implemented',
        severity: 'error',
        message: 'This example adapter has no parser implementation.',
        source: 'example-styling',
      },
    ],
  }),
} satisfies StylingAdapter
```

This example demonstrates contract compatibility only.
It does not implement a functional styling parser.

## Validation

Adapter contracts are validated through compile-time type assertions
under `packages/contracts/tests`.

Concrete adapter implementations will require runtime tests and
representative source fixtures.

## Current limitations

This architecture currently defines interfaces only.

The following capabilities belong to subsequent implementation work:

- Adapter registration and selection.
- Analysis orchestration.
- Concrete framework and styling parsers.
- Embedded stylesheet source location translation.
- External stylesheet and dependency resolution.
- Project-specific configuration.
- Runtime inspection.
