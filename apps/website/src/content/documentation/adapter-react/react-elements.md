---
title: 'React elements and class references'
label: 'Elements and class references'
description: 'Inspect authored JSX elements, attributes, class references and original source locations.'
keywords:
  - 'React'
  - 'JSX'
  - 'TSX'
  - 'elements'
  - 'markup structure'
  - 'attributes'
  - 'className'
  - 'class references'
  - 'dynamic expressions'
  - 'source mapping'
---

The React adapter exposes authored JSX elements and class references
through `result.elements` and `result.classReferences`.

See the [normalized markup model](/docs/packages/contracts/markup)
for the shared TypeScript contracts.

## Markup structure

The adapter normalizes authored JSX elements, attributes and
available parent-child relationships.

Authored element names retain their original casing.

JSX fragments do not introduce additional normalized elements.
Their authored children can participate in the surrounding
markup structure.

Element relationships describe authored template structure rather
than the hierarchy of a rendered document.

Component elements do not establish the markup produced by
their referenced component implementations.

## Attributes and class references

Static attributes retain their normalized values and available
source locations.

Dynamic attribute expressions and spread attributes preserve
their authored expressions without evaluating their runtime values.

Class references are discovered from `className` attributes
using HTML ASCII whitespace separation.

For example:

```jsx
<article className="card featured card" />
```

The adapter discovers three authored class references.
Repeated class names at different source locations remain
distinct findings.

Class references are returned in original source order.

Static class references do not establish that a class is active
at runtime or that a complete CSS selector matches an element.

See [finding class usages](/docs/guides/class-usages) for
cross-document class investigation.

## Class expressions

The React adapter distinguishes static, possible and unresolved
class references.

| Expression                                   | Available analysis                                                 |
| -------------------------------------------- | ------------------------------------------------------------------ |
| `className="card"`                           | Static reference to `card`.                                        |
| `className={'card'}`                         | Static reference to `card`.                                        |
| ``className={`card`}``                       | Static reference to `card`.                                        |
| `className={active ? 'active' : 'inactive'}` | Possible references to `active` and `inactive`.                    |
| `className={active && 'active'}`             | Unresolved expression `active` and possible reference to `active`. |
| `className={primary \|\| 'card'}`            | Unresolved expression `primary` and possible reference to `card`.  |
| `className={styles.card}`                    | Unresolved expression.                                             |
| `className={getClassName()}`                 | Unresolved expression.                                             |

Supported string concatenation and template literal substitutions
can also contribute class references.

```jsx
<div className={'card-' + 'active'} />
<div className={`card ${variant} active`} />
```

The first expression produces a static reference to `card-active`.
The second produces static references to `card` and `active`,
together with an unresolved reference to `variant`.

Composition helper calls remain unresolved.

Supported conditional and logical expressions are analyzed
without evaluating their conditions or executing application code.

Unsupported expressions remain available as unresolved references
with their authored expression text and source locations.

Possible references identify potential class names rather than
confirmed runtime class values.

## Component ownership

Class references and normalized elements can retain the source
location of their authored component owner.

A source document can contain multiple component implementations.

See [React component analysis](/docs/frameworks/react/components)
for component discovery and source-level ownership.

## Character references and source mapping

JSX attribute values can contain character references that
change their decoded representation.

```jsx
<div className="card&#32;featured" />
```

JavaScript string expressions can contain escaped characters:

```jsx
<div className={'card\u0020featured'} />
```

Both examples contain references to the classes `card` and
`featured`.

The adapter maps decoded values back to their original source
ranges.

This allows consumers to navigate to authored class references
without treating decoded text offsets as original source offsets.

Unavailable or inconsistent source locations are not replaced
with fabricated ranges.

## Source locations and diagnostics

Authored elements, attributes and class references retain
original source locations where available.

Recoverable parsing problems can produce partial results
without discarding all available findings.

An unavailable markup structure is distinguished from an
empty markup structure through the optional `elements` property.

Failed analysis returns diagnostics without claiming successful
markup discovery.

See [analysis results and diagnostics](/docs/programmatic/results)
for result interpretation and source position conventions.
