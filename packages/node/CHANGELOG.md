# @deansu/node

## Unreleased

### Minor Changes

- Respect relative URL resolution semantics without package-name fallback during filesystem resource acquisition.

- Support selective workspace and installed dependency resource
  acquisition through `createFilesystemResourceAcquisition`.
- Resolve supported package exports, stylesheet entry points
  and package-relative resource references.
- Preserve package provenance and deduplicate resources reached
  through installed package symlinks.
- Support independent workspace and dependency acquisition policies.
- Enforce package containment, configured exclusions and bounded
  resource acquisition limits.

- Support declarative project configuration through `deansu.config.json`,
  with explicit programmatic options taking precedence.
- Reuse Core's shared configuration contracts and validation while
  preserving bounded loading and filesystem diagnostics.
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
