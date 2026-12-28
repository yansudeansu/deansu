---
title: Filesystem resource resolution
label: Resource resolution
description: Resolve local resource references and selectively acquire workspace and installed package resources.
keywords:
  - createFilesystemResourceResolver
  - createFilesystemResourceAcquisition
  - package exports
  - workspace resources
  - dependency resources
  - resource resolution
  - relative specifiers
  - file URI
  - project root
---

Filesystem resource resolution connects authored resource
references to document identities. Selective resource
acquisition additionally loads referenced package documents.

## Filesystem resource resolution

### createFilesystemResourceResolver

Creates a resource specifier resolver for a filesystem
project root.

```typescript
import { createFilesystemResourceResolver } from '@deansu/node'

const resolveSpecifier = createFilesystemResourceResolver('file:///project')

console.log(resolveSpecifier('./tokens.css', 'file:///project/styles/main.css'))
```

The resolver interprets supported relative resource
specifiers using file URI normalization.

In this example, the target URI is
file:///project/styles/tokens.css.

Supported relative references can navigate between
directories within the configured project root.

References resolving outside that root are rejected.

Remote URLs, package aliases and other unsupported
specifier forms are not resolved.

The resolver returns a structured resolution result.

Supported references return a `resolved` result containing
a target URI. Unsupported references return an `unsupported`
result.

It does not:

- Read source files.
- Check whether target files exist.
- Acquire missing resources.
- Resolve package or bundler aliases.
- Establish physical filesystem containment.

The project analyzer determines target availability
through its document provider. Excluded resources can be
distinguished from missing resources when the provider
supplies an exclusion policy.

## Selective package resource acquisition

### createFilesystemResourceAcquisition

Creates a resource acquisition service for one project analysis.

```typescript
import { discoverProject, createFilesystemResourceAcquisition } from '@deansu/node'

const selectLanguageId = (relativePath: string) =>
  relativePath.endsWith('.css') ? 'css' : undefined

const discovery = await discoverProject('./project', {
  selectLanguageId,
})

const acquisition = await createFilesystemResourceAcquisition({
  discovery,
  selectLanguageId,
})
```

Pass `acquisition.acquireResource` as the `acquireResource`
option of the core project analyzer.

Inspect `acquisition.diagnostics` after analysis to identify
filesystem problems encountered during resource acquisition.

### Package references

Package acquisition supports:

- Unscoped and scoped package names.
- Supported package exports and subpath exports.
- Stylesheet entry points declared through the `style` field
  when package exports are absent.
- Direct package subpaths when package exports are absent.
- Relative references within acquired packages.

Package exports are evaluated using stylesheet-oriented
conditions. Unexported package subpaths are not accessed
when an exports field restricts access.

Existing discovered local resources take precedence over package lookup.

### Workspace and dependency boundaries

Package lookup follows installed package links within the
workspace boundary. The nearest supported workspace marker
determines this boundary, falling back to the analyzed root.

Canonical filesystem paths are used to avoid acquiring
duplicate documents through package symlinks.

Package targets must remain within their physical package
roots. Package roots must remain within the workspace boundary.

Acquired documents include package provenance identifying
their origin, package name and package root URI.

### Acquisition policies

Workspace and dependency acquisition are enabled by default.
Both can be disabled independently through
[project configuration](/docs/configuration).

Dependency and generated-output directories remain excluded
from initial discovery.

Selective package acquisition permits referenced resources
from these directories while respecting configured exclusions
and applicable file size limits.

Each acquisition service limits package resolution attempts
to 4096, newly acquired documents to 1024 and acquired source
content to 32 MiB.

These limits apply to selective acquisition rather than the
entire project analysis.

### Current limitations

Package resource acquisition does not provide:

- Complete Node.js or bundler resolution emulation.
- Custom bundler aliases or executable resolution configuration.
- Remote resource acquisition or package installation.
- Recursive scanning of installed dependencies.

Filesystem containment checks do not constitute a complete
security sandbox.

See [programmatic project analysis](/docs/programmatic/projects).
