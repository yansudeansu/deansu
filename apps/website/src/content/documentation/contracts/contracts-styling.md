---
title: Normalized styling model
label: Styling model
description: Understand normalized style rules, declarations, selectors, styling contexts and provenance.
keywords:
  - StyleRule
  - StyleDeclaration
  - StyleSelector
  - SelectorSpecificity
  - StyleScope
  - StyleCondition
  - StyleProvenance
  - StyleLayer
  - InlineStyleFinding
  - InlineStyleProperty
  - UnresolvedInlineStyle
---

The styling model provides shared representations of styling information across analysis adapters.

## Styling model

| Export                | Purpose                                                  |
| --------------------- | -------------------------------------------------------- |
| `StyleRule`           | Normalized style rule or contextual declaration group.   |
| `StyleDeclaration`    | Property, value, importance and provenance.              |
| `StyleSelector`       | Authored selector and available normalized information.  |
| `SelectorSpecificity` | Specificity tuple in ID, class-like and type-like order. |
| `SelectorSubject`     | Known constraints on a selector's subject.               |
| `SelectorCompound`    | Supported selector compound and preceding combinator.    |
| `SelectorTest`        | Supported constraint within a selector compound.         |
| `SelectorPseudo`      | Authored pseudo-class or pseudo-element syntax.          |
| `SelectorArgument`    | Authored functional selector argument.                   |
| `SelectorAttribute`   | Authored attribute selector syntax.                      |
| `SelectorCombinator`  | Discovered combinator syntax and source location.        |

Normalized selectors can contain optional specificity,
subject, pattern, pseudo-selector, attribute and combinator information.

Combinator syntax evidence preserves discovered combinator names
and available original source locations independently of supported
selector patterns.

The availability of this information depends on the adapter
and its supported syntax.

Selector patterns and subject constraints do not represent
complete runtime selector matching.

Declarations preserve authored property names and can expose
normalized names for semantic comparison.

Ordinary CSS property names use ASCII case normalization.
Custom property names retain their case-sensitive identity.

## Inline styles

| Export                  | Purpose                                                                        |
| ----------------------- | ------------------------------------------------------------------------------ |
| `InlineStyleFinding`    | Authored inline styling associated with a markup element.                      |
| `InlineStyleProperty`   | A named property with a static value or unresolved expression.                 |
| `UnresolvedInlineStyle` | An expression or object member without a statically established property name. |

An inline style finding retains its source location, associated
element location, optional component ownership and authored
entry order.

Named properties retain separate property and value locations.

Static values retain their source-level types: string, number,
boolean or null.

Unresolved entries retain authored expression text and source
locations.

Inline style findings do not establish serialized CSS values,
effective runtime style objects or computed declarations.

## Styling contexts and provenance

| Export                | Purpose                                                 |
| --------------------- | ------------------------------------------------------- |
| `StyleCondition`      | Authored condition controlling potential applicability. |
| `StyleScope`          | Boundary restricting potential style applicability.     |
| `StyleLayer`          | Named or anonymous cascade layer.                       |
| `StyleNestingContext` | Enclosing style rule information.                       |
| `StyleProvenance`     | Authored, generated or unknown styling origin.          |

The scope contract supports the following kinds:

| Kind          | Meaning                                       |
| ------------- | --------------------------------------------- |
| `global`      | Global styling context.                       |
| `component`   | Component-associated styling boundary.        |
| `css-module`  | Stylesheet module identity.                   |
| `css-scope`   | Authored CSS scope boundary.                  |
| `shadow-root` | Shadow root boundary with optional ownership. |
| `unknown`     | Unavailable scope interpretation.             |

These contracts allow adapters to represent different styling
systems without changing the shared data model.

Component ownership does not independently establish a styling
boundary. A component-associated stylesheet can have an unknown
or global styling scope.

A shared stylesheet can also participate in multiple component
contexts while retaining its original source locations.

The core component relationship queries evaluate available
styling scopes against consumer context without treating
unknown scopes as global.

See [analysis results and diagnostics](/docs/programmatic/results)
for interpreting styling scope compatibility.

The presence of a contract does not establish that an existing
adapter implements every represented capability.
