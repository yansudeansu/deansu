# @deansu/adapter-vue

## Unreleased

### Minor Changes

- Preserve compilation-dependent stylesheet imports and potential dynamic dependencies in native component scripts.

- Discover authored Vue application mounting in JavaScript and TypeScript, including supported application configuration chains, and expose a dedicated script interpreter entry point.
- Discover supported local module and stylesheet imports from component scripts.
- Extend template attribute, class binding and inline style evidence while preserving original source locations.

- Register Vue styling boundary interpretation through the
  optional framework adapter capability for contextual boundary
  collection in shared project analysis.

- Discover class references from supported string concatenation and
  template literal substitutions.
- Preserve independently identifiable class tokens within partially
  unresolved expressions and composed source mappings.
- Reuse shared class token extraction and primitive truthiness utilities.

- Preserve supported named and object-wide Vue attribute bindings
  in normalized markup.
- Discover static, possible and unresolved class references from
  supported Vue class binding expressions.
- Compose HTML attribute and JavaScript string source mappings
  to preserve original authored class locations.
- Discover authored single-file component declarations and
  potential component references.
- Preserve component ownership across markup, class findings,
  embedded stylesheets and external resource references.
- Extend contextual external template analysis with dynamic
  attributes and class binding findings.
- Add Babel expression parsing dependencies and align the
  Node.js engine requirement with their supported versions.

- Discover external template references in Vue single-file components.
- Support contextual analysis of external HTML templates while
  preserving component ownership and original source locations.
- Integrate external stylesheets and templates with shared project
  resource analysis.
- Preserve authored component ownership for static class references.
- Interpret supported functional deep, global and slotted selector
  syntax as potential styling boundaries.
- Identify potential component and slot scope attribute candidates
  without claiming verified compiler-generated identifiers.
- Expose additional selector argument grammar configuration for
  integration with styling adapters.

- Introduce static analysis of Vue single-file components using
  the shared framework adapter contracts.
  - Discover authored template elements and static attributes.
  - Discover static class references with original source locations.
  - Discover embedded stylesheets and external stylesheet references.
  - Preserve styling language identifiers and component scope metadata.
  - Report parser diagnostics and unsupported analysis conditions.
