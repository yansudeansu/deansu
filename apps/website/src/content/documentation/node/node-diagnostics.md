---
title: Filesystem acquisition diagnostics
label: Acquisition diagnostics
description: Interpret filesystem acquisition diagnostics separately from analysis diagnostics.
keywords:
  - ProjectDiscoveryDiagnostic
  - acquisition diagnostics
  - node-file-too-large
  - node-unreadable-file
  - filesystem warnings
---

Acquisition diagnostics describe problems encountered while discovering or loading source documents.

## Acquisition diagnostics

The `ProjectDiscoveryDiagnostic` contract extends the
shared analysis diagnostic contract with a required URI.

The URI identifies the affected file or directory.

| Code                                    | Meaning                                                 |
| --------------------------------------- | ------------------------------------------------------- |
| `node-invalid-configuration`            | Project configuration could not be loaded or validated. |
| `node-invalid-gitignore`                | An ignore file could not be loaded or parsed.           |
| `node-not-directory`                    | Project path is not a regular directory.                |
| `node-unreadable-directory`             | Directory could not be read.                            |
| `node-not-regular-file`                 | Source path is not a regular file.                      |
| `node-file-changed`                     | Opened file identity or type changed.                   |
| `node-file-too-large`                   | Source file exceeds the configured byte limit.          |
| `node-resource-acquisition-unavailable` | Package resource acquisition could not be initialized.  |
| `node-resource-acquisition-limit`       | A selective resource acquisition limit was reached.     |
| `node-unreadable-file`                  | Source file could not be read.                          |

Filesystem acquisition diagnostics use the node diagnostic
source.

Invalid or unreadable project roots and invalid project
configuration produce error diagnostics.

Ignore file acquisition problems produce warning diagnostics.

Recoverable problems affecting individual files or
subdirectories produce warning diagnostics.

Excluded paths, unselected languages and non-regular
entries skipped during discovery do not produce diagnostics.

### Acquisition and analysis results

Filesystem acquisition diagnostics remain separate from
the core project's analysis diagnostics.

For example, an oversized stylesheet can produce a
filesystem warning during acquisition and a missing
resource diagnostic during subsequent project analysis.

A reference to an excluded resource can produce a
`core-resource-excluded` warning during project analysis.
Exclusion does not establish that the referenced file exists.

Consumers should inspect discovery diagnostics, selective
resource acquisition diagnostics and analysis diagnostics.

Selective resource acquisition diagnostics are available
from the acquisition service after project analysis.

A complete project analysis result does not establish
that filesystem acquisition completed without problems.
