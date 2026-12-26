# @deansu/adapter-vue

## Unreleased

### Minor Changes

- Introduce static analysis of Vue single-file components using
  the shared framework adapter contracts.
  - Discover authored template elements and static attributes.
  - Discover static class references with original source locations.
  - Discover embedded stylesheets and external stylesheet references.
  - Preserve styling language identifiers and component scope metadata.
  - Report parser diagnostics and unsupported analysis conditions.
