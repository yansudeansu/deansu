---
title: 'Vue template analysis'
label: 'Template analysis'
description: 'Inspect authored Vue template elements, dynamic attributes, class bindings and component ownership.'
keywords:
  - 'Vue'
  - 'Vue templates'
  - 'template structure'
  - 'class references'
  - 'component ownership'
  - 'static attributes'
  - 'dynamic attributes'
  - 'class bindings'
  - 'v-bind'
  - 'component references'
  - 'source mapping'
---

The Vue adapter exposes authored template elements and
class references through `result.elements`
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

## Dynamic attributes

Supported `v-bind` directives and their shorthand forms are
preserved through the optional `dynamicAttributes` property
on normalized template elements.

For example:

```vue
<template>
  <article :id="cardId" :class="{ active: available }" />
  <div v-bind="attributes" />
</template>
```

Named bindings retain their attribute names, authored expressions
and source locations. Object-wide bindings retain their expressions
as spread attributes.

Dynamic attribute findings describe authored bindings rather than
evaluated attribute values.

Dynamically named attributes and bindings requiring unsupported
name transformations are not normalized.

## Class bindings

The adapter analyzes recognizable class expressions in `:class`
and `v-bind:class` bindings, as well as class properties in supported
object-wide `v-bind` bindings.

For example:

```vue
<template>
  <div :class="'card'" />
  <div :class="['card', { active: available }]" />
  <div :class="available ? 'active' : 'inactive'" />
  <div :class="getClasses()" />
  <div v-bind="{ class: 'surface', id: cardId }" />
</template>
```

Class findings distinguish three forms of evidence:

| Kind         | Meaning                                                                                           |
| ------------ | ------------------------------------------------------------------------------------------------- |
| `static`     | A recognizable class name without a detected conditional expression or uncertain object property. |
| `possible`   | A recognizable class name whose presence depends on an expression or uncertain object property.   |
| `unresolved` | An authored expression whose class names cannot be established by the supported analysis.         |

In this example, `card` and `surface` are static class references.
The conditional class names `active` and `inactive` are possible
references. The call to `getClasses()` remains unresolved.

Supported expression forms include string literals, template literals
with supported substitutions, string concatenation, arrays, object
properties, conditional expressions and basic logical expressions.

```vue
<div :class="'card-' + 'active'" />
<div :class="`card ${variant} active`" />
```

The first binding produces a static reference to `card-active`.
The second preserves static references to `card` and `active`,
together with an unresolved reference to `variant`.

Unknown spreads and computed properties are handled conservatively.
The adapter does not resolve variables or execute expressions.

HTML character references and JavaScript string escapes are mapped
back to their original authored source ranges.

## Component ownership

Each analyzed single-file component has an authored component
declaration available through `result.componentDeclarations`.

The declaration identifies the source document without inferring
a component name from its filename.

Template elements, class references, potential component references,
embedded stylesheets and external resource references retain their
authored component owner.

This information describes source-level ownership rather than
the runtime component hierarchy.

## Component references

Recognizable component tags are exposed through
`result.componentReferences`.

For example:

```vue
<template>
  <StatusCard />
  <status-badge />
</template>
```

The references retain their authored names, source locations and
owning component.

Native elements, Vue built-in components and dynamic component
placeholders are not reported as potential authored component
references.

Component reference findings do not establish which component
declaration a tag resolves to.

See the [normalized markup model](/docs/packages/contracts/markup)
and [finding class usages](/docs/guides/class-usages).

For templates stored in separate source documents, see
[external resources](/docs/frameworks/vue/resources).

## Source locations and diagnostics

Template elements, dynamic attributes, class references,
component findings and stylesheet references retain original
source locations.

Malformed class binding expressions can produce diagnostics and
unresolved class references.

Recoverable parsing problems and unsupported template languages
can produce partial analysis results.

An unavailable template structure is distinguished from an
empty template structure through the optional `elements` property.

Failed analysis returns diagnostics without claiming successful
template or stylesheet discovery.

See [analysis results and diagnostics](/docs/programmatic/results)
for result interpretation and source position conventions.
