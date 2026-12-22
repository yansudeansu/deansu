# Unified style analysis model

## Overview

The unified style analysis model provides a framework-independent
representation of styling information.

It is defined in `@deansu/contracts` and serves as a shared language
between parsers, framework adapters, the analysis engine, and
developer-facing tools.

## Design principles

- Framework independence.
- Source traceability.
- Immutable data structures.
- Strict TypeScript contracts.
- Explicit representation of uncertainty.
- Separation of static analysis and runtime observations.
- Extensibility without unnecessary abstraction.

## Data model

| Contract                     | Responsibility                                       |
| ---------------------------- | ---------------------------------------------------- |
| `SourceDocument`             | Represents a document provided for analysis.         |
| `SourcePosition`             | Represents a position within a document.             |
| `SourceRange`                | Represents a range within a document.                |
| `SourceLocation`             | Identifies a range within a specific document.       |
| `StyleSelector`              | Represents an individual style selector.             |
| `SelectorSpecificity`        | Represents CSS selector specificity.                 |
| `StyleDeclaration`           | Represents a CSS property and its value.             |
| `StyleRule`                  | Groups selectors, declarations, and styling context. |
| `StyleCondition`             | Represents conditional styling contexts.             |
| `StyleScope`                 | Represents the scope in which styling applies.       |
| `StyleLayer`                 | Represents cascade layer information.                |
| `StyleProvenance`            | Describes the origin of styling information.         |
| `ClassDefinition`            | Represents a class defined within a selector.        |
| `ClassReference`             | Represents a class referenced within source code.    |
| `ClassReferenceRelationship` | Connects a class definition to a reference.          |
| `AnalysisEvidence`           | Describes the basis of an analysis finding.          |

## Source locations

Source positions use the following conventions:

- Lines and columns are zero-based.
- Offsets are measured in UTF-16 code units.
- Range start positions are inclusive.
- Range end positions are exclusive.
- Documents are identified by their URI.

These conventions must remain consistent across adapters and
developer-facing integrations.

## Selectors and declarations

A style rule contains selectors and declarations.

Selector specificity may be unavailable until specificity analysis
has been performed.

Declarations represent the property, value, and importance separately.
Property and value locations may be provided for more precise source
navigation.

## Styling context

Style rules retain information about their surrounding conditions,
scopes, and cascade layers.

Conditions preserve their nesting order.

Scopes describe boundaries such as global styles, component styles,
CSS Modules, CSS scopes, and shadow roots.

Cascade layer information distinguishes between:

- Undefined: layer information is unavailable.
- Empty array: the rule is known to be unlayered.
- Named layers: the rule belongs to named cascade layers.
- Anonymous layers: a layer whose name is null.

Context information does not, by itself, determine the winning
CSS declaration.

## Provenance

Styling information may be:

- Authored: directly originating from source code.
- Generated: produced by a transformation or generation process.
- Unknown: the origin cannot currently be determined.

Generated styles can retain original source locations to support
future source map and transformation analysis.

## Class references

Class references distinguish between:

- Static: a class name is explicitly known from source code.
- Possible: a class name has been identified as a potential reference.
- Unresolved: an expression cannot currently be resolved to a class name.

Class names are represented without the selector's leading dot.

A static reference does not guarantee that the class is present
at runtime or that its associated selector matches an element.

Unresolved references cannot directly participate in named class
definition relationships.

## Analysis evidence

Analysis findings distinguish between three types of evidence:

- Source: directly established from source information.
- Inferred: derived from analysis rather than directly established.
- Runtime: associated with an identified runtime observation.

Provenance and evidence serve different purposes.

Provenance describes where styling information originates.
Evidence describes why an analysis finding was produced.

Static analysis must not present inferred relationships as
confirmed runtime behavior.

## Validation

Public contracts are validated through compile-time type assertions
under `packages/contracts/tests`.

The contracts package does not depend on framework-specific parsers,
browser APIs, or runtime analysis implementations.

## Current limitations

The model does not itself perform:

- CSS parsing.
- Selector matching.
- Specificity calculations.
- Framework-specific transformations.
- Runtime inspection.
- Complete CSS cascade resolution.

These responsibilities belong to separate analysis modules and adapters.

The model will evolve as additional styling systems and framework
integrations are implemented.
