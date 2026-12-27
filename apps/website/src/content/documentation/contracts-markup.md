---
title: Normalized markup model
label: Markup model
description: Understand normalized markup elements, attributes and authored source locations.
keywords:
  - MarkupElement
  - MarkupAttribute
  - implicit elements
  - template content
  - markup structure
---

The markup model represents parsed element structures independently of a particular markup parser.

## Markup model

| Export            | Purpose                                                          |
| ----------------- | ---------------------------------------------------------------- |
| `MarkupElement`   | Normalized authored or implicit markup element.                  |
| `MarkupAttribute` | Normalized attribute information and available source locations. |

Authored elements have original source locations.

Implicit elements are introduced during parsing and do not
have fabricated source locations.

Elements can contain ordinary children and separately
represented template content.

Attribute values may be decoded or normalized while their
locations continue to refer to original source text.
