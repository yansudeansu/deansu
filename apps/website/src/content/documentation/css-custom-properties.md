---
title: CSS custom property analysis
label: Custom properties
description: Discover CSS custom property definitions, references and authored fallback expressions.
keywords:
  - CustomPropertyDefinition
  - CustomPropertyReference
  - CustomPropertyFindings
  - custom properties
  - fallback expressions
  - var()
---

The CSS adapter discovers custom property occurrences
through `result.customProperties`.

## Definitions and references

Custom property names retain their case-sensitive identity.
References inside nested functions and fallback expressions
can be discovered independently.

For example:

```css
:root {
  --brand: blue;
}

.card {
  color: var(--brand, var(--fallback, red));
}
```

The stylesheet contains a definition of `--brand` and
references to `--brand` and `--fallback`.

## Fallback expressions

Absent fallbacks and explicitly empty fallbacks remain
distinguishable.

```css
.card {
  color: var(--brand);
  background: var(--surface,);
}
```

The first reference has no fallback. The second contains
an explicitly empty fallback.

## Potential dependencies

Use the core analysis engine to connect definitions with
references and investigate potential dependencies.

The adapter does not determine computed runtime values.

See [tracing custom properties](/docs/guides/custom-properties)
and [analysis finding contracts](/docs/packages/contracts/findings).
