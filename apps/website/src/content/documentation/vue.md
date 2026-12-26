---
title: Vue single-file components
label: Vue
description: Discover static class references, template structure and stylesheet origins in Vue components.
keywords:
  - Vue
  - Vue SFC
  - single-file components
  - framework adapter
  - static analysis
  - class references
  - scoped CSS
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
- Embedded stylesheet content.
- External stylesheet references.
- Basic global and component styling scopes.
- Original source locations.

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

## Understanding styling scopes

A scoped style block provides information about the component
that establishes its styling scope.

This information does not yet determine whether a selector
matches an element under Vue's scoped styling rules.

Deep selectors and CSS Modules require additional analysis.

## Current limitations

The Vue adapter does not currently resolve:

- Dynamic class bindings.
- Scoped selector and deep selector semantics.
- Component imports and ownership relationships.
- External template or stylesheet contents.
- Preprocessor and CSS Modules semantics.
- Runtime styling behavior.

Embedded stylesheet discovery does not automatically produce
stylesheet analysis findings.

These capabilities will be introduced through subsequent framework
and styling intelligence features.
