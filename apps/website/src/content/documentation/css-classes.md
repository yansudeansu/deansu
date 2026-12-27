---
title: CSS class definitions
label: Class definitions
description: Discover authored class selector occurrences and their original source locations.
keywords:
  - ClassDefinition
  - class definitions
  - class selectors
  - class occurrences
  - decoded class names
---

The CSS adapter discovers authored class selector occurrences
through `result.classDefinitions`.

## Class occurrences

Class definitions retain their decoded names and original
selector token locations.

Repeated class occurrences remain distinct findings.

For example:

```css
.card,
.featured.card {
  color: blue;
}
```

The stylesheet contains two occurrences of the `card` class
and one occurrence of the `featured` class.

## Connecting definitions and references

A class definition does not establish that its containing
selector matches an element.

Use the core analysis engine to connect definitions with
source-level class references.

See [finding class usages](/docs/guides/class-usages)
and [analysis finding contracts](/docs/packages/contracts/findings).
