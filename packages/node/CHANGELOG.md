# @deansu/node

## Unreleased

### Minor Changes

- Support declarative project configuration through `deansu.config.json`,
  with explicit programmatic options taking precedence.
- Respect applicable Gitignore rules by default, including nested
  rules, negation and applicable ancestor rules.
- Support configurable inclusion patterns, exclusions, language
  selection and individual source file size limits.
- Rename the discovery option `exclusions` to `exclude`.
- Report invalid configuration and ignore file acquisition diagnostics.
- Preserve discovery exclusion information in filesystem document
  snapshots.

- Introduce reusable Node.js filesystem integration for Deansu.
  - Discover supported source documents with configurable language
    selection and filesystem exclusions.
  - Load source documents with bounded file reads and recoverable
    acquisition diagnostics.
  - Provide filesystem-backed document snapshots for project analysis.
  - Resolve supported local resource references within a project root.
