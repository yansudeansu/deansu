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
`@deansu/contracts`, `@deansu/core`, `ignore` and `resolve.exports`.

It is not intended for browser-only applications.

## Getting started

The following example discovers source documents for HTML, CSS,
React, Angular, Vue and Svelte analysis using the shared project
analyzer and composed framework interpreters.

```typescript
import { extname } from 'node:path'
import { createCssAdapter, cssAdapter } from '@deansu/adapter-css'
import { htmlAdapter } from '@deansu/adapter-html'
import { createReactScriptInterpreter } from '@deansu/adapter-react'
import {
  createVueScriptInterpreter,
  vueAdapter,
  vueSelectorArgumentPseudos,
} from '@deansu/adapter-vue'
import type { LanguageId } from '@deansu/contracts'
import {
  createSvelteScriptInterpreter,
  svelteAdapter,
  svelteSelectorArgumentPseudos,
} from '@deansu/adapter-svelte'
import { createAngularScriptInterpreter } from '@deansu/adapter-angular'
import { createScriptAdapter } from '@deansu/script-analysis'
import {
  createAdapterRegistry,
  createProjectAnalyzer,
  createSourceDocumentIndex,
  getSourceLanguageIdFromExtension,
} from '@deansu/core'
import {
  discoverProject,
  createFilesystemResourceResolver,
  createFilesystemResourceAcquisition,
} from '@deansu/node'

function selectLanguageId(relativePath: string) {
  return getSourceLanguageIdFromExtension(extname(relativePath))
}

const discovery = await discoverProject('./project', {
  selectLanguageId,
  exclude: ['examples/**', '**/generated/**'],
})

const acquisition = await createFilesystemResourceAcquisition({
  discovery,
  selectLanguageId,
})

const provider = createSourceDocumentIndex()

for (const document of discovery.documents) {
  provider.register(document)
}

const vueCssAdapter = createCssAdapter({
  selectorArgumentPseudos: vueSelectorArgumentPseudos,
})

const svelteCssAdapter = createCssAdapter({
  selectorArgumentPseudos: svelteSelectorArgumentPseudos,
})

function selectContextualStylingAdapter(languageId: LanguageId, frameworkAdapterId: string) {
  if (languageId !== 'css') {
    return undefined
  }

  switch (frameworkAdapterId) {
    case 'vue':
      return vueCssAdapter
    case 'svelte':
      return svelteCssAdapter
    default:
      return undefined
  }
}

const scriptAdapter = createScriptAdapter([
  createReactScriptInterpreter(),
  createAngularScriptInterpreter(),
  createVueScriptInterpreter(),
  createSvelteScriptInterpreter(),
])

const analyzer = createProjectAnalyzer({
  registry: createAdapterRegistry([
    cssAdapter,
    htmlAdapter,
    scriptAdapter,
    vueAdapter,
    svelteAdapter,
  ]),
  provider: {
    get: provider.get,
    list: provider.list,
    isExcluded: discovery.isExcluded,
  },
  resolveSpecifier: createFilesystemResourceResolver(discovery.rootUri),
  acquireResource: acquisition.acquireResource,
  selectEmbeddedStylingAdapter(_document, block, frameworkAdapterId) {
    return selectContextualStylingAdapter(block.languageId, frameworkAdapterId)
  },
  selectExternalStylingAdapter(_importer, _reference, target, frameworkAdapterId) {
    return selectContextualStylingAdapter(target.languageId, frameworkAdapterId)
  },
  selectImportedStylingAdapter(_origin, _importChain, target, frameworkAdapterId) {
    return selectContextualStylingAdapter(target.languageId, frameworkAdapterId)
  },
})

console.log(discovery.diagnostics)

const update = await analyzer.analyze()

console.log(acquisition.diagnostics)

if (update.kind === 'updated') {
  console.log(update.result.status)
  console.log(update.result.findings)
  console.log(update.result.contextualFindings)
  console.log(update.result.diagnostics)
}
```

The filesystem package acquires source documents and resolves
supported local, workspace and installed package resource specifiers.

The core engine coordinates analysis, while the registered
adapters interpret individual source languages.

The language selector determines which source files are acquired.
This example uses Core's shared extension mapping with native
filesystem path handling.

JavaScript and TypeScript source recognition supports framework
interpretation and authored module relationships. It does not
establish standalone JavaScript or TypeScript styling intelligence.

Registering an adapter does not automatically configure
filesystem language selection.

The contextual styling adapter callbacks preserve framework-specific
selector interpretation for embedded, external and imported CSS
resources.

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
- [Resource resolution](/docs/packages/node/resolution) — Resolve local references and selectively acquire referenced package resources.
- [Acquisition diagnostics](/docs/packages/node/diagnostics) — Interpret filesystem acquisition diagnostics separately from analysis diagnostics.

## Public API summary

| Export                                | Purpose                                           |
| ------------------------------------- | ------------------------------------------------- |
| `discoverProject`                     | Discover selected source documents.               |
| `createFilesystemDocumentProvider`    | Acquire a read-only document snapshot.            |
| `createFilesystemResourceResolver`    | Resolve supported local resource specifiers.      |
| `createFilesystemResourceAcquisition` | Selectively acquire referenced package resources. |
| `createExclusionMatcher`              | Match excluded project-relative paths.            |
| `loadSourceDocument`                  | Load an individual bounded source document.       |
| `validateMaxFileBytes`                | Validate a configured file size limit.            |
| `defaultMaxFileBytes`                 | Default individual source file size limit.        |

### Public types

| Export                                 | Purpose                                                      |
| -------------------------------------- | ------------------------------------------------------------ |
| `ProjectDiscoveryOptions`              | Discovery and acquisition configuration.                     |
| `ProjectDiscoveryResult`               | Root URI, source documents, diagnostics and exclusion query. |
| `ProjectDiscoveryDiagnostic`           | Filesystem acquisition diagnostic.                           |
| `FilesystemDocumentSnapshot`           | Read-only document provider snapshot.                        |
| `ResourceConfiguration`                | Workspace and dependency acquisition settings.               |
| `FilesystemResourceAcquisition`        | Resource acquisition callback and diagnostics.               |
| `FilesystemResourceAcquisitionOptions` | Discovery result and language selector.                      |
| `SourceLoadResult`                     | Loaded or skipped source acquisition outcome.                |

## Current limitations

Filesystem integration does not currently provide:

- Automatic filesystem watching or snapshot refresh.
- Remote resource acquisition.
- Complete Node.js or bundler resolution emulation.
- Project configuration execution.
- Atomic filesystem snapshots.
- Project-wide memory or document count limits for initial discovery.

Bounded reads, file identity checks and resource
containment do not provide a complete security sandbox.

Consumers remain responsible for selecting appropriate
project directories, source languages and exclusions.
