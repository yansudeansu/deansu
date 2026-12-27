---
title: Normalized markup model
label: Markup model
description: Understand normalized markup elements, attributes and authored source locations.
keywords:
  - MarkupElement
  - MarkupAttribute
  - MarkupDynamicAttribute
  - component ownership
  - dynamic attributes
  - implicit elements
  - template content
  - markup structure
---

The markup model represents parsed element structures independently of a particular markup parser.

## Markup model

| Export                   | Purpose                                                          |
| ------------------------ | ---------------------------------------------------------------- |
| `MarkupElement`          | Normalized authored or implicit markup element.                  |
| `MarkupAttribute`        | Normalized attribute information and available source locations. |
| `MarkupDynamicAttribute` | Authored attribute expressions and spreads.                      |

Authored elements have original source locations.

Implicit elements are introduced during parsing and do not
have fabricated source locations.

Elements can contain ordinary children and separately
represented template content.

Attribute values may be decoded or normalized while their
locations continue to refer to original source text.

## Dynamic attributes

Elements can expose authored attribute expressions and spreads
through the optional `dynamicAttributes` collection.

| Kind         | Meaning                                                                  |
| ------------ | ------------------------------------------------------------------------ |
| `expression` | An authored expression associated with a known attribute name.           |
| `spread`     | An authored expression whose contributed attributes are not established. |

Dynamic attributes retain expression text and original source
locations.

Named attribute expressions also retain their attribute names
and name locations.

These findings do not establish runtime attribute values.

## Markup structure

The optional `structure` property distinguishes parsed document
structure from authored template structure.

| Kind       | Meaning                      |
| ---------- | ---------------------------- |
| `document` | Parsed document structure.   |
| `template` | Authored template structure. |

When the property is unavailable, the adapter's existing
markup interpretation is preserved.

Authored template structure does not establish a rendered
document hierarchy.

## Component ownership

An element can expose the source location of its owning
component through the optional `component` property.

The component location can refer to a different source document,
such as a TypeScript component that references an external template.

Component ownership identifies an authored source association,
not a runtime component instance or styling boundary.

See [analysis finding contracts](/docs/packages/contracts/findings)
for component declarations and references.
