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

| Code                        | Meaning                                        |
| --------------------------- | ---------------------------------------------- |
| `node-not-directory`        | Project path is not a regular directory.       |
| `node-unreadable-directory` | Directory could not be read.                   |
| `node-not-regular-file`     | Source path is not a regular file.             |
| `node-file-changed`         | Opened file identity or type changed.          |
| `node-file-too-large`       | Source file exceeds the configured byte limit. |
| `node-unreadable-file`      | Source file could not be read.                 |

Filesystem acquisition diagnostics use the node diagnostic
source.

Invalid or unreadable project roots produce error
diagnostics.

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

Consumers should inspect both diagnostic collections.

A complete project analysis result does not establish
that filesystem acquisition completed without problems.
