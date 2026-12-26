---
title: Vue single-file components
label: Vue
description: Discover class references, component ownership, stylesheet origins and scoped styling boundaries in Vue components.
keywords:
  - Vue
  - Vue SFC
  - single-file components
  - framework adapter
  - static analysis
  - class references
  - component ownership
  - scoped CSS
  - styling boundaries
  - deep selectors
  - global selectors
  - slotted selectors
  - scope attributes
  - embedded stylesheets
  - external stylesheets
  - SCSS
---

Deansu provides a framework adapter for analyzing Vue single-file
components without running the application.

The Vue adapter is currently available through the programmatic API
in the source workspace. Vue analysis is not yet available through
the CLI or interactive playground.

## Supported analysis

The Vue adapter can discover:

- Authored template elements and their relationships.
- Static attributes and class references.
- Authored component ownership.
- Embedded stylesheet content.
- External stylesheet references.
- Global and component styling scopes.
- Original source locations.

When combined with styling analysis and the core engine, Deansu
can also discover Vue-specific styling boundaries, potential scope
attributes and cross-component styling relationships.

## Example

Consider a component named `StatusCard.vue`:

```vue
<template>
  <article class="card surface">
    <span class="status">Available</span>
  </article>
</template>

<style scoped>
.card {
  padding: 16px;
}
</style>

<style src="./theme.css"></style>
```

Deansu discovers the static class references `card`, `surface`
and `status`, together with their original source locations.

Each reference retains `StatusCard.vue` as its authored component
owner.

The embedded stylesheet is identified as CSS with component scope
metadata.

The external stylesheet reference retains the authored specifier
`./theme.css` without loading the referenced file.

## Programmatic analysis

Within the Deansu source workspace, consumers can use the Vue adapter
directly:

```typescript
import { readFile } from 'node:fs/promises'
import { vueAdapter } from '@deansu/adapter-vue'

const file = new URL('./StatusCard.vue', import.meta.url)

const result = await vueAdapter.analyze({
  uri: file.href,
  languageId: 'vue',
  content: await readFile(file, 'utf8'),
})

console.log(result.classReferences)
console.log(result.styleBlocks)
console.log(result.externalStyleReferences)
```

The adapter returns normalized framework findings, analysis status
and diagnostics through the shared Deansu contracts.

The package must be available to the consuming workspace project.
Deansu packages are not yet published to npm.

## Styling languages

Vue components can contain styles written in different languages:

```vue
<style lang="scss" scoped>
.card {
  padding: $spacing;
}
</style>
```

Deansu preserves the authored styling language identifier and
original stylesheet content location.

Discovering an SCSS block does not mean that its declarations,
variables or nesting have been interpreted.

Framework analysis and styling language analysis are separate
responsibilities.

## Styling scopes

An ordinary style block has global scope.

A scoped style block provides information about the component
that establishes its styling scope.

Vue also provides selectors that can extend or modify that scope.

```vue
<style scoped>
.card :deep(.label) {
  color: red;
}

:global(.surface) {
  box-sizing: border-box;
}

:slotted(.badge) {
  margin-inline-start: 0.5rem;
}
</style>
```

| Selector     | Intended behavior in Vue                         |
| ------------ | ------------------------------------------------ |
| `:deep()`    | Reach beyond the enclosing scoped boundary.      |
| `:global()`  | Apply a selector without the scoped restriction. |
| `:slotted()` | Target content supplied through component slots. |

Deansu can identify these functional selector forms and supported
legacy aliases as potential styling boundaries.

Boundary findings preserve the enclosing component owner and
original selector and argument locations.

They describe authored styling intent rather than verified
runtime selector matches.

## Vue selector analysis

The CSS adapter can be configured to discover selector arguments
used by Vue:

```typescript
import { createCssAdapter } from '@deansu/adapter-css'
import { vueSelectorArgumentPseudos } from '@deansu/adapter-vue'

const stylingAdapter = createCssAdapter({
  selectorArgumentPseudos: vueSelectorArgumentPseudos,
})
```

This allows supported selector arguments to expose class definitions
and other selector syntax.

Consumers can use `analyzeVueStyleBoundaries` to interpret normalized
style rules together with their surrounding styling scopes.

Embedded stylesheet locations must first be translated back to
the original component source. The core engine provides a source
location mapping utility for unchanged embedded content.

These analysis steps currently require explicit programmatic
integration.

## Scope attributes

Vue scoped styling uses generated scope attributes.

Deansu can identify attribute selectors with names resembling
`data-v-example` or `data-v-example-s` as potential component
or slot scope markers.

These are candidates based on naming conventions, not verified
compiler-generated identifiers.

Deansu does not currently determine which component generated
a particular scope attribute.

## Cross-component styling relationships

Consider a deep selector containing the class `label` in one
component and a static reference to `label` in another component.

Deansu can connect these occurrences through a potential
cross-component styling relationship.

The relationship preserves the original class locations,
component ownership and styling boundary.

A shared class name does not prove that the components are related
at runtime or that the selector matches a particular element.

Cross-component styling is not inherently a conflict.

## Current limitations

Deansu does not currently resolve:

- Dynamic class bindings.
- Compiled scoped selectors or their effective specificity.
- Verified scope attribute ownership.
- Component imports, runtime hierarchy or slot relationships.
- External template or stylesheet contents.
- Preprocessor and CSS Modules semantics.
- Runtime styling behavior.

Nested boundary syntax and deprecated non-functional deep selectors
are not currently interpreted as independent styling boundaries.

Embedded stylesheet discovery does not automatically produce
stylesheet analysis findings.

Shared project analysis orchestration and developer tool integration
will be introduced through subsequent framework intelligence features.
