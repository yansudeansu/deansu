---
title: Documentation
label: Introduction
description: Learn what Deansu can help you discover about CSS across your projects.
keywords:
  - getting started
  - overview
  - CSS intelligence
  - static analysis
  - supported languages
  - supported frameworks
  - CSS debugging
  - HTML
  - CSS
  - React
  - Vue
  - Svelte
  - Angular
---

Deansu is an open-source CSS intelligence toolkit that helps you understand
how styles are connected across your projects.

## How Deansu works

Language adapters understand different source formats, while
the shared analysis engine connects information across files.
The CLI and programmatic API build on this shared
foundation.

```mermaid
flowchart TD
    accTitle: How Deansu works
    accDescr: Language adapters analyze source files. The shared analysis engine connects their findings for the CLI and programmatic API.
    A[Source files] --> B[Language adapters]
    B --> C[Shared analysis engine]
    C --> D[CLI]
    C --> F[Programmatic API]
```

Each integration provides its own way to work with the available
analysis findings.

## Supported analysis

- Discover where CSS classes are defined and referenced.
- Trace custom property references and their dependencies.
- Identify potential style conflicts.
- Find the source locations associated with analysis findings.

## Getting started

You can analyze a local project using the Deansu command-line interface.
The CLI provides a human-readable report and can also produce structured
JSON output for use in other tools.

Deansu respects applicable Gitignore rules by default.

## Supported languages and frameworks

The CLI and programmatic API support HTML and CSS analysis,
along with [React JSX and TSX](/docs/frameworks/react),
[Vue single-file components](/docs/frameworks/vue),
[Svelte components](/docs/frameworks/svelte) and
[Angular components and templates](/docs/frameworks/angular).

JavaScript and TypeScript source discovery supports framework-specific
analysis, including authored application entry points and module
relationships. Standalone JavaScript and TypeScript styling
intelligence is not currently supported.

## Reading analysis results

Deansu currently performs static source analysis. Its findings help you
investigate your styles without requiring your application to run.

A potential conflict is not necessarily a confirmed styling problem,
and a discovered class relationship does not guarantee that a selector
matches an element at runtime.

## Static style analysis

Deansu's analysis packages provide a shared foundation for
understanding relationships between markup and stylesheets.

In addition to discovering class relationships, custom property
dependencies and potential style conflicts, the analysis engine
supports:

- Matching supported CSS selector patterns against source elements.
- Ranking supported declarations by importance, specificity and
  source order when the available cascade evidence is sufficient.
- Investigating supported color inheritance scenarios.
- Resolving supported local stylesheet imports.
- Collecting analysis findings across multiple source documents.

These capabilities are provided by the analysis packages and may
be exposed differently by individual integrations.

### Analysis evidence

Deansu distinguishes between information discovered directly
in source documents, relationships inferred through static
analysis and information confirmed through runtime observation.

An inferred declaration priority does not establish a computed
browser value. Authored application discovery does not establish
runtime stylesheet inclusion or insertion order.

Unsupported selectors, conditions and cascade contexts can
limit the conclusions that static analysis can provide.

Deansu aims to make these limitations explicit rather than
present uncertain results as confirmed behavior.
