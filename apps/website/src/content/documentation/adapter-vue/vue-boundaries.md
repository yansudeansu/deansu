---
title: 'Vue styling boundaries'
label: 'Styling boundaries'
description: 'Interpret Vue-specific selector boundaries, potential scope attributes and cross-component styling relationships.'
keywords:
  - 'Vue'
  - 'scoped CSS'
  - 'styling boundaries'
  - ':deep()'
  - ':global()'
  - ':slotted()'
  - 'scope attributes'
  - 'analyzeVueStyleBoundaries'
  - 'vueSelectorArgumentPseudos'
  - 'cross-component styling relationships'
---

Vue-specific styling boundary interpretation operates on
normalized style rules and their surrounding styling scopes.

## Boundary selectors

Vue provides selectors that can extend or modify component
styling scopes.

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

Shared project analysis automatically translates embedded stylesheet
findings back to their original component source locations.

The Vue adapter provides boundary interpretation through its
optional framework styling boundary capability.

Shared project analysis collects available contextual boundary
findings from associated embedded, external and imported
stylesheets.

The appropriate selector argument configuration is still
required for discovering supported Vue selector arguments.

Consumers can also invoke the standalone boundary analysis
helper directly.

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

Component class relationship queries use relevant contextual
deep, global and slotted boundary evidence when evaluating
styling scope compatibility.

The evidence must correspond to the relevant styling
interpretation and class occurrence.

These relationships do not establish runtime component
hierarchy, descendant relationships or slot participation.

See [analysis results and diagnostics](/docs/programmatic/results)
for component relationship queries and scope compatibility.

## `analyzeVueStyleBoundaries`

This function accepts normalized style rules and their surrounding
styling scopes.

Rule locations must already refer to the original source documents.

The returned `StyleBoundaryFindings` contains:

| Property          | Purpose                                             |
| ----------------- | --------------------------------------------------- |
| `boundaries`      | Inferred Vue selector boundaries.                   |
| `scopeAttributes` | Potential Vue-generated scope attribute candidates. |

Boundary interpretation requires component scope information.

Scope attribute candidates can also be discovered without
component scope information.

Inherited selector representations are skipped to avoid repeating
findings from their original authored selectors.

## `vueSelectorArgumentPseudos`

This readonly collection contains the additional functional
pseudo-selector names used for Vue selector argument parsing:

- `deep`
- `global`
- `v-deep`
- `v-global`
- `v-slotted`

Pass this collection to the CSS adapter's
`selectorArgumentPseudos` configuration option.

Existing CSS selector grammar handlers are preserved.

This configuration enables argument parsing, not Vue stylesheet
compilation or runtime selector matching.

See [Vue style analysis](/docs/frameworks/vue/styles)
for scope representation and
[analysis finding contracts](/docs/packages/contracts/findings)
for the shared boundary finding types.
