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

| Contract                        | Responsibility                                                 |
| ------------------------------- | -------------------------------------------------------------- |
| `SourceDocument`                | Represents a document provided for analysis.                   |
| `SourcePosition`                | Represents a position within a document.                       |
| `SourceRange`                   | Represents a range within a document.                          |
| `SourceOffsetRange`             | Represents a relative range within authored source content.    |
| `MappedSourceContent`           | Associates decoded content with authored source ranges.        |
| `SourceLocation`                | Identifies a range within a specific document.                 |
| `StyleSelector`                 | Represents an individual style selector.                       |
| `SelectorSpecificity`           | Represents CSS selector specificity.                           |
| `SelectorSubject`               | Represents explicit selector subject constraints.              |
| `StyleDeclaration`              | Represents a CSS property and its value.                       |
| `StyleRule`                     | Represents a style rule or contextual declaration group.       |
| `StyleCondition`                | Represents conditional styling contexts.                       |
| `StyleScope`                    | Represents the scope in which styling applies.                 |
| `StyleLayer`                    | Represents cascade layer information.                          |
| `StyleNestingContext`           | Represents an enclosing style rule.                            |
| `StyleProvenance`               | Describes the origin of styling information.                   |
| `ClassDefinition`               | Represents an individual class selector occurrence.            |
| `ClassReference`                | Represents a class referenced within source code.              |
| `MarkupElement`                 | Represents an element in normalized markup.                    |
| `MarkupDynamicAttribute`        | Represents an authored attribute expression or spread.         |
| `ComponentDeclaration`          | Represents a recognizable source-level component declaration.  |
| `ComponentReference`            | Represents an authored reference to a potential component.     |
| `InlineStyleFinding`            | Represents authored inline styling associated with an element. |
| `InlineStyleProperty`           | Represents a named inline style property.                      |
| `UnresolvedInlineStyle`         | Represents an unresolved inline style expression or member.    |
| `ClassReferenceRelationship`    | Connects a class definition to a reference.                    |
| `CustomPropertyContext`         | Represents styling context surrounding an occurrence.          |
| `CustomPropertyDefinition`      | Represents a custom property declaration.                      |
| `CustomPropertyReference`       | Represents a reference within a declaration value.             |
| `CustomPropertyFallback`        | Represents the authored fallback of a `var()` expression.      |
| `CustomPropertyDependency`      | Connects a reference to a potential definition.                |
| `CustomPropertyFindings`        | Groups discovered custom property occurrences.                 |
| `StyleConflictCandidate`        | Represents a selector and declaration within a rule.           |
| `StyleConflictComparison`       | Represents an individual conflict comparison result.           |
| `StyleConflictConditionOverlap` | Describes the conditional relationship between candidates.     |
| `PotentialStyleConflict`        | Represents potentially competing style declarations.           |
| `AnalysisEvidence`              | Describes the basis of an analysis finding.                    |

## Source locations

Source positions use the following conventions:

- Lines and columns are zero-based.
- Offsets are measured in UTF-16 code units.
- Range start positions are inclusive.
- Range end positions are exclusive.
- Documents are identified by their URI.

These conventions must remain consistent across adapters and
developer-facing integrations.

### Decoded source mapping

Source content may require decoding before it can be analyzed.

For example, a stylesheet embedded within a JavaScript string
can contain escape sequences that differ from the CSS text
provided to a styling adapter.

`MappedSourceContent` preserves the decoded value and a
`SourceOffsetRange` for each decoded UTF-16 code unit.

These ranges are relative to the original authored fragment
rather than the complete source document.

The ranges allow analysis locations in decoded content to be
translated back to the original authored representation.

Decoded content does not establish generated styling provenance.
The underlying findings can remain authored source evidence.

See [shared contracts](./contracts.md) for the mapping contracts
and [adapter architecture](./adapters.md) for their use in
embedded stylesheet analysis.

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

### Selector subjects

Selectors may also provide a `SelectorSubject` containing explicit
type name, ID, and pseudo-element constraints.

Each constraint is optional.

Pseudo-element information distinguishes between:

- Null: an ordinary element target.
- A string: an identified pseudo-element target.
- Undefined: target information is unavailable.

An undefined subject indicates unavailable or unsupported subject
information.

An empty subject represents available information without explicit
subject constraints.

Subject information supports conservative candidate comparison
without establishing complete selector matches.

### Declarations

Declarations represent the property, value, and importance separately.
Property and value locations may be provided for more precise source
navigation.

A normalized property name may be provided independently of the
authored property spelling.

Normalized names support property comparison without modifying
original source information.

Custom property names retain their case-sensitive identity.

Declarations are preserved in source order.

## Styling context

Style rules retain information about their surrounding conditions,
scopes, and cascade layers.

Conditions preserve their nesting order from outermost to innermost.

A media condition may additionally identify a known required
`screen` or `print` media type.

An undefined media type does not establish that a condition is
unrestricted or that conditions are compatible.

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

Inherited selectors retain their original source locations,
specificity values, and subject information even when their
declarations occur in a separate conditional context.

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

## Class definitions and references

A class definition represents an individual class selector occurrence
within a style rule.

Definitions preserve their own source locations, the containing
selector location, styling scopes, and provenance.

Class references distinguish between:

- Static: a class name is explicitly known from source code.
- Possible: a class name has been identified as a potential reference.
- Unresolved: an expression cannot currently be resolved to a class name.

Class names are represented without the selector's leading dot.

Adapters normalize language-specific escaping and character
references into class names while preserving original source
locations.

Repeated occurrences of the same class name remain distinct
source findings.

A `ClassReferenceRelationship` connects a class definition to a
named class reference and describes the evidence supporting that
relationship.

Unresolved references cannot directly participate in named class
definition relationships.

Name-based relationships do not establish that a stylesheet is
loaded, that a styling scope is applicable, or that a selector
matches an element.

A static reference does not guarantee that the class is present
at runtime.

See [class discovery](./class-discovery.md) for indexing and
relationship analysis.

## Authored markup and component ownership

Normalized markup can distinguish parsed document structure from
authored template structure.

Dynamic attributes preserve authored expressions and spreads
without establishing their runtime values.

A component declaration represents a statically recognizable
source-level implementation. It preserves its location, optional
name information, and analysis evidence.

A component reference represents an authored reference to a
potential component. It does not establish a connection to a
resolved component declaration.

Markup elements, class references, component references,
inline style findings, embedded stylesheet blocks, and external
template and stylesheet references may identify their owning
component through a source location.

The owning component and the associated finding can originate
from different source documents.

For example, findings from an external component template retain
their template source locations while identifying the referencing
component declaration as their owner.

A source document can contain multiple component declarations.
Component ownership does not imply runtime hierarchy, stylesheet
scope, or component instantiation.

Unavailable ownership remains undefined.

## Inline styles

An inline style finding associates authored styling information
with a markup element and, where available, its source component.

Entries preserve authored order and distinguish between:

- Static properties with supported literal values.
- Named properties with unresolved value expressions.
- Unresolved expressions or members without a statically known property.

Static values retain their source-level types: string, number,
boolean, or null.

Named properties preserve their property and value locations.
Unresolved expressions preserve their authored text and location.

Inline style findings remain distinct from normalized stylesheet
declarations. They do not establish serialized CSS values,
computed styles, or final runtime declaration priority.

## Custom properties

A custom property definition represents an individual custom property
declaration.

Definitions preserve the decoded property name, original name
location, complete normalized declaration and surrounding styling
context.

References represent individual occurrences of `var()` expressions
within declaration values.

References preserve the decoded property name, original name
location, complete function location, consuming declaration and
styling context.

Custom property names include their leading double hyphen and
are compared case-sensitively.

Fallback information distinguishes between:

- Undefined: no fallback was authored.
- Empty text: an explicitly empty fallback.
- Nonempty text: an authored fallback expression.

Fallback text is preserved rather than evaluated or normalized
into a computed value.

`CustomPropertyContext` reuses the surrounding selector, condition,
scope, layer, nesting and source location information of a style
rule or contextual declaration group.

A `CustomPropertyDependency` connects a reference to a potential
definition.

Multiple definitions of the same property remain distinct source
findings.

Custom property dependencies use inferred evidence because a
shared property name does not establish applicability, inheritance,
fallback selection or computed-value resolution.

See [CSS custom property dependency tracing](./custom-property-dependencies.md)
for indexing, graph traversal and potential cycle detection.

## Potential style conflicts

A `StyleConflictCandidate` represents an individual selector and
declaration within a normalized style rule.

Candidates preserve the original rule and its associated styling
context.

A `PotentialStyleConflict` connects two candidates that may declare
overlapping properties for the same styling subject.

Each finding identifies:

- Both candidates.
- Overlapping properties.
- Relative importance.
- Relative specificity.
- Conditional overlap.
- Inferred analysis evidence.

Comparison results distinguish between the first candidate, the
second candidate, equality, and unavailable comparison information.

Importance is known for normalized declarations.

Specificity comparison may be unknown.

Conditional overlap distinguishes between unconditional declarations,
shared conditions, and potentially overlapping conditions.

Individual comparison results do not identify a complete
cascade winner.

Potential conflicts always use inferred evidence.

A potential conflict does not establish that both selectors match
an element, that their stylesheets are loaded, or that an override
is unintended.

See [potential style conflict detection](./style-conflicts.md)
for candidate discovery, comparison behavior, and limitations.

## Analysis evidence

Analysis findings distinguish between three types of evidence:

- Source: directly established from source information.
- Inferred: derived from analysis rather than directly established.
- Runtime: associated with an identified runtime observation.

Provenance and evidence serve different purposes.

Provenance describes where styling information originates.
Evidence describes why an analysis finding was produced.

Source evidence may establish a shared class name between an
authored class definition and a static reference without establishing
a confirmed selector match.

Inferred evidence may connect custom property references with
candidate definitions without identifying the definition that
supplies a computed value.

Inferred evidence may also identify potentially competing style
declarations without establishing that they affect the same element
at runtime.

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
- Class indexing or relationship queries.
- Custom property indexing or dependency traversal.
- Custom property value resolution.
- Potential style conflict detection.
- Nested selector expansion.
- Framework-specific transformations.
- Runtime inspection.
- Complete CSS cascade resolution.

These responsibilities belong to separate analysis modules and adapters.

The model will evolve as additional styling systems and framework
integrations are implemented.

## Related analysis architecture

- [Static cascade analysis](./cascade-analysis.md)
- [Stylesheet resolution](./stylesheet-resolution.md)
