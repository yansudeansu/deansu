---
title: Selectors and specificity
label: Selectors and specificity
description: Understand CSS selector analysis, specificity and optional structured selector patterns.
keywords:
  - CSS selectors
  - specificity
  - StyleSelector
  - SelectorSpecificity
  - includeSelectorPatterns
  - selectorArgumentPseudos
  - functional pseudo-classes
---

## Selectors and specificity

The adapter preserves authored selector text and calculates
specificity where the selector structure can be interpreted
reliably.

Selectors within a selector list are analyzed independently.

Functional pseudo-class arguments are not emitted as separate
top-level selectors, but authored class occurrences within
those arguments can be discovered.

Unsupported specificity calculations produce diagnostics rather
than fabricated specificity values.

Selector specificity does not establish that a selector matches
a particular element.

## Nested selectors

Both explicit and implicit CSS nesting are supported.

For example:

```css
.card {
  &:hover {
    color: blue;
  }

  .label {
    font-weight: bold;
  }
}
```

The nested selectors `&:hover` and `.label` each have a
specificity of `(0, 2, 0)`, including the enclosing selector's
specificity.

Deansu preserves the original selector text and source locations
without generating expanded selectors.

## Structured selector patterns

Enable `includeSelectorPatterns` through
`createCssAdapter` when structured selector patterns are needed.

Pattern availability depends on the supported selector syntax.

Additional functional pseudo-selector grammar can be configured
through `selectorArgumentPseudos`.

See [CSS analysis](/docs/styling/css) for adapter configuration
and the [normalized styling model](/docs/packages/contracts/styling)
for the shared selector contracts.
