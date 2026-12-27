# @deansu/adapter-vue

## Unreleased

### Minor Changes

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
