# @deansu/adapter-utils

## Unreleased

### Minor Changes

- Expose shared static stylesheet import discovery through
  `discoverStyleImports` for framework adapters.

- Expose shared class token extraction for normalized and mapped strings.
- Expose conservative primitive truthiness classification.
- Analyze mapped string composition while preserving independently
  identifiable class tokens and unresolved fragment ranges.

- Introduce shared JavaScript string source mapping for framework
  adapters, preserving original source ranges across supported
  escape sequences and template literal newline normalization.
- Expose reusable string mapping utilities and shared source
  mapping types.

- Introduce shared attribute value source mapping for framework adapters,
  preserving original source ranges when decoding HTML character references.
