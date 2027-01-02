# @deansu/adapter-react

## Unreleased

### Minor Changes

- Preserve shared compilation-dependent and dynamic dependency evidence in standalone and composed React analysis.

- Discover authored React root rendering and hydration in composed JavaScript and TypeScript analysis, including JSX and TSX.
- Expose a React script interpreter for shared script analysis while preserving standalone adapter behavior.
- Reuse shared script parsing and authored import discovery during composed analysis.

- Preserve authored local module dependencies and supported JSX and TSX class evidence.
- Extend inline style normalization for contextual declaration analysis.

- Discover class references from supported string concatenation and
  template literal substitutions.
- Preserve independently identifiable class tokens within partially
  unresolved expressions, including authored ranges and component ownership.
- Reuse shared class token extraction utilities.

- Reuse shared JavaScript string source mapping utilities while
  preserving existing class reference analysis and source locations.

- Introduce static analysis of React JSX and TSX documents using
  the shared framework adapter contracts.
  - Discover authored elements, static attributes, dynamic attribute
    expressions and spreads.
  - Discover static, possible and unresolved class references with
    original source locations.
  - Discover source-level component declarations, authored component
    references and identifiable component ownership.
  - Discover inline style properties, static values and unresolved
    expressions while preserving authored entry order.
  - Discover external stylesheet references with language identifiers,
    original source locations and available styling scope information.
  - Distinguish ordinary stylesheet imports from CSS Module references
    without resolving module bindings.
  - Report recoverable parser diagnostics and failed analysis conditions.
- Integrate React documents with shared project resource analysis
  without executing application code or establishing runtime component
  hierarchies.
