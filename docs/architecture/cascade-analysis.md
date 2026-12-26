# Static cascade analysis

## Overview

The `@deansu/core` package provides framework-independent
operations for investigating declaration priority against
elements represented in source documents.

Static cascade analysis builds upon the unified style model
defined in `@deansu/contracts`.

The analysis does not require a browser, rendered DOM,
or framework-specific runtime.

## Responsibilities

The analysis is divided into separate responsibilities:

- Selector pattern extraction.
- Selector matching.
- Declaration priority ranking.
- Color inheritance analysis.
- Stylesheet order resolution.

Parser-specific knowledge remains within the styling adapter.

Framework-independent analysis belongs to the core package.

Consuming applications are responsible for presenting findings
and communicating their limitations.

## Selector patterns

The CSS adapter extracts structured selector patterns from
supported CSS selectors.

These patterns complement existing selector information,
including source locations, specificity and selector subjects.

Selector patterns provide a parser-independent representation
that can be evaluated against normalized markup elements.

Unsupported selector syntax must not be interpreted as a
confirmed match.

## Selector matching

Selector matching is implemented in:

`packages/core/src/selector-match.ts`

The matching operation evaluates supported selector patterns
against source elements and their structural relationships.

Matching operates on normalized markup rather than a live DOM.

Interactive states and unsupported selector constructs limit
the conclusions that static matching can establish.

## Declaration priority

Declaration ranking is implemented in:

`packages/core/src/declaration-priority.ts`

The `rankPropertyDeclarations` operation evaluates declarations
that may affect a requested property on a source element.

Supported candidates are ranked according to:

1. Declaration importance.
2. Selector specificity.
3. Resolved source order.

When multiple selectors from the same selector list match an
element, the highest matching specificity is considered.

Ranking distinguishes between:

- The leading declaration.
- Lower-priority declarations and their comparison reasons.
- Conditional candidates.
- Unsupported candidates.

The leading declaration represents an inferred priority within
the supported analysis model.

It does not represent a confirmed browser-computed value.

## Property overlap

Declaration ranking considers relationships between CSS
properties, including supported shorthand and longhand
relationships.

Property overlap alone does not establish that a declaration
can be fully evaluated.

Unsupported shorthand effects remain explicit limitations
rather than being silently interpreted as resolved values.

## Color inheritance

Color inheritance analysis is implemented in:

`packages/core/src/color-inheritance.ts`

The analysis investigates supported color declarations along
the ancestor hierarchy of a source element.

Declarations associated with ancestors remain distinguishable
from declarations that directly affect the selected element.

An ancestor declaration does not compete directly with a
declaration applied to the selected element.

Inheritance analysis is currently limited to supported color
scenarios.

It is not a general-purpose CSS computed-value engine.

## Stylesheet order

Declaration ranking depends on the order of the supplied
style rules.

Consumers that analyze multiple stylesheets must establish
their applicable stylesheet sequence before ranking
declarations.

The core stylesheet resolution operation provides a shared
foundation for resolving supported local imports.

Document discovery order must not be confused with cascade
source order.

## Relationship to conflict detection

Potential style conflict detection identifies declarations
that could compete with one another.

Static declaration ranking investigates priority for a
specific source element and property.

These operations serve different purposes.

A potential conflict does not establish an actual override,
and a lower-priority declaration is not necessarily a problem.

## Analysis evidence

Static cascade analysis must preserve the distinction between:

- Information directly observed in source documents.
- Relationships and priorities inferred from source information.
- Behavior confirmed through runtime observation.

Source locations allow consuming applications to connect
analysis findings to their original declarations.

## Current limitations

Static cascade analysis does not implement the complete
browser cascade or computed-value model.

Current limitations include:

- Unsupported selector patterns.
- Runtime-dependent selector states.
- Conditional rule evaluation.
- Cascade layer ordering.
- Nested and scoped rule contexts.
- Unsupported shorthand evaluation.
- General property inheritance.
- Runtime-generated styles and markup.

These limitations must remain visible to consuming applications.

Unsupported or conditional candidates must not be presented
as confirmed lower-priority declarations.

## Design principles

- Keep analysis independent of browser APIs.
- Keep parser-specific structures outside the core.
- Preserve source locations.
- Separate matching from declaration ranking.
- Distinguish source order from document discovery order.
- Represent uncertainty explicitly.
- Avoid claiming runtime behavior from static evidence.
