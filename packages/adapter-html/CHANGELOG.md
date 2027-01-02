# @deansu/adapter-html

## Unreleased

### Minor Changes

- Discover standalone HTML application entry evidence from authored document elements without treating fragments as application entries.
- Discover authored external classic and module script references in HTML documents while preserving source locations and unsupported resource URL limitations.

- Provide authored inline style content and element evidence for contextual cascade analysis.

- Discover authored HTML stylesheet links, preserving reference order, source locations, applicability evidence and resolution limitations.

### Patch Changes

- Reuse shared attribute value source mapping from
  `@deansu/adapter-utils` while preserving existing HTML analysis behavior.

## 0.2.0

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
