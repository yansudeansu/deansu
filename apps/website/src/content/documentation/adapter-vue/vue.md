---
title: 'Vue single-file components'
label: 'Overview'
description: 'Analyze Vue single-file components using the Vue framework adapter and its source-level analysis capabilities.'
keywords:
  - 'Vue'
  - 'Vue SFC'
  - 'single-file components'
  - 'framework adapter'
  - 'vueAdapter'
  - 'createVueAdapter'
  - 'static analysis'
---

Deansu provides a framework adapter for analyzing Vue single-file
components without running the application.

The Vue adapter is currently available through the programmatic API
in the source workspace. Vue analysis is not yet available through
the CLI or interactive playground.

## Getting started

```typescript
import { vueAdapter } from '@deansu/adapter-vue'

const result = await vueAdapter.analyze({
  uri: 'file:///project/StatusCard.vue',
  languageId: 'vue',
  content: '<template><article class="card">Available</article></template>',
})

console.log(result.status)
console.log(result.elements)
console.log(result.classReferences)
console.log(result.styleBlocks)
console.log(result.externalStyleReferences)
console.log(result.externalTemplateReferences)
console.log(result.diagnostics)
```

The adapter accepts documents with the `vue` language identifier.

The supplied content is analyzed directly. The adapter does not
read the document URI or acquire external resources.

The package must be available to the consuming workspace project.
Deansu packages are not yet published to npm.

## Configuration

The Vue adapter does not currently expose configuration options.

Use `vueAdapter` for the default instance or `createVueAdapter()`
to create a separate adapter instance.

Styling language configuration belongs to the corresponding
styling adapter.

## Supported analysis

The Vue adapter can discover:

- Authored template elements and their relationships.
- Static attributes and class references.
- Authored component ownership of class references.
- Embedded stylesheet content.
- External template and stylesheet references.
- Global, component and unknown styling scopes.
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

## Documentation

- [Template analysis](/docs/frameworks/vue/templates) — Inspect authored Vue template elements, static attributes, class references and component ownership.
- [Style analysis](/docs/frameworks/vue/styles) — Discover Vue stylesheet content, styling languages and global or component styling scopes.
- [External resources](/docs/frameworks/vue/resources) — Discover external Vue templates and stylesheets and analyze them in their referencing component context.
- [Styling boundaries](/docs/frameworks/vue/boundaries) — Interpret Vue-specific selector boundaries, potential scope attributes and cross-component styling relationships.

## API reference

| Export                                     | Purpose                                                                   |
| ------------------------------------------ | ------------------------------------------------------------------------- |
| `vueAdapter`                               | Default Vue framework adapter.                                            |
| `createVueAdapter()`                       | Create a Vue framework adapter.                                           |
| `analyzeVueStyleBoundaries(rules, scopes)` | Interpret Vue-specific styling boundaries and scope attribute candidates. |
| `vueSelectorArgumentPseudos`               | Additional selector argument grammar configuration for styling adapters.  |

Both adapter instances implement the shared `FrameworkAdapter`
contract.

The adapter identifier and supported language identifier
are both `vue`.

See [shared analysis contracts](/docs/packages/contracts)
for the normalized framework result model.

## Current limitations

Deansu does not currently resolve:

- Dynamic class bindings and attribute expressions.
- Component declarations and authored component references.
- Inline style properties.
- Compiled scoped selectors or their effective specificity.
- Verified scope attribute ownership.
- Component imports, runtime hierarchy or slot relationships.
- Remote resources and unsupported resource specifiers.
- Preprocessor and CSS Modules semantics.
- Runtime styling behavior.

Nested boundary syntax and deprecated non-functional deep selectors
are not currently interpreted as independent styling boundaries.

Embedded and external stylesheet analysis requires an appropriate
styling language adapter.

Contextual findings preserve styling scopes but do not establish
runtime stylesheet participation or selector applicability.

CLI and interactive playground integration will be introduced
through subsequent framework intelligence features.
