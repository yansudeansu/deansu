# @deansu/cli

## Unreleased

### Added

- Include Angular and Svelte bootstrap discovery in composed script analysis.

### Minor Changes

- Register Vue script interpretation alongside React and Angular in composed script analysis.
- Use composed script analysis for framework interpretation across
  JavaScript, TypeScript, JSX and TSX source documents.

- Reuse shared source language detection from `@deansu/core`,
  including ordinary JavaScript source discovery and acquisition
  for framework analysis.

- Automatically acquire supported referenced workspace and dependency
  resources without recursively scanning installed packages.
- Include package provenance in acquired document metadata.
- Report recoverable resource acquisition diagnostics while preserving
  existing command-line and exit code conventions.

- Support project configuration and automatic Gitignore filtering
  through shared filesystem discovery.
- Report invalid configuration, ignore file acquisition problems
  and excluded resource references while preserving existing
  command-line and exit code conventions.

- Integrate React, Vue, Angular and Svelte project analysis
  through the shared project analyzer.
- Analyze supported embedded stylesheets, external templates,
  external stylesheets and stylesheet imports.
- Report component findings, dynamic class references,
  contextual styling findings and resource relationships.
- Introduce compact JSON report schema version 3 with indexed
  style conflict candidate references, effective document status
  and contextual template metadata.
- Preserve unsupported stylesheet language identifiers during
  project discovery.
- Require Node.js 24.15.0 or later within the 24.x release line,
  or Node.js 26 or later.

### Patch Changes

- Reuse shared filesystem discovery and source loading from
  `@deansu/node` while preserving existing command-line behavior.

## 0.2.0

### Minor Changes

- Introduce the Deansu command-line interface for analyzing local projects.

  - Discover supported HTML and CSS source files.
  - Apply filesystem exclusions and report recoverable discovery problems.
  - Analyze projects using the shared analysis engine.
  - Report class definitions and references, custom property dependencies
    and potential style conflicts.
  - Provide human-readable and structured JSON reports.
  - Provide help, version information and exit codes distinguishing
    complete, failed and partial analysis.

### Patch Changes

- Updated dependencies
  - @deansu/adapter-css@0.2.0
  - @deansu/adapter-html@0.2.0
  - @deansu/contracts@0.2.0
  - @deansu/core@0.2.0
