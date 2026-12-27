---
title: Rules and styling contexts
label: Rules and styling contexts
description: Understand normalized CSS rules, declarations, nesting and surrounding styling contexts.
keywords:
  - StyleRule
  - StyleDeclaration
  - CSS nesting
  - cascade layers
  - CSS scopes
  - media conditions
  - declarations
  - styling contexts
---

The CSS adapter normalizes authored style rules and declarations
while preserving their original source locations.

## Rules and declarations

Style rules contain selectors, declarations and their surrounding
styling contexts.

Declarations retain property names, values, importance and
available source locations.

Nested rules and inherited declaration groups retain their
enclosing rule information.

See the [normalized styling model](/docs/packages/contracts/styling)
for the shared TypeScript contracts.

## Example

Consider the following stylesheet:

```css
:root {
  --brand: #2457a7;
}

.card {
  color: var(--brand);

  &:hover {
    color: var(--hover-color, blue);
  }
}

@media print {
  .card {
    color: black;
  }
}
```

Deansu can discover the authored class definitions, custom property
definitions and references, nested rules, declaration values, and
media conditions.

The analysis does not determine whether a card is currently hovered
or whether the print stylesheet applies at runtime.

## Styling contexts

The adapter preserves the following styling contexts:

| At-rule           | Representation       |
| ----------------- | -------------------- |
| `@media`          | Media condition.     |
| `@supports`       | Supports condition.  |
| `@container`      | Container condition. |
| `@starting-style` | Other condition.     |
| `@layer`          | Cascade layer.       |
| `@scope`          | CSS scope.           |

Nested contexts are retained with their associated rules.

The adapter does not evaluate media features, container sizes,
feature support, or complete cascade layer ordering.

CSS scope boundaries are considered during supported specificity
analysis. Scope root and boundary selectors do not contribute
their specificity to enclosed rules.
