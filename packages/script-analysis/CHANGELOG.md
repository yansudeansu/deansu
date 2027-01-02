# Changelog

## Unreleased

### Fixed

- Preserve compilation-dependent stylesheet imports, supported literal dynamic dependencies, and unresolved dynamic requests through shared extraction and composition.

- Preserve source-located unresolved completion evidence, including unsupported wrappers, alongside confirmed application entries for completion-based bootstrap APIs.

- Correct bootstrap binding classification for exported runtime declarations, local value exports, external re-exports and type-only exports.

### Added

- Support completion-based bootstrap identities, API-specific argument validation, and opt-in promise operation discovery.
- Share lexical module-binding usage evidence across bootstrap interpreters, distinguishing unrelated names and shadowed bindings from runtime mutations and potential escapes.

- Add shared module-level bootstrap discovery with import-binding validation, independent factory occurrence tracking, and source-located unresolved bootstrap diagnostics.
- Shared script parsing with language-specific syntax support and authored
  source diagnostics.
- Shared discovery of authored module and stylesheet imports.
- Configurable framework interpreter composition with finding-level provenance.
- Framework-specific capability dispatch through a composed script adapter.
