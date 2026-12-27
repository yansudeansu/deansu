# Incremental document indexing

## Overview

Deansu maintains incremental analysis results across source documents
without requiring unchanged documents to be reanalyzed.

The document analysis index coordinates adapter execution, immutable
analysis snapshots, class indexing, and custom property indexing.

It is implemented in `@deansu/core` and remains independent of
concrete parser implementations.

## Design principles

- Analyze only new or modified documents.
- Preserve unchanged analysis results.
- Replace stale findings by document URI.
- Reuse existing relationship indexes.
- Protect stored information from external mutation.
- Support synchronous and asynchronous adapters.
- Prevent outdated analysis results from replacing newer results.

## Architecture

| Module                       | Responsibility                                        |
| ---------------------------- | ----------------------------------------------------- |
| `document-analysis.ts`       | Executes adapters and handles analysis failures.      |
| `document-analysis-index.ts` | Coordinates incremental document updates.             |
| `analysis-snapshot.ts`       | Creates immutable adapter result snapshots.           |
| `analysis-index-views.ts`    | Exposes read-only relationship index views.           |
| `style-snapshot.ts`          | Creates reusable immutable styling snapshots.         |
| `class-index.ts`             | Maintains class definitions and references.           |
| `custom-property-index.ts`   | Maintains custom property definitions and references. |

The document analysis index stores an immutable source document
together with its associated adapter analysis result.

The existing [source document index](./source-document-index.md)
remains available as an independent source document registry.

The incremental index does not require a separate source document
registry because each cached analysis already retains its document.

## Public API

```typescript
import { cssAdapter } from '@deansu/adapter-css'
import { htmlAdapter } from '@deansu/adapter-html'
import { createDocumentAnalysisIndex } from '@deansu/core'

const index = createDocumentAnalysisIndex()

await index.update(
  {
    uri: 'file:///styles.css',
    languageId: 'css',
    content: '.button { color: red; }',
  },
  cssAdapter,
)

await index.update(
  {
    uri: 'file:///index.html',
    languageId: 'html',
    content: '<!doctype html><button class="button">Hello</button>',
  },
  htmlAdapter,
)

const definitions = index.classIndex.findDefinitions('button')
const references = index.classIndex.findReferences('button')
```

The adapter is supplied explicitly for each document update.

The document analysis index does not select standalone adapters
or instantiate concrete parsers.

The [project analyzer](./project-analysis.md) coordinates adapter
selection and project-wide analysis using this index.

## Document analysis

A `DocumentAnalysis` associates:

- The immutable source document.
- The adapter identifier.
- The adapter category.
- The normalized analysis result.

The analysis result is represented as a discriminated union.

Styling analyses retain `StylingAnalysisResult`.
Framework analyses retain `FrameworkAnalysisResult`.

Consumers can narrow the result using its adapter category.

Available document analysis index operations include:

| Operation              | Responsibility                               |
| ---------------------- | -------------------------------------------- |
| `size`                 | Returns the number of committed analyses.    |
| `update()`             | Analyzes or reuses a document analysis.      |
| `get()`                | Retrieves an analysis by document URI.       |
| `has()`                | Checks whether a committed analysis exists.  |
| `remove()`             | Removes a document and its indexed findings. |
| `list()`               | Returns committed document analyses.         |
| `listStyleRules()`     | Returns available normalized styling rules.  |
| `listEmbeddedStyles()` | Returns embedded stylesheet analyses.        |

Document URIs are compared exactly.

## Incremental updates

A document is considered unchanged when:

- Its URI identifies an existing analysis.
- Its language identifier is unchanged.
- Its source content is unchanged.
- The same adapter instance is supplied.
- The previous analysis did not fail.

An unchanged update returns the existing analysis snapshot without
invoking the adapter or replacing indexed findings.

A modified document is analyzed again.

Its class findings and available custom property findings replace
the previous findings associated with the same document URI.

Changing the adapter instance also invalidates the cached analysis,
even when both adapters use the same identifier.

Adapters are expected to maintain stable analysis behavior for
the lifetime of an instance.

Consumers must supply a new adapter instance or remove and
reanalyze the document when external adapter configuration changes.

Unchanged source documents retain their existing analysis snapshots.

Relationship indexes update the affected document entries rather
than rebuilding all indexed documents.

## Update results

`DocumentAnalysisUpdate` distinguishes between:

| Kind         | Meaning                                             |
| ------------ | --------------------------------------------------- |
| `updated`    | A new analysis was committed.                       |
| `unchanged`  | An existing analysis snapshot was reused.           |
| `superseded` | A newer update or removal invalidated the analysis. |

Updated and unchanged results include the corresponding
`DocumentAnalysis`.

A superseded update does not provide a committed analysis.

## Analysis status and failures

Complete and partial analysis results may contribute indexed
findings.

Partial results retain their available reliable findings and
the diagnostics describing analysis limitations.

Failed results remain available through document analysis
queries but do not contribute class findings, custom property
findings, or normalized rules to relationship analysis.

When a document's reanalysis fails, its previously indexed
findings are removed.

Failed analyses are eligible for reanalysis even if their source
content, language identifier, and adapter instance are unchanged.

Unexpected adapter exceptions are converted into failed analysis
results.

The core also rejects:

- Languages not declared as supported by the supplied adapter.
- Results that identify a different document URI.

These failures are represented using analysis diagnostics.

The index does not treat an unsuccessful analysis as an unchanged
successful document.

## Asynchronous updates

The document analysis index supports both synchronous and
asynchronous adapter implementations.

Every update requiring analysis receives a unique internal
request token associated with its document URI.

Only the most recent pending update for that URI may commit
its analysis result.

An older analysis completing after a newer request is marked
as superseded.

This prevents outdated findings from overwriting newer findings.

Removing a document invalidates its pending analysis requests.

Restoring an unchanged committed document also invalidates pending
modifications without repeating its analysis.

Updates for different document URIs can proceed independently.

While an update is pending, queries expose the last committed
analysis for that document, if available.

Pending analyses do not increase the committed document count.

Invalidating a request prevents its result from being committed.
It does not necessarily cancel execution within the adapter.

Identical concurrent pending requests are not currently coalesced.

## Immutable snapshots

Source documents are copied and frozen before adapter execution.

Completed analysis results are copied into immutable snapshots
before being stored.

Snapshots preserve normalized findings, source locations,
diagnostics, provenance, selector information, and styling contexts.

Framework analysis snapshots also retain normalized markup
structures and separate template content.

Optional findings distinguish between unavailable information
and explicitly empty collections.

The returned analysis snapshot does not share mutable contract
structures with the original adapter result.

Previous snapshots remain available to consumers retaining
references after subsequent document updates.

## Relationship index views

The incremental document analysis index exposes:

- `ClassIndexView` through `classIndex`.
- `CustomPropertyIndexView` through `customPropertyIndex`.

Both views expose the existing query operations without exposing
document registration or removal methods.

This prevents independent mutations of the relationship indexes
from bypassing the document analysis coordinator.

The views reflect current committed findings.

Previously returned finding snapshots remain independent of
subsequent updates.

### Class relationships

Updating a styling document replaces its class definitions.

Updating a framework document replaces its class references.

Class relationships are queried using the current name indexes.

A changed definition can therefore affect relationships involving
unchanged framework documents without reanalyzing those documents.

See [class discovery](./class-discovery.md) for relationship queries
and evidence semantics.

### Custom property dependencies

Available custom property findings are replaced when a styling
document changes.

Findings are removed when the document is removed, its analysis
fails, or its subsequent analysis no longer provides them.

The existing dependency tracing functions accept the read-only
custom property index view.

```typescript
import { analyzeCustomPropertyDependencies } from '@deansu/core'

const dependencies = analyzeCustomPropertyDependencies(index.customPropertyIndex)
```

Dependency traversal uses the current indexed definitions and
references.

The dependency graph is not cached independently.

See [CSS custom property dependency tracing](./custom-property-dependencies.md)
for dependency analysis behavior.

### Potential style conflicts

Normalized rules are available through `listStyleRules()`.

Only complete and partial styling analyses contribute rules.

```typescript
import { detectPotentialStyleConflicts } from '@deansu/core'

const conflicts = detectPotentialStyleConflicts(index.listStyleRules())
```

Potential style conflicts are calculated from the currently available
rules rather than maintained as an independently cached conflict graph.

See [potential style conflict detection](./style-conflicts.md)
for supported comparisons and analysis limitations.

## Document removal

Removing a document removes its committed analysis and associated
class and custom property findings.

Removal also invalidates pending analysis requests for the
same document URI.

The operation returns true if a committed analysis was removed
or a pending analysis was invalidated.

Removing an unknown document without a pending analysis returns
false.

Previously returned snapshots are not modified.

## Ordering

Committed document analyses retain their insertion order.

Replacing an existing analysis does not change its position.

Removing and subsequently registering a document appends it
to the committed analysis collection.

When new documents are analyzed concurrently, their insertion
order is determined by their successful commitment.

Name-based relationship indexes retain their own document
insertion ordering.

Equivalent findings can therefore appear in a different
query order after different update histories.

Index ordering does not establish stylesheet loading order
or CSS cascade precedence.

## Validation

Unit tests cover:

- New document analysis.
- Unchanged document reuse.
- Modified source content and language identifiers.
- Adapter instance replacement.
- Immutable source and analysis snapshots.
- Replacement and removal of indexed findings.
- Failed and partial analysis results.
- Changes between styling and framework adapter categories.
- Independent document analysis index instances.
- Read-only relationship index views.
- Out-of-order asynchronous analysis completion.
- Removal during pending analysis.
- Reverting pending modifications.
- Superseded analysis failures.
- Input mutation during asynchronous analysis.

Cross-package integration tests exercise real CSS and HTML adapters
through the public incremental document index.

Integration tests verify class relationships, custom property
dependency tracing, and potential style conflict analysis.

Sequences of incremental changes are compared with clean
reanalysis of the same source documents.

## Current limitations

Incremental document indexing does not currently perform:

- Automatic adapter discovery or standalone adapter selection.
- Project-wide analysis orchestration.
- Filesystem watching.
- External configuration dependency tracking.
- Stylesheet import resolution.
- Persistent caching between analysis sessions.
- Cancellation of underlying adapter execution.
- Coalescing identical pending analysis requests.
- Incrementally cached dependency or conflict graphs.
- Complete CSS cascade resolution.
- Runtime style inspection.

The index supports embedded stylesheet analysis and original source
location translation when configured with an adapter registry.

It provides the incremental analysis foundation for shared project
analysis and developer tooling.

## Related analysis architecture

- [Project analysis](./project-analysis.md)
- [Shared analysis findings](./analysis-findings.md)
- [Stylesheet resolution](./stylesheet-resolution.md)
