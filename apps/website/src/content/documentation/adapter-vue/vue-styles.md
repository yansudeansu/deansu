---
title: 'Vue style analysis'
label: 'Style analysis'
description: 'Discover Vue stylesheet content, styling languages and global or component styling scopes.'
keywords:
  - 'Vue'
  - 'styleBlocks'
  - 'scoped CSS'
  - 'CSS Modules'
  - 'embedded stylesheets'
  - 'styling languages'
  - 'styling scopes'
  - 'SCSS'
---

The Vue adapter discovers stylesheet content and its
associated framework styling context.

A corresponding styling adapter is responsible for interpreting
the stylesheet language.

## Embedded and external stylesheets

Embedded stylesheet content is represented through
`result.styleBlocks`.

External stylesheet references are represented through
`result.externalStyleReferences`.

Both preserve available language information, authored component
ownership and styling scopes.

External references retain their resource specifiers and source
locations without loading the referenced files.

A style block without an explicit language defaults to CSS.
An external stylesheet reference without an explicit language
leaves language selection to the consuming analysis engine.

## Styling languages

Vue components can contain styles written in different languages:

```vue
<style lang="scss" scoped>
.card {
  padding: $spacing;
}
</style>
```

Deansu preserves the styling language identifier in lowercase and
the original stylesheet content location.

Discovering an SCSS block does not mean that its declarations,
variables or nesting have been interpreted.

Framework analysis and styling language analysis are separate
responsibilities.

## Styling scopes

The adapter represents styling scopes as follows:

| Style block     | Scope representation                                  |
| --------------- | ----------------------------------------------------- |
| Ordinary        | Global scope.                                         |
| `scoped`        | Component scope with the authored component location. |
| `module`        | Unknown scope.                                        |
| `scoped module` | Component scope and unknown scope.                    |

CSS Modules are discovered conservatively. Module name mappings,
generated class names and module-specific selector semantics
are not currently resolved.

The same scope representation applies to embedded and external
stylesheet references.

Component scope metadata identifies the authored component
location. It is distinct from explicit component ownership
on stylesheet blocks and external stylesheet references.

Both scoped and global stylesheets retain their authored component
owner. A global stylesheet owned by a component still has global
styling scope.

See [styling boundaries](/docs/frameworks/vue/boundaries)
for Vue-specific selector interpretation and
[external resources](/docs/frameworks/vue/resources)
for cross-document analysis.

The shared styling contracts are documented in the
[normalized styling model](/docs/packages/contracts/styling).
