---
title: Tracing custom properties
label: Custom properties
description: Follow CSS variable dependencies and investigate unresolved references and dependency cycles.
keywords:
  - CSS variables
  - custom properties
  - var()
  - design tokens
  - dependencies
  - variable references
  - variable definitions
  - undefined variable
  - unresolved variable
  - fallback values
  - circular dependencies
  - dependency cycles
---

CSS custom properties make it possible to define reusable values
across a project. As dependencies grow, it can become difficult to
understand where a particular value originates.

## Follow a dependency

Consider the following definitions in `tokens.css`:

```css
:root {
  --brand: #195fa3;
  --button-color: var(--brand);
}
```

A component stylesheet might reference the second property:

```css
.button {
  color: var(--button-color);
}
```

The dependency can be followed from `color` to `--button-color`
and then to `--brand`.

Analyze the project:

```sh
deansu analyze . --json
```

Use the custom property findings to discover candidate definitions
and follow their source locations across stylesheets.

## Investigate unresolved references

Consider a reference with a fallback:

```css
.button {
  color: var(--accent, #195fa3);
}
```

If Deansu cannot find a definition of `--accent` within the analyzed
documents, it may report a potentially unresolved reference.

Check whether the definition exists elsewhere or whether the
fallback is intentional.

## Investigate dependency cycles

Custom properties can also reference each other:

```css
:root {
  --first: var(--second);
  --second: var(--first);
}
```

Deansu can identify potential dependency cycles and the declarations
involved.

## Investigate dependencies across components

A component can reference custom properties defined in shared
stylesheets. Other stylesheets can also reference custom
properties defined in its associated styling resources.

The programmatic API can identify potential dependencies
involving definitions or references in a component's
associated styling findings.

Component ownership does not establish custom property
inheritance or prevent dependencies across styling boundaries.

Use the original source locations and contextual styling
information to investigate these relationships.

See [analysis results and diagnostics](/docs/programmatic/results)
for programmatic component relationship queries.

## Current limitations

These findings help you investigate the relationship, but do not
establish the final computed value in the browser.

Different selectors, conditions and cascade contexts can affect which
definitions apply.
