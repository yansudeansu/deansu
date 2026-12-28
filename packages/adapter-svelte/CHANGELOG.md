# @deansu/adapter-svelte

## Unreleased

### Minor Changes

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
