---
title: Path exclusions
label: Path exclusions
description: Configure default and additional filesystem exclusion patterns.
keywords:
  - createExclusionMatcher
  - exclusions
  - glob patterns
  - excluded directories
  - default exclusions
---

Path exclusions control which filesystem entries are considered during project discovery.

## Path exclusions

### createExclusionMatcher

Creates a predicate for checking project-relative paths
against default and additional exclusion patterns.

```typescript
import { createExclusionMatcher } from '@deansu/node'

const isExcluded = createExclusionMatcher(['**/*.test.css', 'examples/**', '**/generated/**'])

console.log(isExcluded('node_modules/package/index.css'))
console.log(isExcluded('examples/demo.css'))
console.log(isExcluded('src/styles.css'))
```

Additional patterns extend the default exclusions rather
than replacing them.

### Default exclusions

The following names are excluded at any directory depth:

| Category         | Excluded names                     |
| ---------------- | ---------------------------------- |
| Dependencies     | node_modules                       |
| Version control  | .git, .hg, .svn                    |
| Build output     | dist, build, out, storybook-static |
| Test output      | coverage                           |
| Caches           | .turbo, .cache                     |
| Framework output | .next, .nuxt, .output              |

Matching is based on the final path segment, so entries
with these names are excluded regardless of their type.

### Custom patterns

Custom patterns use native Node.js glob matching against
project-relative paths with forward slashes.

Patterns ending in a slash followed by two asterisks
also match their corresponding directory roots.

This allows excluded directory trees to be skipped before
their contents are traversed.

Gitignore-style negation and re-inclusion are not supported.

Hidden directories are not automatically excluded unless
they match a default or custom exclusion.

Consumers should explicitly exclude private, generated
or otherwise inappropriate source directories.
