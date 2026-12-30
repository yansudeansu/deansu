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

## Document providers

The `DocumentProvider` contract exposes read-only source document
access through `get()` and `list()`.

An optional `isExcluded(uri)` operation reports whether a resource
is excluded by the provider's acquisition policy.

An excluded URI does not necessarily identify an existing resource.
The contract remains independent of filesystem access and specific
configuration or exclusion mechanisms.

## Decoded source content

The `SourceOffsetRange` contract represents an inclusive start
offset and exclusive end offset relative to an authored source
fragment.

The `MappedSourceContent` contract associates a decoded string
value with its corresponding authored source ranges.

Each UTF-16 code unit in the decoded value has one corresponding
source range.

Multiple decoded code units can share an authored range.
Authored characters removed during decoding do not produce
corresponding decoded ranges.

An `EmbeddedStyleBlock` can optionally provide mapped content
through its `mappedContent` property when the analyzed stylesheet
differs from the original source fragment.

These contracts preserve mapping information without introducing
parser-specific representations or general compiler source maps.

See [adapter utilities](./adapter-utils.md) for shared decoding
operations and [adapter architecture](./adapters.md) for source
location translation.

## Stylesheet applicability and resolution

Embedded stylesheet blocks and external stylesheet references can provide
`StylesheetApplicability` evidence containing authored conditions and limitations.

Explicitly empty condition and limitation arrays indicate that no such evidence
was discovered. An absent applicability value indicates unavailable evidence.
Neither establishes runtime stylesheet activity.

`StylesheetLimitation` preserves a limitation kind, reason and original source
location.

`ResourceResolutionLimitation` identifies authored evidence that prevents
resource resolution and acquisition. Its absence does not authorize acquisition.

External stylesheet references can additionally declare a
`ResourceResolutionMode` of `relative-url` or `module`. An absent mode retains
the existing consumer resolution policy.

These contracts preserve static evidence independently of runtime rendering,
resource acquisition environments and contextual cascade computation.

## Optional framework capabilities

Framework analysis results may provide component declarations,
component references, inline styles, external resource references,
and normalized markup structure.

Undefined optional findings indicate that the corresponding
information is unavailable. An empty collection indicates that
the capability was available but produced no findings.

Contextual external template analysis results can also expose
optional authored component references through
`ExternalTemplateAnalysisResult.componentReferences`.

The same distinction between unavailable and empty findings applies.

Adapters are not required to implement every discovery capability.

Component ownership identifies an authored source location rather
than a runtime component instance.

Embedded stylesheet blocks and external stylesheet references
can preserve their authored component owner through an optional
`component` property.

Component ownership remains independent of styling scope.
An identified owner does not establish component-specific
stylesheet applicability.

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
