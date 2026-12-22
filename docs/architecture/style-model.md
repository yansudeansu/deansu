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

| Contract                     | Responsibility                                           |
| ---------------------------- | -------------------------------------------------------- |
| `SourceDocument`             | Represents a document provided for analysis.             |
| `SourcePosition`             | Represents a position within a document.                 |
| `SourceRange`                | Represents a range within a document.                    |
| `SourceLocation`             | Identifies a range within a specific document.           |
| `StyleSelector`              | Represents an individual style selector.                 |
| `SelectorSpecificity`        | Represents CSS selector specificity.                     |
| `StyleDeclaration`           | Represents a CSS property and its value.                 |
| `StyleRule`                  | Represents a style rule or contextual declaration group. |
| `StyleCondition`             | Represents conditional styling contexts.                 |
| `StyleScope`                 | Represents the scope in which styling applies.           |
| `StyleLayer`                 | Represents cascade layer information.                    |
| `StyleNestingContext`        | Represents an enclosing style rule.                      |
| `StyleProvenance`            | Describes the origin of styling information.             |
| `ClassDefinition`            | Represents a class defined within a selector.            |
| `ClassReference`             | Represents a class referenced within source code.        |
| `ClassReferenceRelationship` | Connects a class definition to a reference.              |
| `AnalysisEvidence`           | Describes the basis of an analysis finding.              |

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

Each selector may include a `SelectorSpecificity` tuple consisting
of three components:

- ID specificity.
- Class-like specificity.
- Type-like specificity.

Specificity distinguishes between:

- Undefined: specificity has not been calculated or cannot be
  resolved reliably.
- `[0, 0, 0]`: specificity is known to be zero.
- Other tuples: specificity has been calculated for the selector.

Individual selectors retain their own specificity values rather
than sharing a single value for the entire selector list.

Specificity comparison is lexicographic.

See [selector specificity analysis](./selector-specificity.md)
for calculation behavior.

Declarations represent the property, value, and importance separately.
Property and value locations may be provided for more precise source
navigation.

Declarations are preserved in source order.

## Styling context

Style rules retain information about their surrounding conditions,
scopes, and cascade layers.

Conditions preserve their nesting order from outermost to innermost.

Scopes describe boundaries such as global styles, component styles,
CSS Modules, CSS scopes, and shadow roots.

Cascade layer information distinguishes between:

- Undefined: layer information is unavailable.
- Empty array: the rule is known to be unlayered.
- Named layers: the rule belongs to named cascade layers.
- Anonymous layers: a layer whose name is null.

Context information does not, by itself, determine the winning
CSS declaration.

## CSS nesting

Nested style rules preserve their enclosing selectors and source
locations in outermost-to-innermost order.

Nesting information distinguishes between:

- Undefined: nesting information is unavailable.
- Empty array: the rule has no enclosing style rules.
- Populated array: the rule has one or more enclosing style rules.

Selectors may be explicitly authored for a rule or inherited from
an enclosing rule, such as when declarations occur within a nested
conditional block.

Selector origin distinguishes between:

- Authored: selectors are explicitly defined for the represented rule.
- Inherited: selectors originate from an enclosing rule.
- Undefined: selector origin information is unavailable.

The source location of a normalized style rule identifies the represented
rule or contextual declaration group.

Inherited selectors retain their original source locations and
specificity values even when their declarations occur in a separate
conditional context.

Specificity analysis may incorporate enclosing selectors and
scope boundaries without expanding authored selector text.

Nested selector expansion and complete cascade resolution are separate
analysis responsibilities.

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
- Nested selector expansion.
- Framework-specific transformations.
- Runtime inspection.
- Complete CSS cascade resolution.

These responsibilities belong to separate analysis modules and adapters.

The model will evolve as additional styling systems and framework
integrations are implemented.
