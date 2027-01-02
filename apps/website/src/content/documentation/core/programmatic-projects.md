---
title: Programmatic project analysis
label: Analyzing projects
description: Connect source documents, framework components, embedded stylesheets and external resources using the shared project analyzer.
keywords:
  - project analyzer
  - project analysis
  - document provider
  - adapter registry
  - resource resolution
  - filesystem
  - embedded stylesheets
  - external templates
  - stylesheet imports
  - contextual findings
---

The shared project analyzer coordinates multiple analysis adapters
and connects findings across source documents.

Unlike individual document analysis, project analysis can connect
framework templates, embedded stylesheets, external stylesheets,
and supported stylesheet imports.

## Create a project analyzer

A project analyzer requires two things:

- An adapter registry containing the supported analysis adapters.
- A document provider containing the available source documents.

A resource specifier resolver can also be supplied to connect
documents through authored resource references.

An optional resource acquisition callback can supply additional
source documents during analysis.

The analyzer does not automatically discover adapters or access
the filesystem. Resource acquisition is delegated to the consumer.

## Analyze an in-memory project

The source document index provides an in-memory document collection
that can be used in Node.js, browser applications, and other
integrations.

The following example connects a Vue component with an external
HTML template, an embedded scoped stylesheet, and an imported
CSS stylesheet.

```mermaid
flowchart TD
    accTitle: Connected component resources
    accDescr: Card.vue references card.html and contains a scoped stylesheet that imports tokens.css.
    A[Card.vue] -->|External template| B[card.html]
    A -->|Contains| C[Scoped stylesheet]
    C -->|Imports| D[tokens.css]
```

```typescript
import { cssAdapter } from '@deansu/adapter-css'
import { htmlAdapter } from '@deansu/adapter-html'
import { vueAdapter } from '@deansu/adapter-vue'
import {
  createAdapterRegistry,
  createLocalResourceResolver,
  createProjectAnalyzer,
  createSourceDocumentIndex,
} from '@deansu/core'

const provider = createSourceDocumentIndex()

provider.register({
  uri: 'file:///project/Card.vue',
  languageId: 'vue',
  content: `
    <template src="./card.html" />

    <style scoped>
      @import "./tokens.css";

      .card {
        color: var(--brand);
      }
    </style>
  `,
})

provider.register({
  uri: 'file:///project/card.html',
  languageId: 'html',
  content: '<article class="card">Available</article>',
})

provider.register({
  uri: 'file:///project/tokens.css',
  languageId: 'css',
  content: '.card { --brand: #2457a7; }',
})

const resolveSpecifier = createLocalResourceResolver({
  rootUri: 'file:///project/',
  normalizeUri: (specifier, baseUri) => {
    try {
      return new URL(specifier, baseUri).href
    } catch {
      return undefined
    }
  },
})

const analyzer = createProjectAnalyzer({
  registry: createAdapterRegistry([cssAdapter, htmlAdapter, vueAdapter]),
  provider,
  resolveSpecifier,
})

const update = await analyzer.analyze()

if (update.kind === 'updated') {
  console.log(update.result.status)
  console.log(update.result.resourceRelationships)
  console.log(update.result.contextualFindings)
  console.log(update.result.diagnostics)
}
```

The file URIs in this example identify virtual documents.
No filesystem access is performed.

The analyzer connects the external template to its owning Vue
component, analyzes the embedded stylesheet, and follows the
supported stylesheet import.

Findings retain their original source locations and relevant
styling contexts.

### Analyze React documents

The same project analysis API supports React JSX and TSX
documents.

Register the React adapter alongside the appropriate styling
adapters:

```typescript
import { cssAdapter } from '@deansu/adapter-css'
import { reactAdapter } from '@deansu/adapter-react'
import { createAdapterRegistry } from '@deansu/core'

const registry = createAdapterRegistry([cssAdapter, reactAdapter])
```

Using an in-memory document provider, register a React source
document and its imported stylesheet:

```typescript
provider.register({
  uri: 'file:///project/Card.tsx',
  languageId: 'typescriptreact',
  content: `
    import './card.css'

    function Card() {
      return <article className="card">Available</article>
    }
  `,
})

provider.register({
  uri: 'file:///project/card.css',
  languageId: 'css',
  content: '.card { color: green; }',
})
```

Supply the registry, document provider and resource resolver
when creating the project analyzer.

The analyzer connects the authored stylesheet import with
its available CSS document.

Component declarations, component references and inline style
findings are collected alongside other project findings.

See [React external resources](/docs/frameworks/react/resources)
for stylesheet discovery and styling scopes.

### Analyze Angular documents

The same project analysis API supports Angular components
declared in TypeScript source documents.

Register the Angular adapter alongside the appropriate markup
and styling adapters:

```typescript
import { cssAdapter } from '@deansu/adapter-css'
import { htmlAdapter } from '@deansu/adapter-html'
import { angularAdapter } from '@deansu/adapter-angular'
import { createAdapterRegistry } from '@deansu/core'

const registry = createAdapterRegistry([cssAdapter, htmlAdapter, angularAdapter])
```

Using an in-memory document provider, register an Angular
component and its external resources:

```typescript
provider.register({
  uri: 'file:///project/Card.ts',
  languageId: 'typescript',
  content: `
    import { Component } from '@angular/core'

    @Component({
      templateUrl: './card.html',
      styleUrl: './card.css',
    })
    class Card {}
  `,
})

provider.register({
  uri: 'file:///project/card.html',
  languageId: 'html',
  content: '<article class="card">Available</article>',
})

provider.register({
  uri: 'file:///project/card.css',
  languageId: 'css',
  content: '.card { color: green; }',
})
```

Supply the registry, document provider and resource resolver
when creating the project analyzer.

The analyzer interprets the external template in its referencing
component context and connects the available stylesheet.

Component declarations and class references retain their
original source locations and available component ownership.

See [Angular external resources](/docs/frameworks/angular/resources)
for resource discovery and contextual analysis.

## Analyze a local directory

Node.js integrations can use `@deansu/node` to acquire source
documents from a local directory.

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

The language selector determines which files can be acquired
and how their source language is identified. This example uses
the shared Core extension mapping with native filesystem path
handling.

The contextual styling adapter callbacks preserve framework-specific
selector interpretation for embedded, external and imported CSS
resources.

Initial discovery supplies the available project documents.
Selective resource acquisition supplies additional referenced
workspace and dependency documents during analysis.

The completed result includes both through `sourceDocuments`.
Selectively acquired package documents include optional package
provenance.

Filesystem discovery respects applicable Gitignore rules
and supports [project configuration](/docs/configuration).

Programmatic discovery options can override corresponding
configuration properties. See
[project discovery](/docs/packages/node/discovery) for details.

Symbolic links are skipped during initial discovery.

Package acquisition can follow installed package links within
the supported workspace and package boundaries.

A filesystem snapshot does not automatically reflect subsequent
file changes. Repeat discovery and create a new acquisition
service when updated filesystem content is required.

Inspect discovery diagnostics, resource acquisition diagnostics
and project analysis diagnostics. They describe different
stages of analysis.

Filesystem acquisition is not an atomic filesystem transaction
or a security sandbox.

## Understand resource relationships

Resource relationships connect authored references with their
available targets.

| Target kind            | Meaning                                                     |
| ---------------------- | ----------------------------------------------------------- |
| `resolved`             | A compatible target is available.                           |
| `missing`              | The target is absent and not known to be excluded.          |
| `excluded`             | The target is omitted by the provider's acquisition policy. |
| `unsupported`          | The resource specifier cannot be resolved.                  |
| `incompatible`         | The target does not satisfy the reference.                  |
| `unsupported-language` | No styling adapter supports the target language.            |
| `unavailable`          | Required target analysis is unavailable.                    |

Resource relationships preserve authored reference information
even when the target cannot be analyzed.

The analyzer also detects resource dependency cycles.

Missing and excluded targets may omit their URI when no target
identity could be determined.

Resource resolution alone does not load missing files.
The optional acquisition callback can supply referenced documents
according to the consuming integration's policies.

The core analyzer does not fetch remote resources or evaluate
bundler configuration.

## Understand contextual analysis

A stylesheet can participate in multiple component scopes or
stylesheet import chains.

For example, two Vue components can import the same stylesheet
from their respective scoped style blocks.

The imported stylesheet retains its original source identity,
while its contextual interpretations retain the relevant
component scopes.

React stylesheet imports retain their discovered styling scopes.
Ordinary stylesheets have global scope, while CSS Modules
references have unknown scope.

Authored React component ownership does not establish a
component-specific stylesheet scope.

Angular embedded and external stylesheets retain their available
component ownership independently of their styling scopes.
Angular styling scopes reflect statically recognizable view
encapsulation, including default emulated encapsulation, global
styling and Shadow DOM boundaries.

Unresolved encapsulation retains unknown scopes. Supported
stylesheet imports preserve the originating component's styling
context.

See [Angular style analysis](/docs/frameworks/angular/styles)
for supported encapsulation modes and selector boundary interpretation.

External templates can also be interpreted in the context of
their owning framework components.

Multiple components can reference the same external template.
Each contextual interpretation retains its original template
locations and corresponding component ownership.

Successful or partial contextual template analysis takes
precedence over standalone framework findings for the same
template document. Failed contextual analysis does not suppress
available standalone findings.

## Investigate component resource associations

Components are identified by their declaration source locations,
including the document URI and source range.

A source document can contain multiple component declarations.
Document membership alone does not establish component ownership.

The project analyzer preserves explicit component associations
for embedded stylesheets, external stylesheets, supported
stylesheet imports and external templates.

A resource can be associated with multiple components without
changing its original source identity.

Component association does not establish exclusive ownership
or component-specific styling scope. For example, a component
can have an associated stylesheet with global scope.

Use the component resource and styling queries described in the
[core API reference](/docs/packages/core) to investigate these
associations.

## Understand component style boundaries

Framework adapters can optionally interpret selector boundaries
using normalized style rules and their surrounding styling scopes.

The project analyzer collects available boundary interpretations
for embedded, external and imported stylesheet analyses with
explicit component ownership information.

These interpretations retain their originating component,
styling context and selector boundary evidence.

Component class relationship queries use relevant contextual
boundary evidence when evaluating styling scope compatibility.

Boundary evidence does not establish runtime component hierarchy,
selector matching or stylesheet applicability.

## Choose a finding collection

The project analysis result provides two aggregate collections.

| Collection           | Purpose                                                                   |
| -------------------- | ------------------------------------------------------------------------- |
| `findings`           | Source-level effective document findings.                                 |
| `contextualFindings` | Findings that additionally include contextual stylesheet interpretations. |

Both collections include effective framework findings, embedded
stylesheet findings, and available contextual template findings.

Use `findings` when investigating authored source relationships.

Use `contextualFindings` when investigating additional component
scopes and contextual stylesheet interpretations.

Contextual findings can contain distinct interpretations at the
same source location. Equivalent contextual styling findings
are deduplicated.

Neither collection represents a complete set of styles applied
at runtime.

## Inspect individual analysis results

The project result also exposes individual analysis collections.

| Property                   | Contents                                                          |
| -------------------------- | ----------------------------------------------------------------- |
| `sourceDocuments`          | All source documents participating in the project snapshot.       |
| `documents`                | Standalone document analysis results.                             |
| `effectiveDocuments`       | Standalone analyses used by effective project analysis.           |
| `embeddedStyles`           | Embedded stylesheet analysis results.                             |
| `effectiveEmbeddedStyles`  | Embedded stylesheet results used by effective project analysis.   |
| `componentStyleBoundaries` | Available contextual component selector boundary interpretations. |
| `externalTemplates`        | Contextual external template results.                             |
| `externalStyles`           | Contextual external stylesheet results.                           |
| `importedStyles`           | Contextual stylesheet import occurrences.                         |
| `resourceRelationships`    | Discovered resource relationships and target states.              |
| `unsupportedDocuments`     | Documents without an available effective analysis adapter.        |
| `diagnostics`              | Project analysis diagnostics.                                     |

These collections provide additional evidence when investigating
individual findings or building custom analysis tools.

Component resource queries use effective embedded stylesheet
results when available. Individual resource occurrences remain
available even when equivalent styling interpretations are
deduplicated by component styling queries.

See [analysis results and diagnostics](/docs/programmatic/results)
for guidance on investigating component consumption and styling
relationships.

## Current limitations

Project analysis does not currently provide:

- Automatic adapter discovery.
- Automatic filesystem watching.
- Remote resource acquisition.
- Custom bundler aliases or built-in package resolution.
- Recursive contextual template resource discovery.
- Preprocessor compilation or general transformed source mapping.
- Complete runtime component hierarchy or scope applicability.
- Complete CSS Modules binding and generated class resolution.
- Automatic inference of runtime Shadow DOM consumer context.
- Complete CSS cascade resolution.
- Application execution or runtime style inspection.

The shared project analyzer is available through the programmatic
API and powers CLI project analysis. The programmatic API also
provides configurable adapters, document providers, resource
resolution and resource acquisition.

## Application contexts

Project analysis discovers supported authored application entry
evidence in standalone HTML documents and React, Vue, Angular
and Svelte bootstrap operations.

The project result exposes distinct authored application identities
through its `applications` collection. These include supported
HTML-hosted applications and multiple bootstrap operations within
a source document.

Each `ProjectApplication` has an `ApplicationEntryId` and authored
entry evidence. These identities describe the current project
snapshot, not runtime application instances.

The `htmlScriptRelationships` and `moduleRelationships` collections
provide additional authored relationship evidence, including
unresolved relationships.

The `applicationEntryUris` collection provides a document-level
projection of available entry candidates. Component-owned external
templates are not independent application entries.

Consumers can select a discovered application using
`applicationContextId` in `ContextualStylesheetOptions`.
The `applicationEntryUri` option remains available for compatibility
when explicitly selecting a document root.

A document URI alone cannot distinguish multiple application
identities associated with the same document.

Selecting an application limits the relevant contextual analysis.
Discovering or selecting an application does not establish a
stylesheet profile or runtime insertion order.

Application discovery, module reachability, stylesheet inclusion
and stylesheet ordering are separate analysis concerns.

### Stylesheet analysis assumptions

Programmatic contextual analysis can explicitly supply supported
stylesheet assumptions through `ContextualStylesheetOptions`.
The `retained-static-imports` profile models supported static
module requests retained and evaluated in authored sequence.

The profile is supplied programmatically rather than inferred
from a framework or application entry. Without sufficient evidence,
stylesheet inclusion and declaration ordering remain uncertain.

This assumption does not establish actual bundler behavior or
runtime stylesheet insertion order. Missing project relationships,
dynamic imports and runtime-dependent styling can limit the result.

See [React JSX and TSX](/docs/frameworks/react),
[Vue single-file components](/docs/frameworks/vue),
[Svelte components](/docs/frameworks/svelte) and
[Angular components and templates](/docs/frameworks/angular) for
framework-specific analysis behavior.
