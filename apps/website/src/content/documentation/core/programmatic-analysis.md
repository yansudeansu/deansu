---
title: Programmatic analysis
label: Overview
description: Use Deansu's analysis packages to integrate static style analysis into your own tools and applications.
keywords:
  - programmatic analysis
  - library
  - packages
  - API
  - TypeScript
  - JavaScript
  - browser
  - Node.js
  - adapters
  - integration
---

Deansu can be integrated into your own tools and applications
through its programmatic API.

The analysis packages provide reusable functionality for discovering
classes, tracing custom properties, investigating styling relationships,
and analyzing source documents across a project.

## Choose your environment

Deansu separates source analysis from filesystem access.

| Environment        | Approach                                                                        |
| ------------------ | ------------------------------------------------------------------------------- |
| Node.js            | Analyze in-memory documents or acquire source files using filesystem utilities. |
| Browser            | Supply source documents directly without accessing the Node.js filesystem.      |
| Custom integration | Provide your own document collection and resource resolution strategy.          |

The analysis engine does not require your application to run.

## Available packages

| Package                   | Purpose                                                                    |
| ------------------------- | -------------------------------------------------------------------------- |
| `@deansu/contracts`       | Shared TypeScript types and analysis contracts.                            |
| `@deansu/core`            | Document indexing, project analysis, and styling relationships.            |
| `@deansu/node`            | Node.js filesystem discovery and resource resolution.                      |
| `@deansu/adapter-css`     | CSS stylesheet analysis.                                                   |
| `@deansu/adapter-html`    | HTML markup analysis.                                                      |
| `@deansu/adapter-react`   | React JSX and TSX analysis.                                                |
| `@deansu/adapter-vue`     | Vue single-file component analysis.                                        |
| `@deansu/adapter-svelte`  | Svelte component analysis.                                                 |
| `@deansu/adapter-angular` | Angular component and template analysis.                                   |
| `@deansu/script-analysis` | Shared script analysis and composition of framework interpreters.          |
| `@deansu/adapter-utils`   | Shared normalization and source mapping utilities for adapter development. |

Most integrations use the core engine and the adapters appropriate
for their source languages.

For project-wide framework analysis, the composed script adapter
combines shared JavaScript and TypeScript parsing with explicitly
configured framework interpreters. This supports authored application
discovery and module relationships without providing standalone
JavaScript or TypeScript styling intelligence.

Standalone framework adapters remain available for individual
framework analysis.

The Node.js package is only needed when using its filesystem
integration. Do not include it in browser-only applications.

## Installation

The Deansu packages are currently available from source and have
not yet been published to npm.

Follow the [installation guide](/docs/installation) to clone and
build the workspace.

The examples in this documentation use public package names rather
than internal source file paths. These imports can be resolved
from workspace packages that declare the corresponding dependencies.

## Your first analysis

An adapter can analyze an individual source document without
creating a project analyzer.

For example, the CSS adapter discovers stylesheet rules, class
definitions, and custom property references:

```typescript
import { cssAdapter } from '@deansu/adapter-css'

const result = await cssAdapter.analyze({
  uri: 'file:///project/styles.css',
  languageId: 'css',
  content: '.card { color: var(--brand); }',
})

console.log(result.status)
console.log(result.classDefinitions)
console.log(result.customProperties)
console.log(result.diagnostics)
```

A source document contains three essential properties:

| Property     | Purpose                                    |
| ------------ | ------------------------------------------ |
| `uri`        | A stable identity for the source document. |
| `languageId` | The authored source language.              |
| `content`    | The source text to analyze.                |

The URI identifies the document. Providing a file URI does not
cause the adapter to read that file.

The returned findings refer to locations in the supplied source text.

## Choose an analysis approach

| Approach                | When to use it                                                                      |
| ----------------------- | ----------------------------------------------------------------------------------- |
| Individual adapter      | Analyze one source document using a known language adapter.                         |
| Document analysis index | Maintain analysis results across document updates.                                  |
| Project analyzer        | Connect multiple documents, embedded stylesheets, and supported external resources. |

Use the project analyzer when relationships between source
documents are important.

The programmatic API also provides component-oriented queries
for investigating associated styling resources, authored class
references, custom property dependencies and potential external
style overrides.

See [programmatic project analysis](/docs/programmatic/projects)
and [analysis results and diagnostics](/docs/programmatic/results)
for component relationship investigation.

## Understand the results

Deansu reports information discovered directly in source documents
and relationships inferred through static analysis.

Inspect the analysis status and diagnostics before relying on
the returned findings.

A successful analysis does not establish that a stylesheet is
applied at runtime, that a selector matches a rendered element,
or that a declaration determines the computed browser style.

## Current limitations

Programmatic analysis does not execute application code, fetch
arbitrary remote resources, or render framework applications.

Support for dynamic expressions, styling languages, and framework
capabilities depends on the selected adapters.

The programmatic API may provide capabilities that are not yet
available through the CLI.

See [React JSX and TSX](/docs/frameworks/react),
[Vue single-file components](/docs/frameworks/vue),
[Svelte components](/docs/frameworks/svelte) and
[Angular components and templates](/docs/frameworks/angular) for
framework-specific capabilities and limitations.
