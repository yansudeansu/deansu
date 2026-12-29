---
title: Analysis adapter contracts
label: Adapter contracts
description: Understand styling and framework adapter interfaces, analysis results and resource references.
keywords:
  - AdapterMetadata
  - StylingAdapter
  - FrameworkAdapter
  - AnalysisStatus
  - ExternalTemplateAnalyzer
  - analyzeStyleBoundaries
  - resource references
---

Adapter contracts define how source languages are analyzed and normalized into the shared data model.

## Adapter contracts

| Export                           | Purpose                                                    |
| -------------------------------- | ---------------------------------------------------------- |
| `AdapterMetadata`                | Adapter identity and supported language identifiers.       |
| `AdapterAnalysisResult`          | Shared document identity, status and diagnostics.          |
| `AnalysisStatus`                 | Complete, partial or failed analysis.                      |
| `StylingAdapter`                 | Analysis of styling languages and systems.                 |
| `StylingAnalysisResult`          | Normalized styling findings.                               |
| `FrameworkAdapter`               | Analysis of framework components and markup documents.     |
| `FrameworkAnalysisResult`        | Normalized framework findings.                             |
| `ExternalTemplateAnalyzer`       | Optional contextual external template analysis capability. |
| `ExternalTemplateAnalysisResult` | Findings from contextual external template analysis.       |

Styling and framework adapters expose distinct adapter kinds.

Both accept a `SourceDocument` and can return their analysis
result synchronously or asynchronously.

### Styling analysis results

| Property           | Contents                                    |
| ------------------ | ------------------------------------------- |
| `documentUri`      | Analyzed document identity.                 |
| `status`           | Analysis outcome.                           |
| `diagnostics`      | Reported analysis problems and limitations. |
| `rules`            | Normalized style rules.                     |
| `classDefinitions` | Authored class selector occurrences.        |
| `imports`          | Optional stylesheet import findings.        |
| `customProperties` | Optional custom property findings.          |

### Framework analysis results

| Property                     | Contents                                    |
| ---------------------------- | ------------------------------------------- |
| `documentUri`                | Analyzed document identity.                 |
| `status`                     | Analysis outcome.                           |
| `diagnostics`                | Reported analysis problems and limitations. |
| `classReferences`            | Discovered class references.                |
| `styleBlocks`                | Embedded stylesheet information.            |
| `elements`                   | Optional normalized markup structure.       |
| `componentDeclarations`      | Optional component declaration findings.    |
| `componentReferences`        | Optional authored component references.     |
| `inlineStyles`               | Optional authored inline style findings.    |
| `externalStyleReferences`    | Optional external stylesheet references.    |
| `externalTemplateReferences` | Optional external template references.      |

An unavailable optional finding category is different from
an available category containing no findings.

For example, undefined element information indicates that
the normalized structure is unavailable. An empty element
array indicates that no elements were discovered.

The same distinction applies to component declarations,
component references, inline styles and external resource
references.

The availability of these categories depends on the adapter
and the analyzed source document.

### Contextual external template analysis results

The optional `FrameworkAdapter.externalTemplates` capability
analyzes external templates in the referencing component's context.

| Property              | Contents                                    |
| --------------------- | ------------------------------------------- |
| `documentUri`         | Analyzed template document identity.        |
| `status`              | Analysis outcome.                           |
| `diagnostics`         | Reported analysis problems and limitations. |
| `classReferences`     | Discovered class references.                |
| `elements`            | Optional normalized markup structure.       |
| `componentReferences` | Optional authored component references.     |

Component references preserve their original template source
locations and available ownership of the referencing component.

An undefined `componentReferences` property indicates unavailable
discovery. An empty array indicates that discovery was available
but produced no references.

Not every external template analyzer supports component reference
discovery.

## Framework styling boundary analysis

A `FrameworkAdapter` can optionally provide the
`analyzeStyleBoundaries` capability.

The capability receives normalized `StyleRule` entries and
their surrounding `StyleScope` entries. It returns
`StyleBoundaryFindings` using framework-specific semantics.

An undefined capability indicates that boundary interpretation
is unavailable. This differs from an available capability
that returns no boundary findings.

The core project analyzer uses this capability to collect
contextual selector boundary interpretations for associated
component stylesheets.

See [analysis finding contracts](/docs/packages/contracts/findings)
for the shared boundary finding types.

## Resource references

| Export                      | Purpose                                                                                   |
| --------------------------- | ----------------------------------------------------------------------------------------- |
| `EmbeddedStyleBlock`        | Stylesheet language, content location, scopes and optional decoded content and ownership. |
| `ExternalStyleReference`    | Authored external stylesheet reference, scopes and optional component ownership.          |
| `ExternalTemplateReference` | Authored external template reference and component association.                           |
| `StylesheetImport`          | Authored stylesheet import, placement and optional modifiers.                             |

Embedded stylesheet blocks can expose decoded content through
the optional `mappedContent` property.

The mapping allows styling findings to retain original source
locations even when the stylesheet contains escaped characters.

Embedded blocks and external stylesheet references can expose
component ownership through the optional `component` property.

Component ownership is independent of styling scope.

External resource references describe authored information.

They do not establish that a target exists, has been resolved,
or participates in runtime styling.

Stylesheet import placement distinguishes leading and late
imports without establishing complete CSS validity.
