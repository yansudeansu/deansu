# @deansu/adapter-css

## Unreleased

### Minor Changes

- Extract structured attribute, functional and structural selector evidence.
- Support declaration list analysis and preserve available CSS value evidence.
- Discover authored custom property registrations and descriptor source locations.

- Support implicit CSS nesting, including relative selectors and
  nested rules within supported styling contexts.
- Preserve authored selector locations, specificity, declaration
  ordering and contextual class relationships across adapters.
- Reuse the default CSS parser while preserving configured
  selector grammar isolation without additional dependencies.

- Discover selector combinator syntax with available original source
  locations independently of supported selector patterns.
- Preserve empty functional pseudo-selector arguments as authored
  syntax evidence.

- Expose stylesheet import discovery through the shared styling
  adapter capability contracts.
- Discover pseudo-selector and attribute selector syntax with
  original source locations.
- Support configurable selector argument grammar while preserving
  existing CSS grammar handlers and adapter instance isolation.

## 0.2.0

### Minor Changes

- Introduce configurable CSS adapters with optional extraction of
  supported selector patterns.
- Support extraction of authored stylesheet imports, including source
  locations, modifiers and placement information.

### Patch Changes

- Updated dependencies
  - @deansu/contracts@0.2.0
  - @deansu/core@0.2.0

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
  - @deansu/core@0.1.0
