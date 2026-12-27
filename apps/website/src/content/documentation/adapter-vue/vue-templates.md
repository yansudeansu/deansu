---
title: 'Vue template analysis'
label: 'Template analysis'
description: 'Inspect authored Vue template elements, static attributes, class references and component ownership.'
keywords:
  - 'Vue'
  - 'Vue templates'
  - 'template structure'
  - 'class references'
  - 'component ownership'
  - 'static attributes'
  - 'source mapping'
---

The Vue adapter exposes authored template elements and
static class references through `result.elements`
and `result.classReferences`.

## Template structure

The adapter normalizes authored template elements, static attributes,
element namespaces and parent-child relationships.

Authored element names retain their original casing.

Static class attributes are analyzed using HTML ASCII whitespace
separation. Repeated class occurrences retain distinct source locations.

HTML character references are decoded while preserving mappings
to the original source ranges.

Class references retain the source location of their owning
single-file component.

Dynamic directives, bindings and expressions are not evaluated.

## Component ownership

Class references identify their authored component owner.

This information describes source-level ownership rather than
the runtime component hierarchy.

See the [normalized markup model](/docs/packages/contracts/markup)
and [finding class usages](/docs/guides/class-usages).

For templates stored in separate source documents, see
[external resources](/docs/frameworks/vue/resources).

## Source locations and diagnostics

Template elements, class references and stylesheet references
retain original source locations.

Recoverable parsing problems and unsupported template languages
can produce partial analysis results.

An unavailable template structure is distinguished from an
empty template structure through the optional `elements` property.

Failed analysis returns diagnostics without claiming successful
template or stylesheet discovery.

See [analysis results and diagnostics](/docs/programmatic/results)
for result interpretation and source position conventions.
