# @deansu/node

Node.js filesystem integration for Deansu.

## Overview

This package provides reusable filesystem discovery, bounded source
loading, document snapshots, and local resource resolution.

It separates filesystem acquisition from the environment-independent
analysis engine.

## Usage

```typescript
import { createFilesystemDocumentProvider, createFilesystemResourceResolver } from '@deansu/node'

const snapshot = await createFilesystemDocumentProvider('./project', {
  selectLanguageId: (relativePath) => (relativePath.endsWith('.css') ? 'css' : undefined),
})

const resolveSpecifier = createFilesystemResourceResolver(snapshot.rootUri)

console.log(snapshot.provider.list())
console.log(snapshot.diagnostics)
```

The document provider and resource resolver can be supplied to
the shared project analyzer.

## Public API

| Export                             | Purpose                                      |
| ---------------------------------- | -------------------------------------------- |
| `discoverProject`                  | Discover selected source documents.          |
| `createFilesystemDocumentProvider` | Acquire a read-only document snapshot.       |
| `createFilesystemResourceResolver` | Resolve supported local resource specifiers. |
| `createExclusionMatcher`           | Match excluded project-relative paths.       |
| `loadSourceDocument`               | Load an individual source document.          |
| `validateMaxFileBytes`             | Validate a configured file size limit.       |
| `defaultMaxFileBytes`              | Default individual source file size limit.   |

## Requirements

- Node.js 24 or later.
- A consumer-provided language selector for project discovery.

The package depends on `@deansu/contracts` and `@deansu/core`.

It is not intended for browser-only applications.

## Current limitations

Filesystem snapshots do not automatically refresh when files change.

Resource resolution does not acquire missing files or fetch remote
resources.

Bounded reads and lexical resource containment do not constitute
a filesystem security sandbox.

## Documentation

- [Node.js filesystem integration](https://github.com/yansudeansu/deansu/blob/master/docs/architecture/node.md)
- [Project analysis](https://github.com/yansudeansu/deansu/blob/master/docs/architecture/project-analysis.md)
- [Source document index](https://github.com/yansudeansu/deansu/blob/master/docs/architecture/source-document-index.md)
