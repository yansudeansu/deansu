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
  - deansu.config.json
  - project configuration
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

### Project configuration

Discovery automatically loads `deansu.config.json` from
the requested project root.

The filesystem integration supports discovery and resource
acquisition settings. Unsupported sections produce configuration
error diagnostics and prevent discovery from continuing.

See [project configuration](/docs/configuration) for the
configuration file format, available settings and examples.

### Programmatic options

Both project discovery and filesystem document provider
creation accept `ProjectDiscoveryOptions`.

| Option             | Default      | Purpose                                                  |
| ------------------ | ------------ | -------------------------------------------------------- |
| `selectLanguageId` | Required     | Select files and assign language identifiers.            |
| `respectGitignore` | `true`       | Respect applicable Gitignore rules.                      |
| `include`          | Unrestricted | Include files matching project-relative glob patterns.   |
| `exclude`          | Empty array  | Additional project-relative exclusion patterns.          |
| `languages`        | Unrestricted | Restrict selected language identifiers.                  |
| `resources`        | Both enabled | Control subsequent workspace and dependency acquisition. |
| `maxFileBytes`     | 1048576      | Maximum size of an individual source file in bytes.      |

Explicit programmatic options override corresponding
project configuration properties. Remaining properties
use their defaults.

The language selector receives a project-relative path
using forward slashes.

Returning undefined skips the file without a diagnostic.

The package does not maintain a fixed list of supported
source languages.

The consuming application determines which files are
appropriate for analysis.

The `languages` option restricts the identifiers returned
by the language selector.

An empty `include` or `languages` array selects no documents.
The maximum file size must be a positive safe integer.

Inclusion patterns do not override exclusions.

The `include` and `languages` filters control initial
discovery. Selective package acquisition uses its supplied
language selector, resource policies and configured exclusions.

See [resource resolution](/docs/packages/node/resolution)
for subsequent package resource acquisition.

See [path exclusions](/docs/packages/node/exclusions) for
glob matching and Gitignore behavior.

### Discovery results

The returned `ProjectDiscoveryResult` contains:

| Property               | Contents                                                 |
| ---------------------- | -------------------------------------------------------- |
| `rootUri`              | Absolute project root URI.                               |
| `resources`            | Effective workspace and dependency acquisition settings. |
| `maxFileBytes`         | Effective individual file size limit.                    |
| `respectGitignore`     | Effective Gitignore policy.                              |
| `isExplicitlyExcluded` | Query configured exclusions independently of discovery.  |
| `documents`            | Successfully acquired source documents.                  |
| `diagnostics`          | Filesystem acquisition diagnostics.                      |
| `isExcluded`           | Query whether a resource URI was excluded by discovery.  |

Discovery does not execute analysis adapters or acquire
referenced package resources. Package acquisition is a
separate operation coordinated during project analysis.
