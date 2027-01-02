# @deansu/adapter-angular

## Unreleased

### Added

- Discover authored standalone and module bootstrap operations, including independent platform completions and supported promise chains.

### Minor Changes

- Preserve shared compilation-dependent and dynamic dependency evidence in standalone and composed Angular analysis.

- Reuse shared script-analysis module-binding validation while preserving existing Angular binding behavior.
- Expose an Angular script interpreter supporting TypeScript and TSX composition while preserving standalone adapter behavior.
- Reuse document-specific class binding scope evidence during composed external template interpretation without reparsing the importing script.

- Preserve contextual class binding, structural and inline style evidence across supported templates.
- Discover authored local module dependencies for shared project analysis.

- Discover potential component references from authored hyphenated
  HTML element names in inline and external Angular templates.
- Preserve original element and name locations, source evidence
  and independent component ownership.
- Exclude Angular built-in template elements, non-HTML elements
  and non-bindable descendants from component reference discovery.
- Expose authored references without resolving component selectors
  or inferring runtime component relationships.

- Discover static module-level stylesheet imports independently
  of Angular component stylesheet metadata.
- Preserve authored resource locations and distinguish ordinary
  stylesheet imports from CSS Module references.

- Register Angular styling boundary interpretation through the
  optional framework adapter capability for contextual boundary
  collection in shared project analysis.

- Discover class references from supported string concatenation and
  template literal substitutions in class binding expressions.
- Preserve independently identifiable class tokens within partially
  unresolved expressions and original template source ranges.
- Reuse shared class token extraction and primitive truthiness utilities.

- Resolve statically recognizable Angular view encapsulation metadata
  for embedded and external component stylesheets.
  - Represent default and explicit emulated encapsulation through
    component scopes.
  - Represent unencapsulated styling through global scopes and
    supported Shadow DOM modes through shadow-root scopes.
  - Preserve unknown scopes and report unresolved encapsulation.
  - Preserve authored component ownership independently of scope.
- Expose Angular-specific selector boundary interpretation through
  `analyzeAngularStyleBoundaries`.
  - Discover supported host, host-context and legacy deep syntax
    within the associated component styling context.
  - Preserve original selector, boundary and argument locations
    without transforming authored selectors.

- Introduce static analysis of Angular TypeScript component documents
  using the shared framework adapter contracts.
  - Discover recognizable component declarations and supported
    component metadata.
  - Analyze inline and contextual external templates.
  - Discover authored elements, static attributes and dynamic
    attribute expressions.
  - Discover static, possible and unresolved class references
    from supported class bindings and expressions.
  - Discover embedded stylesheets and external template and
    stylesheet references.
  - Preserve original source locations across decoded strings
    and external documents.
  - Preserve authored component ownership independently of
    stylesheet scope information.
  - Report unsupported metadata, recoverable parser diagnostics
    and failed analysis conditions.
- Integrate Angular documents with shared project resource analysis
  without executing application code or compiling Angular templates.

### Fixed

- Retain incomplete and unsupported module bootstrap diagnostics alongside valid completions on the same platform.
