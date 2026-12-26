# Selector specificity analysis

## Overview

Selector specificity analysis determines the specificity of supported
CSS selectors without requiring selector matching, a document object
model, or runtime inspection.

The implementation is divided between parser-independent specificity
operations in `@deansu/core` and CSS-specific interpretation in
`@deansu/adapter-css`.

Specificity values are represented using the shared
`SelectorSpecificity` contract.

## Representation

Specificity is represented as a readonly tuple containing three
numeric components:

```typescript
type SelectorSpecificity = readonly [id: number, classLike: number, typeLike: number]
```

The components are compared lexicographically in descending priority.

A higher-priority component takes precedence over any number of
lower-priority components.

Specificity is not represented as a decimal number or a weighted sum.

Each selector in a selector list retains its own specificity.

## Architecture

| Package               | Responsibility                                 |
| --------------------- | ---------------------------------------------- |
| `@deansu/contracts`   | Defines the shared specificity representation. |
| `@deansu/core`        | Provides specificity tuple operations.         |
| `@deansu/adapter-css` | Interprets CSS selector structures.            |

The core package exposes the following parser-independent functions:

- `addSpecificities`: adds corresponding specificity components.
- `compareSpecificities`: compares specificity tuples.
- `maxSpecificity`: identifies the largest tuple in a collection.

The CSS adapter calculates specificity during selector normalization.

Parser-specific selector structures remain internal to the CSS adapter.

## Basic specificity

| Selector category       | Contribution |
| ----------------------- | ------------ |
| ID selector             | `[1, 0, 0]`  |
| Class selector          | `[0, 1, 0]`  |
| Attribute selector      | `[0, 1, 0]`  |
| Ordinary pseudo-class   | `[0, 1, 0]`  |
| Type selector           | `[0, 0, 1]`  |
| Ordinary pseudo-element | `[0, 0, 1]`  |
| Universal selector      | `[0, 0, 0]`  |
| Combinator              | `[0, 0, 0]`  |

Repeated selector occurrences contribute individually.

Namespace prefixes do not independently contribute to specificity.

Legacy single-colon pseudo-elements, including `:before`, `:after`,
`:first-line`, and `:first-letter`, are treated as pseudo-elements.

## Functional selectors

The calculator handles functional selectors whose specificity
requires interpretation of their arguments.

| Functional selector   | Calculation                                         |
| --------------------- | --------------------------------------------------- |
| `:is()`               | Largest argument specificity.                       |
| `:not()`              | Largest argument specificity.                       |
| `:has()`              | Largest relative argument specificity.              |
| `:where()`            | Zero for supported argument syntax.                 |
| `:nth-child()`        | Class-like contribution plus optional list maximum. |
| `:nth-last-child()`   | Class-like contribution plus optional list maximum. |
| `:nth-of-type()`      | Class-like contribution without an `of` clause.     |
| `:nth-last-of-type()` | Class-like contribution without an `of` clause.     |

Argument maxima are determined by comparing complete tuples,
not by selecting the maximum value of each component independently.

Functional selectors may contain recursively analyzed selectors.

Simple supported argument forms of `:lang()` and `:dir()` also
contribute ordinary pseudo-class specificity.

## Shadow DOM selectors

The calculation supports the following shadow DOM selector forms:

| Selector          | Calculation                                |
| ----------------- | ------------------------------------------ |
| `:host`           | Class-like contribution.                   |
| `:host()`         | Class-like contribution plus its argument. |
| `:host-context()` | Class-like contribution plus its argument. |
| `::slotted()`     | Type-like contribution plus its argument.  |

The functional forms require a supported compound selector argument.

Calculating specificity does not establish that a selector is used
within a valid shadow tree context.

## CSS nesting

Nested style rules calculate specificity using their enclosing
style rule's selector list.

An explicit nesting selector uses the greatest specificity among
the enclosing selectors.

Implicit nesting includes the same parent specificity when
the selector is interpreted as relative to the enclosing rule.

For example:

```css
#app,
.card {
  &:hover {
    color: blue;
  }

  & .icon {
    display: block;
  }
}
```

The authored selectors retain their individual specificity values.

| Selector  | Specificity |
| --------- | ----------- |
| `#app`    | `[1, 0, 0]` |
| `.card`   | `[0, 1, 0]` |
| `&:hover` | `[1, 1, 0]` |
| `& .icon` | `[1, 1, 0]` |

Parent specificity propagates through successive nesting levels.

A nesting selector outside an enclosing style rule has zero
specificity when the absence of an enclosing rule is known.

Inherited declaration groups retain the original selectors'
individual specificity values.

The calculator does not expand nesting selectors or construct
replacement selector strings.

## CSS scopes

A CSS scope establishes a boundary for specificity calculation.

The specificity of scope-defining selectors is not added to
enclosed style rules.

For selectors directly within a CSS scope, the nesting selector
contributes zero specificity, while an explicit `:scope`
pseudo-class contributes class-like specificity.

For example:

```css
@scope (#app) {
  .card {
    color: red;
  }

  & .icon {
    color: blue;
  }

  :scope .label {
    display: block;
  }
}
```

| Selector        | Specificity |
| --------------- | ----------- |
| `.card`         | `[0, 1, 0]` |
| `& .icon`       | `[0, 1, 0]` |
| `:scope .label` | `[0, 2, 0]` |

A style rule nested within another style rule inside the scope
uses its immediate enclosing rule's specificity.

Declarations directly within a CSS scope would require a generated
scope rule representation. Such declarations are currently reported
as unsupported rather than being associated with an incorrect
enclosing selector.

## Unresolved specificity

An undefined specificity indicates that a reliable result cannot
currently be produced.

Undefined specificity must not be interpreted as zero specificity.

The calculator conservatively returns an undefined result when:

- A selector contains an unsupported AST structure.
- A functional selector argument cannot be interpreted reliably.
- A required parent specificity is unavailable.
- A selector contains unsupported combinator syntax.
- A selector list contains an unresolved specificity required
  for its maximum.

Unsupported arguments are not silently discarded from forgiving
selector lists during specificity analysis.

This conservative behavior also applies to unsupported arguments
within `:where()`.

The CSS adapter retains authored selector text and source locations
when specificity cannot be resolved.

The `css-unsupported-specificity` diagnostic identifies the affected
selector.

## Parser limitations

Specificity calculation depends on the selector structure supplied
by the CSS parser.

CSS Tree 3.2.1 has confirmed parsing limitations for certain implicit
nesting forms, including:

```css
#app {
  .icon {
    color: red;
  }
}
```

```css
#app {
  > button {
    color: red;
  }
}
```

Similar limitations occur with implicit nesting within CSS scopes
that are themselves nested inside a style rule.

The calculator supports implicit nesting when the corresponding
selector structure is available.

The adapter does not modify authored source code to work around
parser limitations.

Parser recovery and diagnostics remain responsible for handling
syntax that cannot be parsed into a supported selector structure.

## Validation

Specificity analysis is validated through:

- Parser-independent specificity operation tests.
- Specification-based selector calculation tests.
- Functional selector and shadow DOM tests.
- Explicit and implicit nesting tests.
- CSS scope boundary tests.
- Unsupported syntax and defensive AST tests.
- Public CSS adapter integration tests.
- Parser limitation regression tests.

Runtime coverage measures exercised implementation paths rather
than complete CSS specification conformance.

## Current limitations

Specificity analysis does not currently perform:

- Selector matching.
- Complete selector grammar and validity checking.
- Resolution of all functional pseudo-classes and pseudo-elements.
- Browser-specific selector support detection.
- Framework-specific selector transformations.
- Nested selector expansion.
- Scope proximity comparison.
- Complete CSS cascade resolution.

Unsupported functionality includes `::part()`, other unrecognized
functional selectors, and argument forms that cannot be interpreted
reliably.

Non-functional pseudo-selector names are counted structurally and
are not checked against a complete registry of supported names.

Specificity alone does not determine the winning CSS declaration.

## References

The implementation is informed by the following specifications
and working drafts:

- [Selectors Level 4](https://www.w3.org/TR/selectors-4/)
- [CSS Nesting Module Level 1](https://drafts.csswg.org/css-nesting-1/)
- [CSS Cascading and Inheritance Module Level 6](https://drafts.csswg.org/css-cascade-6/)
- [CSS Shadow Module Level 1](https://drafts.csswg.org/css-shadow-1/)

## Related analysis architecture

- [Static cascade analysis](./cascade-analysis.md)
