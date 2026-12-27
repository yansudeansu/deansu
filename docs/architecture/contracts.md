# Shared contracts

## Overview

The `@deansu/contracts` package defines the shared TypeScript
contracts used throughout Deansu.

It provides a common representation of source documents, adapter
capabilities, normalized findings, diagnostics, and analysis evidence.

The package contains type-only public exports and has no package
dependencies.

## Package boundaries

```mermaid
flowchart TD
    Framework[Framework adapters] --> Contracts["@deansu/contracts"]
    Styling[Styling adapters] --> Contracts
    Core["@deansu/core"] --> Contracts
    Node["@deansu/node"] --> Contracts
    Consumers[Consuming applications] --> Contracts
```

Arrows indicate dependencies on shared type contracts rather than
runtime execution order.

The contracts package remains independent of concrete parsers,
filesystem access, browser APIs, and analysis implementations.

## Contract groups

| Group                   | Responsibility                                                           |
| ----------------------- | ------------------------------------------------------------------------ |
| Source documents        | Document identity, content, positions, ranges, and locations.            |
| Document providers      | Read-only access to available source documents.                          |
| Adapter contracts       | Framework and styling analysis capabilities and results.                 |
| Markup                  | Normalized elements, attributes, and authored template structure.        |
| Components              | Component declarations, references, and source ownership.                |
| Inline styles           | Authored inline style properties and unresolved expressions.             |
| Styling                 | Selectors, declarations, rules, conditions, and scopes.                  |
| Resource references     | Embedded styles, external templates, external styles, and imports.       |
| Relationships           | Class references, custom property dependencies, and potential conflicts. |
| Styling boundaries      | Framework-specific boundary and scope attribute findings.                |
| Diagnostics             | Analysis status and reported problems.                                   |
| Evidence and provenance | The basis and origin of analysis findings.                               |

## Optional framework capabilities

Framework analysis results may provide component declarations,
component references, inline styles, external resource references,
and normalized markup structure.

Undefined optional findings indicate that the corresponding
information is unavailable. An empty collection indicates that
the capability was available but produced no findings.

Adapters are not required to implement every discovery capability.

Component ownership identifies an authored source location rather
than a runtime component instance.

## Design principles

- Preserve original source locations.
- Keep contracts independent of parser-specific representations.
- Preserve extensible language identifiers.
- Distinguish unavailable information from empty findings.
- Represent uncertainty explicitly.
- Separate resource discovery from acquisition.
- Separate authored source evidence from inferred relationships.
- Prefer read-only contracts for analysis information.

Read-only TypeScript contracts do not themselves enforce runtime
immutability. Snapshot creation and validation belong to the
analysis implementation.

## Validation

Public contracts are validated through compile-time type assertions
and the type checking of consuming packages.

## Related architecture

- [Unified style analysis model](./style-model.md)
- [Adapter architecture](./adapters.md)
- [Source document index](./source-document-index.md)
- [Project analysis](./project-analysis.md)
- [Shared analysis findings](./analysis-findings.md)
