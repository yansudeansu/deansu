---
title: Individual source loading
label: Source loading
description: Load individual source documents in Node.js using configurable file size limits and bounded reads.
keywords:
  - Node.js
  - filesystem
  - loadSourceDocument
  - SourceLoadResult
  - defaultMaxFileBytes
  - validateMaxFileBytes
  - file size limit
  - bounded reads
  - source loading
---

Individual source loading acquires a source document without traversing an entire project.

## Individual source loading

### loadSourceDocument

Loads an individual source file using a supplied language
identifier and optional byte limit.

```typescript
import { loadSourceDocument } from '@deansu/node'

const result = await loadSourceDocument('./project/styles.css', 'css', 2 * 1024 * 1024)

if (result.kind === 'loaded') {
  console.log(result.document.uri)
  console.log(result.document.languageId)
} else {
  console.log(result.diagnostic)
}
```

The returned `SourceLoadResult` distinguishes two outcomes:

| Kind      | Contents                                      |
| --------- | --------------------------------------------- |
| `loaded`  | Successfully acquired source document.        |
| `skipped` | Diagnostic explaining why acquisition failed. |

The individual file loader does not apply project discovery
exclusions or automatically select a language identifier.

### defaultMaxFileBytes

The default maximum source file size is 1048576 bytes
(1 MiB).

This limit applies to individual files, not the combined
size of all discovered documents.

### validateMaxFileBytes

Validates a configured maximum source file size.

```typescript
import { defaultMaxFileBytes, validateMaxFileBytes } from '@deansu/node'

validateMaxFileBytes(defaultMaxFileBytes)
validateMaxFileBytes(2 * 1024 * 1024)
```

The supplied value must be a positive safe integer.

Invalid values cause a RangeError.

Both discovery and individual source loading validate
their configured file size limits.

### File acquisition safeguards

The loader checks file metadata before opening a source file.

It verifies that the opened file is regular and retains
the expected filesystem identity.

Content is read in bounded chunks, enforcing the configured
byte limit even when a file grows during acquisition.

Opened file handles are closed after acquisition, including
when reading fails.

Project discovery skips symbolic links and non-regular
filesystem entries.

These safeguards reduce acquisition risks but do not
constitute a filesystem security sandbox.
