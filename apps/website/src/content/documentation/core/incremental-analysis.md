---
title: Incremental analysis
description: Reuse analysis results across source document updates, removals and overlapping analysis requests.
keywords:
  - incremental analysis
  - document updates
  - document removal
  - caching
  - invalidation
  - superseded requests
  - editor integration
  - document index
  - project analyzer
---

Source documents can change while an application or development
tool is running.

Deansu provides incremental analysis capabilities that allow
consumers to retain analysis results and reuse unchanged document
analyses across requests.

## Retain a project analyzer

Create a project analyzer once and retain it while the associated
document collection changes.

The following example analyzes a project, updates a stylesheet,
and removes a document.

```typescript
import { cssAdapter } from '@deansu/adapter-css'
import { htmlAdapter } from '@deansu/adapter-html'
import {
  createAdapterRegistry,
  createProjectAnalyzer,
  createSourceDocumentIndex,
} from '@deansu/core'

const provider = createSourceDocumentIndex()

const stylesheetUri = 'file:///project/styles.css'
const markupUri = 'file:///project/index.html'

provider.register({
  uri: stylesheetUri,
  languageId: 'css',
  content: '.card { color: red; }',
})

provider.register({
  uri: markupUri,
  languageId: 'html',
  content: '<article class="card">Available</article>',
})

const analyzer = createProjectAnalyzer({
  registry: createAdapterRegistry([cssAdapter, htmlAdapter]),
  provider,
})

const initial = await analyzer.analyze()

provider.register({
  uri: stylesheetUri,
  languageId: 'css',
  content: '.card { color: blue; }',
})

const modified = await analyzer.analyze()

provider.remove(markupUri)

const removed = await analyzer.analyze()

for (const update of [initial, modified, removed]) {
  if (update.kind === 'updated') {
    console.log(update.result.findings.classes)
  }
}
```

The analyzer retains its document analysis index between requests.

Registering a document with an existing URI replaces the
corresponding source document.

Removing a document from the provider removes its retained analysis
when the analyzer processes the updated collection.

## Understand analysis reuse

Document analysis can be reused when the document URI, source
language, content, and selected adapter remain unchanged and the
previous analysis contains no failed results.

```mermaid
flowchart TD
    accTitle: Incremental analysis reuse
    accDescr: Eligible unchanged documents reuse previous analysis. Changed or new documents are analyzed again. Both contribute to updated project findings.
    A[Analyze project] --> B{Can analysis be reused?}
    B -->|Yes| C[Reuse document analysis]
    B -->|No| D[Analyze document]
    C --> E[Update project findings]
    D --> E
```

| Change                       | Behavior                                                   |
| ---------------------------- | ---------------------------------------------------------- |
| Unchanged document           | Existing eligible analysis can be reused.                  |
| Modified content             | The document is analyzed again.                            |
| Modified language identifier | The document is analyzed using the appropriate adapter.    |
| Different adapter            | The document is analyzed using the newly selected adapter. |
| Added document               | New document analysis is performed.                        |
| Removed document             | Retained document analysis is removed.                     |
| Failed previous analysis     | Analysis is retried when applicable.                       |

Use stable document identities and retain adapter instances to
benefit from incremental reuse.

Creating a new project analyzer also creates a new document
analysis index.

## Understand project-wide updates

Incremental document analysis does not mean that every project
finding is independently cached.

Resource relationships, effective document interpretations,
and aggregate project findings are recalculated for each project
analysis request.

This allows changes in one document to affect findings associated
with other documents.

For example, removing a stylesheet can change the class
relationships associated with otherwise unchanged markup.

Contextual external and imported stylesheet analyses can share
analysis results within the same request.

Component resource associations, contextual selector boundary
interpretations and aggregate styling relationships reflect
the current completed project analysis.

Updating a shared stylesheet can affect multiple component
contexts. Removing a component or styling resource can remove
its associated findings and relationships from subsequent results.

Run component relationship queries against the latest completed
project result when investigating the current source collection.

Previously returned project results retain their earlier analysis
information. They do not automatically acquire relationships
from subsequent analysis requests.

## Handle overlapping requests

An integration may request another analysis before an earlier
request has completed.

Newer project analysis requests supersede older pending requests.

```typescript
const earlierRequest = analyzer.analyze()
const latestRequest = analyzer.analyze()

const [earlier, latest] = await Promise.all([earlierRequest, latestRequest])

if (earlier.kind === 'superseded') {
  console.log('An earlier analysis was superseded.')
}

if (latest.kind === 'updated') {
  console.log(latest.result.findings)
}
```

The example assumes an existing project analyzer.

Always inspect the update kind before accessing the project result.

A superseded request does not provide a completed project result.
Superseding a request does not necessarily cancel underlying
adapter execution.

Consumers remain responsible for scheduling analysis requests
and deciding when to display updated findings.

## Manage source document changes

The source document index provides mutable in-memory document
storage.

It does not automatically observe changes in an editor, browser,
or filesystem.

Consumers must register new or modified source documents and
remove documents that are no longer available.

Filesystem providers created by `@deansu/node` expose read-only
snapshots. Acquire a new snapshot to observe filesystem changes.

To retain incremental analysis across filesystem changes, an
integration can synchronize acquired documents into a retained
source document index.

## Preserve source locations

Analysis findings refer to the source content used during
analysis.

When a document changes, previously returned source locations
may no longer correspond to its current content.

Use findings associated with the appropriate source snapshot
when displaying diagnostics or navigating to source locations.

## Choose an incremental analysis API

| API                           | Purpose                                                                  |
| ----------------------------- | ------------------------------------------------------------------------ |
| `createSourceDocumentIndex`   | Maintain available source documents.                                     |
| `createDocumentAnalysisIndex` | Maintain incremental document-level analysis results.                    |
| `createProjectAnalyzer`       | Coordinate incremental document analysis and project-wide relationships. |

Use the project analyzer for integrations that require embedded
stylesheets, external resources, and aggregate project findings.

The document analysis index is available for integrations that
need lower-level control over document analysis.

## Current limitations

Incremental analysis does not currently provide automatic
filesystem watching, editor event subscriptions, or analysis
of individual changed text ranges.

Consumers manage source acquisition and analysis scheduling.

Document analysis reuse does not guarantee that project-wide
analysis has a constant execution cost.

See [programmatic project analysis](/docs/programmatic/projects)
for project analyzer configuration and resource resolution.
