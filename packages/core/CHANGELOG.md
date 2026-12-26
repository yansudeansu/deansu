# @deansu/core

## Unreleased

### Minor Changes

- Introduce embedded source location mapping for unchanged,
  contiguous source fragments.
- Introduce potential cross-component styling relationships based
  on interpreted boundaries and indexed class occurrences.
- Preserve selector syntax metadata and selector patterns in
  immutable analysis snapshots.

- Preserve external stylesheet references in immutable framework
  analysis snapshots, including source locations and styling scopes.

## 0.2.0

### Minor Changes

- Introduce shared analysis findings for consistent class, custom property
  and potential style conflict reporting across developer tools.
- Support matching of supported selector patterns against markup elements.
- Introduce inferred declaration ranking based on importance, specificity
  and source order.
- Support tracing of color inheritance through markup relationships.
- Introduce local stylesheet import resolution with dependency ordering
  and unresolved or cyclic import handling.
- Expose comparable property names for style conflict analysis.

### Patch Changes

- Updated dependencies
  - @deansu/contracts@0.2.0

## 0.1.0

### Minor Changes

- Initial release of the framework-independent Deansu analysis engine.

  Includes shared source and style contracts, HTML and CSS analysis,
  selector specificity, class discovery, custom property dependency
  tracing, potential style conflict detection, and incremental
  document indexing.

### Patch Changes

- Updated dependencies
  - @deansu/contracts@0.1.0
