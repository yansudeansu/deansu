# Node.js filesystem integration

## Overview

The `@deansu/node` package provides reusable filesystem utilities
for consumers of the Deansu analysis engine.

Filesystem acquisition remains separate from the environment-independent
analysis core and concrete language adapters.

## Package architecture

```mermaid
flowchart LR
    Consumer[Node.js consumer] --> Node["@deansu/node"]
    Node --> FS[Node.js filesystem APIs]
    Node --> Core["@deansu/core"]
    Node --> Contracts["@deansu/contracts"]
    Core --> Contracts
```

Arrows indicate dependencies.

The package does not depend on concrete language adapters and must
not be imported into browser-only applications.

## Package structure

| Module                              | Responsibility                                  |
| ----------------------------------- | ----------------------------------------------- |
| `discovery.ts`                      | Project traversal and document discovery.       |
| `discovery-diagnostic.ts`           | Filesystem diagnostic contracts.                |
| `exclusions.ts`                     | Default and configurable path exclusions.       |
| `project-configuration.ts`          | Declarative project configuration loading.      |
| `gitignore.ts`                      | Applicable Gitignore rule loading and matching. |
| `bounded-file-reader.ts`            | Shared bounded filesystem reads.                |
| `source-loader.ts`                  | Bounded source document loading.                |
| `filesystem-document-provider.ts`   | Read-only filesystem document snapshots.        |
| `filesystem-resource-resolution.ts` | Local file URI resolution.                      |
| `index.ts`                          | Public package API.                             |

## Public API

| Export                             | Responsibility                               |
| ---------------------------------- | -------------------------------------------- |
| `discoverProject`                  | Discover selected source documents.          |
| `createFilesystemDocumentProvider` | Acquire a read-only document snapshot.       |
| `createFilesystemResourceResolver` | Resolve supported local resource specifiers. |
| `createExclusionMatcher`           | Match excluded project-relative paths.       |
| `loadSourceDocument`               | Load an individual bounded source document.  |
| `validateMaxFileBytes`             | Validate a configured file size limit.       |
| `defaultMaxFileBytes`              | Default maximum source file size.            |

## Project discovery

The public `discoverProject()` function discovers source documents
within a local project directory.

Relative project paths are resolved against the current working
directory.

Discovery returns the project root URI, discovered source documents,
filesystem diagnostics, and an exclusion policy query.

Consumers supply a `selectLanguageId` function that receives a
project-relative path using forward slashes.

Returning a language identifier selects the file for analysis.
Returning undefined skips the file without a diagnostic.

The package does not maintain a fixed list of supported languages.

Documents are loaded as UTF-8 text and represented using the shared
`SourceDocument` contract. File URIs are constructed using Node.js
URL utilities.

Directory entries are processed sequentially in deterministic,
depth-first filename order.

### Configuration

Discovery optionally loads a `deansu.config.json` file from the
requested project root.

Core owns the shared declarative configuration contracts and
`parseProjectConfiguration` validation. Parsing is independent of
filesystem access and does not execute configuration content.

The Node.js integration owns bounded file loading, configuration
location, diagnostic attribution and application of discovery and
resource acquisition settings.

Only the `discovery` and `resources` configuration sections are
supported. Unknown properties are rejected. Application identities
and contextual stylesheet assumptions are not filesystem configuration
settings.

```json
{
  "discovery": {
    "respectGitignore": true,
    "include": ["src/**"],
    "exclude": ["**/*.test.ts"],
    "languages": ["css", "html", "typescriptreact"],
    "maxFileBytes": 1048576
  }
}
```

All configuration properties are optional.

| Setting            | Default         | Description                                            |
| ------------------ | --------------- | ------------------------------------------------------ |
| `respectGitignore` | `true`          | Apply applicable Gitignore rules.                      |
| `include`          | Unrestricted    | Include files matching project-relative glob patterns. |
| `exclude`          | Empty array     | Exclude matching project-relative paths.               |
| `languages`        | Unrestricted    | Restrict selected language identifiers.                |
| `maxFileBytes`     | 1,048,576 bytes | Maximum size of an individual source file.             |

Explicit programmatic options override corresponding configuration
properties. Omitted properties use their defaults.

Language filtering restricts the identifiers returned by the
consumer's language selector. An empty inclusion or language
array selects no source documents.

The maximum file size must be a positive safe integer.

Configuration is declarative JSON. Unknown properties, invalid
values and unreadable configuration files produce error diagnostics.
Configuration files are limited to 1 MiB and are not executed.

Configuration is not inherited from ancestor directories or loaded
from nested project directories.

### Default exclusions

The following directory names are excluded at any depth:

- `node_modules`
- `.git`
- `.hg`
- `.svn`
- `dist`
- `build`
- `out`
- `coverage`
- `.turbo`
- `.cache`
- `.next`
- `.nuxt`
- `.output`
- `storybook-static`

Additional exclusion patterns are evaluated against project-relative
paths using forward slashes and native Node.js glob matching.

For example:

```typescript
{
  exclude: ['**/*.test.css', 'examples/**', '**/generated/**'],
  maxFileBytes: 2 * 1024 * 1024,
}
```

Custom exclusions extend the default exclusions rather than replacing
them.

Patterns ending in `/**` also match their corresponding directory
roots, allowing excluded subtrees to be skipped before traversal.

Non-excluded hidden directories remain eligible for discovery.
Wildcard matching follows the native Node.js glob behavior.

Configured glob patterns do not support Gitignore-style negation
or re-inclusion.

Inclusion patterns filter files without overriding built-in exclusions,
configured exclusions or applicable Gitignore rules.

### Gitignore integration

Applicable `.gitignore` files are respected by default.

Discovery uses the nearest Git repository boundary, identified by
a `.git` directory or file, to determine applicable ancestor rules.
Outside a Git repository, rule loading starts at the project root.

Nested ignore files apply relative to their containing directories.
Rules support Gitignore negation, directory-relative matching and
directory-only patterns. Descendants of excluded directories cannot
be re-included without re-including their parent directories.

Set `respectGitignore` to `false` to disable this behavior.
Built-in and configured exclusions remain active.

Global Git excludes, repository-local `info/exclude` rules and
tracked-file exceptions are not evaluated.

Ignore files are loaded using bounded reads with a 1 MiB limit.
Acquisition failures produce recoverable warning diagnostics.

### File loading

Only regular files selected by the language selector are loaded.

Symbolic links and other non-regular filesystem entries are skipped.
Symbolic links are also rejected as project roots.

Before reading a file, the loader checks its filesystem metadata.
It validates the opened file handle against the original file identity
and checks its size.

Content is read in bounded chunks, enforcing the configured byte
limit even if the file grows after its size has been checked.

File handles are closed after loading, including when reading fails.

### Discovery diagnostics

Filesystem problems are represented as analysis diagnostics with an
additional URI identifying the affected file or directory.

| Code                         | Meaning                                                 |
| ---------------------------- | ------------------------------------------------------- |
| `node-invalid-configuration` | Project configuration could not be loaded or validated. |
| `node-invalid-gitignore`     | An ignore file could not be loaded or parsed.           |
| `node-not-directory`         | The path is not a regular directory.                    |
| `node-unreadable-directory`  | The directory could not be read.                        |
| `node-not-regular-file`      | The source path is not a regular file.                  |
| `node-file-changed`          | The opened file identity or type changed.               |
| `node-file-too-large`        | The file exceeds the configured limit.                  |
| `node-unreadable-file`       | The source file could not be read.                      |

Invalid or unreadable project roots and invalid project
configuration produce error diagnostics.

Recoverable problems affecting individual files or subdirectories
produce warning diagnostics and do not prevent discovery from
continuing.

Unselected file types and excluded paths are skipped without
diagnostics.

## Filesystem document snapshots

The `createFilesystemDocumentProvider` operation acquires source
documents through project discovery and exposes them through the
shared `DocumentProvider` contract.

```mermaid
flowchart TD
    Directory[Project directory] --> Discovery[Project discovery]
    Selection[Language selector] --> Discovery
    Exclusions[Exclusion matcher] --> Discovery
    Discovery --> Loader[Bounded source loading]
    Loader --> Index[Source document index]
    Index --> Provider[Read-only document provider]
    Discovery --> Diagnostics[Acquisition diagnostics]
    Provider --> Snapshot[Filesystem snapshot]
    Diagnostics --> Snapshot
```

The snapshot retains the project root URI, document provider,
and acquisition diagnostics.

Its provider exposes read-only access to the acquired documents
and the exclusion policy recorded during discovery.

The `isExcluded(uri)` query identifies known excluded files and
paths within excluded directories without accessing the filesystem.
An excluded URI does not necessarily identify an existing file.

Subsequent filesystem changes do not automatically update the snapshot.

Consumers must acquire a new snapshot to observe filesystem changes.

## Filesystem resource resolution

The `createFilesystemResourceResolver` factory provides file URI
normalization for the shared local resource resolver.

Supported resource specifiers are resolved relative to their
importing document and restricted to the lexical project root.

Resolution does not read files, check filesystem existence,
or acquire missing documents.

The project analyzer determines target availability through its
document provider. Resources omitted by the acquisition policy
can be distinguished from missing resources.

Lexical URI containment does not establish physical filesystem
containment or provide a security sandbox.

## Programmatic analysis

```typescript
import { createFilesystemDocumentProvider, createFilesystemResourceResolver } from '@deansu/node'

const snapshot = await createFilesystemDocumentProvider('./project', {
  selectLanguageId: (relativePath) => (relativePath.endsWith('.css') ? 'css' : undefined),
})

const resolveSpecifier = createFilesystemResourceResolver(snapshot.rootUri)

console.log(snapshot.provider.list())
console.log(snapshot.diagnostics)
```

The document provider and resource resolver can be supplied directly
to the shared project analyzer.

See [project analysis](./project-analysis.md) for a complete
cross-language analysis example.

## CLI integration

The CLI delegates filesystem discovery and local resource resolution
to this package while retaining its own language selection and
diagnostic compatibility layer.

Discovered documents are registered with a source document index
and analyzed through the shared project analyzer.

Node.js discovery diagnostics use the `node-` code prefix and
`node` diagnostic source.

The CLI translates these to its existing `cli-` prefix and
`cli` diagnostic source.

See [CLI architecture](./cli.md) for command behavior and reporting.

## Current limitations

Filesystem integration does not currently provide:

- Automatic filesystem watching or snapshot refresh.
- Remote resource acquisition.
- Project configuration execution.
- Atomic filesystem snapshots.
- Project-wide memory or document count limits.

File identity checks and bounded reads reduce file-replacement and
oversized-file risks.

They do not constitute a security sandbox against concurrent
malicious filesystem modification.

Consumers remain responsible for selecting appropriate project
directories, source languages, and exclusions.

## Related architecture

- [Project analysis](./project-analysis.md)
- [Source document index](./source-document-index.md)
- [CLI architecture](./cli.md)
