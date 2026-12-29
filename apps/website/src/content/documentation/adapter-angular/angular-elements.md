---
title: 'Angular elements and class references'
label: 'Elements and class references'
description: 'Inspect authored Angular template elements, attributes, class references and original source locations.'
keywords:
  - 'Angular'
  - 'Angular templates'
  - 'elements'
  - 'markup structure'
  - 'attributes'
  - 'class bindings'
  - 'ngClass'
  - 'class references'
  - 'dynamic expressions'
  - 'source mapping'
---

The Angular adapter exposes authored template elements and class
references through `result.elements` and `result.classReferences`.

See the [normalized markup model](/docs/packages/contracts/markup)
for the shared TypeScript contracts.

## Markup structure

The adapter normalizes authored template elements, attributes,
element namespaces and available parent-child relationships.

Authored element names retain their original casing.

Template elements such as `ng-template` preserve their authored
template content separately from ordinary element children.

Element relationships describe authored template structure rather
than the hierarchy of a rendered document.

Component elements do not establish the markup produced by
their referenced component implementations.

Supported hyphenated HTML element names can also produce potential
component reference findings. See
[Angular component analysis](/docs/frameworks/angular/components)
for discovery rules and limitations.

## Attributes and class references

Static attributes retain their normalized values and available
source locations.

Dynamic attribute expressions preserve their authored expressions
without evaluating their runtime values.

Static class attributes are analyzed using HTML ASCII whitespace
separation.

For example:

```html
<article class="card featured card"></article>
```

The adapter discovers three authored class references.
Repeated class names at different source locations remain
distinct findings.

Class references can also be discovered from supported class
bindings, class attribute bindings, individual class toggles,
`ngClass` bindings and class interpolation.

Static class references do not establish that a class is active
at runtime or that a complete CSS selector matches an element.

See [finding class usages](/docs/guides/class-usages) for
cross-document class investigation.

## Class expressions

The Angular adapter distinguishes static, possible and unresolved
class references.

| Expression                                 | Available analysis                                                 |
| ------------------------------------------ | ------------------------------------------------------------------ |
| `class="card"`                             | Static reference to `card`.                                        |
| `[class]="'card'"`                         | Static reference to `card`.                                        |
| `[attr.class]="'card'"`                    | Static reference to `card`.                                        |
| `[class.active]="true"`                    | Static reference to `active`.                                      |
| `[class.active]="false"`                   | No reference to `active`.                                          |
| `[class.active]="available"`               | Possible reference to `active`.                                    |
| `[ngClass]="['card', 'featured']"`         | Static references to `card` and `featured`.                        |
| `[ngClass]="{ active: available }"`        | Possible reference to `active`.                                    |
| `[class]="active ? 'active' : 'inactive'"` | Possible references to `active` and `inactive`.                    |
| `[class]="active && 'active'"`             | Unresolved expression `active` and possible reference to `active`. |
| `[class]="primary \|\| 'card'"`            | Unresolved expression `primary` and possible reference to `card`.  |
| `class="card {{ 'featured' }}"`            | Static references to `card` and `featured`.                        |
| `class="card-{{ variant }}"`               | Unresolved class expression.                                       |
| `[class]="getClassName()"`                 | Unresolved expression.                                             |

Supported string concatenation and template literal substitutions
can also contribute class references.

```html
<div [class]="'card-' + 'active'"></div>
<div [class]="`card ${variant} active`"></div>
```

The first binding produces a static reference to `card-active`.
The second preserves static references to `card` and `active`,
together with an unresolved reference to `variant`.

Supported conditional and logical expressions are analyzed
without evaluating component state or executing application code.

Supported array and object expressions can provide class
references through class and `ngClass` bindings.

Class attribute bindings and class interpolation do not use
the same collection analysis as class and `ngClass` bindings.

Unsupported expressions remain available as unresolved references
with their authored expression text and source locations.

Possible references identify potential class names rather than
confirmed runtime class values.

## Component ownership

Class references, component references and normalized elements
can retain the source location of their authored component owner.

A source document can contain multiple component implementations.

An external template can be associated with multiple component
declarations through independent contextual analysis results.

Each interpretation retains the original template source locations
and its corresponding component owner.

See [Angular component analysis](/docs/frameworks/angular/components)
for component discovery and source-level ownership.

For templates stored in separate source documents, see
[external resources](/docs/frameworks/angular/resources).

## Character references and source mapping

Angular template attribute values can contain character references
that change their decoded representation.

```html
<div class="card&#32;featured"></div>
```

Inline templates declared in TypeScript can also contain
escaped characters:

```typescript
import { Component } from '@angular/core'

@Component({
  template: '<div class="card\u0020featured"></div>',
})
class StatusCard {}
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

An unavailable template structure is distinguished from an
empty template structure through the optional `elements` property.

The optional `componentReferences` property similarly distinguishes
unavailable discovery from an available but empty reference
collection.

Failed analysis returns diagnostics without claiming successful
template discovery.

See [analysis results and diagnostics](/docs/programmatic/results)
for result interpretation and source position conventions.
