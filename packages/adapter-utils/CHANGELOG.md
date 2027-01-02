# @deansu/adapter-utils

## Unreleased

### Minor Changes

- Preserve compilation-dependent stylesheet imports and share literal and unresolved dynamic import evidence construction.

- Share authored local module import and re-export discovery across framework adapters.
- Add reusable attribute, class composition and inline style evidence utilities.

- Declare module resolution semantics for discovered stylesheet imports.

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
