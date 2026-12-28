---
title: Filesystem resource resolution
label: Resource resolution
description: Resolve supported relative resource specifiers within a filesystem project root.
keywords:
  - createFilesystemResourceResolver
  - resource resolution
  - relative specifiers
  - file URI
  - project root
---

Filesystem resource resolution connects authored relative resource references to document identities.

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

The resolver returns a target URI or undefined.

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

See [programmatic project analysis](/docs/programmatic/projects).
