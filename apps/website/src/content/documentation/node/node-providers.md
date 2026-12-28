---
title: Filesystem document providers
label: Document providers
description: Acquire read-only filesystem document snapshots for project analysis.
keywords:
  - createFilesystemDocumentProvider
  - FilesystemDocumentSnapshot
  - DocumentProvider
  - filesystem snapshot
  - snapshot lifecycle
---

Filesystem document providers expose acquired source documents through the shared document provider contract.

## Filesystem document providers

### createFilesystemDocumentProvider

Acquires a read-only source document snapshot through
project discovery.

```typescript
import { createFilesystemDocumentProvider } from '@deansu/node'

const snapshot = await createFilesystemDocumentProvider('./project', {
  selectLanguageId: (relativePath) => (relativePath.endsWith('.css') ? 'css' : undefined),
})

console.log(snapshot.rootUri)
console.log(snapshot.provider.list())
console.log(snapshot.diagnostics)
```

The returned `FilesystemDocumentSnapshot` contains:

| Property      | Contents                     |
| ------------- | ---------------------------- |
| `rootUri`     | Absolute project root URI.   |
| `provider`    | Read-only document provider. |
| `diagnostics` | Acquisition diagnostics.     |

The provider implements the shared DocumentProvider contract.

Use its get operation to retrieve a document by URI and
its list operation to retrieve available documents.

The provider also implements the optional `isExcluded(uri)`
operation to identify known excluded files and paths within
excluded directories.

This operation does not access the filesystem or establish
that a referenced file exists.

The provider does not expose document registration or
removal operations.

This snapshot contains initially discovered documents.
It does not acquire additional referenced package resources.

For selective package acquisition during project analysis,
use `discoverProject` with `createFilesystemResourceAcquisition`.

See [resource resolution](/docs/packages/node/resolution)
for the acquisition API.

### Snapshot lifecycle

Filesystem snapshots retain the source content and
exclusion policy recorded during discovery.

Subsequent filesystem changes do not automatically update
existing snapshots.

Acquire a new snapshot to observe added, changed or removed
files.

A snapshot is not an atomic filesystem observation.
Files can change while discovery is in progress.

Consumers requiring retained incremental analysis can
synchronize newly acquired documents with a mutable
source document index from the core package.

See [incremental analysis](/docs/programmatic/incremental).
