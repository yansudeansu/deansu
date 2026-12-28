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
  - gitignore
  - respectGitignore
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

Default exclusions apply to initial discovery.

Referenced package resources can be acquired selectively
from dependency and generated-output directories without
traversing those directories during discovery.

Configured exclusions continue to apply to package resources
within the analyzed project root.

See [resource resolution](/docs/packages/node/resolution)
for package acquisition policies.

### Custom patterns

Custom patterns use native Node.js glob matching against
project-relative paths with forward slashes.

Patterns ending in a slash followed by two asterisks
also match their corresponding directory roots.

This allows excluded directory trees to be skipped before
their contents are traversed.

Configured glob patterns do not support Gitignore-style
negation or re-inclusion.

Hidden directories remain eligible unless excluded.
Wildcard matching follows native Node.js glob behavior.

### Gitignore rules

Project discovery respects applicable `.gitignore` files
by default.

Rules are loaded from the nearest Git repository boundary
and from directories traversed during discovery. Outside
a Git repository, rule loading starts at the project root.

Nested ignore files apply relative to their containing
directories and support negation and re-inclusion.
An excluded directory must be re-included before its
descendants can be re-included.

Set `respectGitignore` to `false` in
[project configuration](/docs/configuration) or programmatic
discovery options to disable Gitignore filtering.

Built-in and configured exclusions remain active.

Global Git excludes, repository-local `info/exclude` rules
and tracked-file exceptions are not evaluated.

Ignore files are limited to 1 MiB. Files that cannot be
loaded produce warning diagnostics.

The `createExclusionMatcher` function itself does not
load or apply Gitignore files.

Consumers should explicitly exclude private, generated
or otherwise inappropriate source directories.
