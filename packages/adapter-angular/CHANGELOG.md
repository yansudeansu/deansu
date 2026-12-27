# @deansu/adapter-angular

## Unreleased

### Minor Changes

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
