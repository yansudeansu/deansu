# @deansu/cli

## Unreleased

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
