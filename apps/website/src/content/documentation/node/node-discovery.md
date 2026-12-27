---
title: Project discovery
label: Project discovery
description: Discover local source documents and configure language selection and acquisition limits.
keywords:
  - discoverProject
  - ProjectDiscoveryOptions
  - ProjectDiscoveryResult
  - selectLanguageId
  - project discovery
  - filesystem traversal
---

Project discovery acquires selected source documents from a local directory without executing analysis adapters.

## Project discovery

### discoverProject

Discovers selected source documents within a local directory.

```typescript
import { discoverProject } from '@deansu/node'

const result = await discoverProject('./project', {
  selectLanguageId: (relativePath) => (relativePath.endsWith('.css') ? 'css' : undefined),
})

console.log(result.rootUri)
console.log(result.documents)
console.log(result.diagnostics)
```

Relative directory paths are resolved against the current
working directory.

Discovery processes directory entries sequentially in
deterministic depth-first filename order.

Selected source files are decoded as UTF-8 text and
represented using the shared SourceDocument contract.

Document identities are represented as file URIs.

### Configuration

Both project discovery and filesystem document provider
creation accept `ProjectDiscoveryOptions`.

| Option             | Default     | Purpose                                             |
| ------------------ | ----------- | --------------------------------------------------- |
| `selectLanguageId` | Required    | Select files and assign language identifiers.       |
| `exclusions`       | Empty array | Additional project-relative exclusion patterns.     |
| `maxFileBytes`     | 1048576     | Maximum size of an individual source file in bytes. |

The language selector receives a project-relative path
using forward slashes.

Returning undefined skips the file without a diagnostic.

The package does not maintain a fixed list of supported
source languages.

The consuming application determines which files are
appropriate for analysis.

### Discovery results

The returned `ProjectDiscoveryResult` contains:

| Property      | Contents                                |
| ------------- | --------------------------------------- |
| `rootUri`     | Absolute project root URI.              |
| `documents`   | Successfully acquired source documents. |
| `diagnostics` | Filesystem acquisition diagnostics.     |

Discovery does not execute analysis adapters.
