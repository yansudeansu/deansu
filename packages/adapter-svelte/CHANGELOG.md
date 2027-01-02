# @deansu/adapter-svelte

## Unreleased

### Added

- Provide a composed script interpreter for authored mounting and hydration operations with static mounting-target validation.

### Minor Changes

- Preserve compilation-dependent stylesheet imports and potential dynamic dependencies in module and instance scripts.

- Extend template attribute, class directive and inline style evidence for contextual analysis.
- Preserve supported authored local module dependencies.

- Discover static stylesheet module imports in module and instance scripts through shared adapter utilities.

- Register Svelte styling boundary interpretation through the
  optional framework adapter capability for contextual boundary
  collection in shared project analysis.

- Discover class references from supported string concatenation and
  template literal substitutions.
- Preserve independently identifiable class tokens within partially
  unresolved expressions and existing attribute override uncertainty.
- Reuse shared class token extraction and primitive truthiness utilities.

- Introduce static analysis of Svelte components using the shared
  framework adapter contracts.
- Discover authored template elements, static attributes and
  supported dynamic attributes.
- Discover static, possible and unresolved class references from
  class attributes, class directives and supported class expressions.
- Preserve original source locations for markup, class findings
  and embedded stylesheets.
- Discover authored component declarations and potential
  component references.
- Preserve authored component ownership and stylesheet
  language identifiers.
- Interpret supported Svelte global selector syntax as potential
  styling boundaries.
- Integrate embedded stylesheets and supported stylesheet imports
  with shared project analysis.
- Report parser diagnostics and unsupported analysis conditions.

### Fixed

- Reject statically invalid mounting and hydration options and targets through transparent TypeScript expressions while preserving opaque options.
