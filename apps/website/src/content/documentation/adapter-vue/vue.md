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

The Vue adapter is available through the programmatic API,
the CLI in the source workspace, and the [interactive playground](/playground).
The playground analyzes source files locally without running the application.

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
console.log(result.componentDeclarations)
console.log(result.componentReferences)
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
- Static attributes and supported dynamic attribute bindings.
- Static, possible and unresolved class references.
- Authored component declarations and potential component references.
- Component ownership of template elements, class references and stylesheets.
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
  <article class="card surface" :class="{ active: available }">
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
and `status`, together with the possible class reference `active`.

Each reference retains its original source location and
`StatusCard.vue` as its authored component owner.

The class binding is also preserved as a dynamic attribute
on the authored `article` element.

The embedded stylesheet is identified as CSS with component scope
metadata.

The external stylesheet reference retains the authored specifier
`./theme.css` without loading the referenced file.

## Documentation

- [Template analysis](/docs/frameworks/vue/templates) — Inspect authored Vue template elements, dynamic attributes, class bindings and component ownership.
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

The Vue adapter currently has the following limitations:

- Class expressions requiring variable resolution or more advanced
  expression analysis remain unresolved.
- Dynamically named attributes and unsupported binding forms are
  not represented as normalized dynamic attributes.
- Object-wide bindings expose class findings from supported object
  literals, but not from arbitrary attribute-producing expressions.
- Inline style property findings are not yet supported.
- Potential component references are not resolved to their target
  component declarations.
- External template analysis does not expose component reference findings.
- Scope attribute candidates are not associated with verified
  component identities.
- Preprocessor and CSS Modules semantics are not currently interpreted.

The adapter analyzes authored styling evidence without compiling
or executing the application. Component ownership describes source
relationships rather than the runtime component hierarchy.

Nested boundary syntax and deprecated non-functional deep selectors
are not currently interpreted as independent styling boundaries.

Embedded and external stylesheet analysis requires an appropriate
styling language adapter.

Contextual findings preserve styling scopes but do not establish
runtime stylesheet participation or selector applicability.

The playground exposes static analysis findings. Live rendering
and more complete contextual cascade analysis remain future work.
