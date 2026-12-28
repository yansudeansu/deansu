---
title: Node.js filesystem integration
label: Overview
description: Discover local source files, acquire document snapshots and resolve local project resources in Node.js.
keywords:
  - Node.js
  - filesystem
  - filesystem integration
  - local project analysis
---

The `@deansu/node` package connects Deansu's analysis engine
to the local filesystem.

Use this package when building command-line tools, development
tools, server-side integrations or other Node.js applications
that analyze source files.

The package requires Node.js 24 or later and depends on
`@deansu/contracts`, `@deansu/core` and `ignore`.

It is not intended for browser-only applications.

## Getting started

The following example discovers HTML, CSS, React JSX and TSX,
Vue, Svelte and TypeScript source documents and analyzes them using
the shared project analyzer.

```typescript
import { extname } from 'node:path'
import { createCssAdapter, cssAdapter } from '@deansu/adapter-css'
import { htmlAdapter } from '@deansu/adapter-html'
import { reactAdapter } from '@deansu/adapter-react'
import { vueAdapter } from '@deansu/adapter-vue'
import { svelteAdapter, svelteSelectorArgumentPseudos } from '@deansu/adapter-svelte'
import { angularAdapter } from '@deansu/adapter-angular'
import { createAdapterRegistry, createProjectAnalyzer } from '@deansu/core'
import { createFilesystemDocumentProvider, createFilesystemResourceResolver } from '@deansu/node'

const snapshot = await createFilesystemDocumentProvider('./project', {
  selectLanguageId(relativePath) {
    switch (extname(relativePath).toLowerCase()) {
      case '.css':
        return 'css'
      case '.html':
        return 'html'
      case '.jsx':
        return 'javascriptreact'
      case '.tsx':
        return 'typescriptreact'
      case '.vue':
        return 'vue'
      case '.svelte':
        return 'svelte'
      case '.ts':
        return 'typescript'
      default:
        return undefined
    }
  },
  exclude: ['examples/**', '**/generated/**'],
})

const registry = createAdapterRegistry([
  cssAdapter,
  htmlAdapter,
  reactAdapter,
  vueAdapter,
  svelteAdapter,
  angularAdapter,
])

const svelteCssAdapter = createCssAdapter({
  selectorArgumentPseudos: svelteSelectorArgumentPseudos,
})

const analyzer = createProjectAnalyzer({
  registry,
  provider: snapshot.provider,
  resolveSpecifier: createFilesystemResourceResolver(snapshot.rootUri),
  selectEmbeddedStylingAdapter(_document, block, frameworkAdapterId) {
    if (frameworkAdapterId === 'svelte' && block.languageId === 'css') {
      return svelteCssAdapter
    }
    return undefined
  },
  selectImportedStylingAdapter(_origin, _importChain, target, frameworkAdapterId) {
    if (frameworkAdapterId === 'svelte' && target.languageId === 'css') {
      return svelteCssAdapter
    }
    return undefined
  },
})

console.log(snapshot.diagnostics)

const update = await analyzer.analyze()

if (update.kind === 'updated') {
  console.log(update.result.status)
  console.log(update.result.findings)
  console.log(update.result.contextualFindings)
  console.log(update.result.diagnostics)
}
```

The filesystem package acquires source documents and resolves
supported local resource specifiers.

The core engine coordinates analysis, while the registered
adapters interpret individual source languages.

The language selector determines which source files are acquired.
Registering an adapter does not automatically configure
filesystem language selection.

Discovery automatically loads
[project configuration](/docs/configuration) and respects
applicable Gitignore rules. Explicit programmatic options
override corresponding configuration properties.

For framework-specific analysis behavior, see
[React JSX and TSX](/docs/frameworks/react),
[Vue single-file components](/docs/frameworks/vue),
[Svelte components](/docs/frameworks/svelte) and
[Angular components and templates](/docs/frameworks/angular).

## Documentation

- [Project discovery](/docs/packages/node/discovery) — Discover local source documents and configure language selection and acquisition limits.
- [Path exclusions](/docs/packages/node/exclusions) — Configure default and additional filesystem exclusion patterns.
- [Source loading](/docs/packages/node/loading) — Load individual source documents using configurable file size limits and bounded reads.
- [Document providers](/docs/packages/node/providers) — Acquire read-only filesystem document snapshots for project analysis.
- [Resource resolution](/docs/packages/node/resolution) — Resolve supported relative resource specifiers within a filesystem project root.
- [Acquisition diagnostics](/docs/packages/node/diagnostics) — Interpret filesystem acquisition diagnostics separately from analysis diagnostics.

## Public API summary

| Export                             | Purpose                                      |
| ---------------------------------- | -------------------------------------------- |
| `discoverProject`                  | Discover selected source documents.          |
| `createFilesystemDocumentProvider` | Acquire a read-only document snapshot.       |
| `createFilesystemResourceResolver` | Resolve supported local resource specifiers. |
| `createExclusionMatcher`           | Match excluded project-relative paths.       |
| `loadSourceDocument`               | Load an individual bounded source document.  |
| `validateMaxFileBytes`             | Validate a configured file size limit.       |
| `defaultMaxFileBytes`              | Default individual source file size limit.   |

### Public types

| Export                       | Purpose                                                      |
| ---------------------------- | ------------------------------------------------------------ |
| `ProjectDiscoveryOptions`    | Discovery and acquisition configuration.                     |
| `ProjectDiscoveryResult`     | Root URI, source documents, diagnostics and exclusion query. |
| `ProjectDiscoveryDiagnostic` | Filesystem acquisition diagnostic.                           |
| `FilesystemDocumentSnapshot` | Read-only document provider snapshot.                        |
| `SourceLoadResult`           | Loaded or skipped source acquisition outcome.                |

## Current limitations

Filesystem integration does not currently provide:

- Automatic filesystem watching or snapshot refresh.
- Remote resource acquisition.
- Package or bundler resource resolution.
- Project configuration execution.
- Atomic filesystem snapshots.
- Project-wide memory or document count limits.

Bounded reads, file identity checks and lexical resource
containment do not provide a complete security sandbox.

Consumers remain responsible for selecting appropriate
project directories, source languages and exclusions.
