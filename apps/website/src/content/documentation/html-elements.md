---
title: 'HTML elements and class references'
label: 'Elements and class references'
description: 'Inspect normalized HTML elements, attributes, class references and original source locations.'
keywords:
  - 'HTML'
  - 'elements'
  - 'markup structure'
  - 'attributes'
  - 'class references'
  - 'HTML entities'
  - 'source mapping'
  - 'implicit elements'
  - 'template content'
---

The HTML adapter exposes normalized element structures
and authored class references through `result.elements`
and `result.classReferences`.

See the [normalized markup model](/docs/packages/contracts/markup)
for the shared TypeScript contracts.

## Markup structure

The normalized element structure follows HTML parsing rules.

It distinguishes authored elements from implicit elements
introduced during parsing.

For example, HTML document parsing can introduce document
structure that is not explicitly present in the source.

Implicit elements participate in the normalized hierarchy
without fabricated source locations.

Parent-child relationships follow the reconstructed HTML tree
rather than assuming that source order always reflects the
parsed hierarchy.

Template content is represented separately from ordinary
element children.

Text nodes, comments and document type declarations are not
included in the normalized element structure.

## Attributes and class references

Attributes retain normalized names, decoded values, namespaces,
prefixes and available source locations.

Attribute value locations exclude surrounding quotation marks.

Class references are discovered from unqualified class
attributes using HTML ASCII whitespace separation.

For example:

```html
<div class="card featured card"></div>
```

The adapter discovers three authored class references.
Repeated class names at different source locations remain
distinct findings.

Class references are returned in original source order.

Static class references do not establish that a class is active
at runtime or that a complete CSS selector matches an element.

See [finding class usages](/docs/guides/class-usages) for
cross-document class investigation.

## HTML entities and source mapping

HTML attribute values can contain character references that
change their decoded representation.

```html
<div class="card&#32;featured"></div>
```

The decoded class attribute contains two class names:
`card` and `featured`.

The adapter maps decoded attribute values back to their
original source ranges.

This allows consumers to navigate to authored class references
without treating decoded text offsets as original source offsets.

Unavailable or inconsistent source locations are not replaced
with fabricated ranges.

See [adapter utilities](/docs/packages/adapter-utils)
for the shared attribute value mapping utility.
