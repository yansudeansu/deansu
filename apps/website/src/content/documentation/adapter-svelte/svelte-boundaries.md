---
title: 'Svelte styling boundaries'
label: 'Styling boundaries'
description: 'Interpret Svelte global selectors and potential cross-component styling relationships.'
keywords:
  - 'Svelte'
  - 'scoped CSS'
  - 'styling boundaries'
  - ':global()'
  - 'global blocks'
  - 'analyzeSvelteStyleBoundaries'
  - 'svelteSelectorArgumentPseudos'
  - 'cross-component styling relationships'
---

Svelte-specific styling boundary interpretation operates on
normalized style rules and their surrounding styling scopes.

## Boundary selectors

Svelte provides global selector syntax that can extend the
enclosing component styling boundary.

```svelte
<style>
  .card :global(.label) {
    color: red;
  }

  :global(.surface) {
    box-sizing: border-box;
  }
</style>
```

Deansu identifies supported functional global selectors as
potential styling boundaries.

Boundary findings preserve the enclosing component owner and
original selector and argument locations.

They describe authored styling intent rather than verified
runtime selector matches.

## Global blocks

Svelte also supports global styling blocks.

```svelte
<style>
  :global {
    .surface {
      box-sizing: border-box;
    }
  }
</style>
```

Deansu can identify the global block marker and interpret
descendant selectors when their nesting structure is available
from the styling adapter.

The current CSS parser has limited support for implicit nested
style rules. Descendant selectors in global blocks may therefore
be unavailable.

The original stylesheet content and styling diagnostics are
preserved in these cases.

## Svelte selector analysis

The CSS adapter can be configured to discover selector arguments
used by Svelte:

```typescript
import { createCssAdapter } from '@deansu/adapter-css'
import { svelteSelectorArgumentPseudos } from '@deansu/adapter-svelte'

const stylingAdapter = createCssAdapter({
  selectorArgumentPseudos: svelteSelectorArgumentPseudos,
})
```

This allows supported selector arguments to expose class
definitions and other selector syntax.

Consumers can use `analyzeSvelteStyleBoundaries` to interpret
normalized style rules together with their surrounding styling
scopes.

Shared project analysis automatically translates embedded stylesheet
findings back to their original component source locations.

The Svelte adapter provides boundary interpretation through its
optional framework styling boundary capability.

Shared project analysis collects available contextual boundary
findings from associated stylesheet analyses, including
supported stylesheet imports.

The appropriate selector argument configuration is still
required for discovering supported functional global
selector arguments.

Consumers can also invoke the standalone boundary analysis
helper directly.

## Cross-component styling relationships

Consider a global selector containing the class `label` in one
component and a static reference to `label` in another component.

Deansu can connect these occurrences through a potential
cross-component styling relationship.

The relationship preserves the original class locations,
component ownership and styling boundary.

A shared class name does not prove that the components are related
at runtime or that the selector matches a particular element.

Cross-component styling is not inherently a conflict.

Component class relationship queries use relevant contextual
global selector boundary evidence when evaluating styling
scope compatibility.

The evidence must correspond to the relevant styling
interpretation and class occurrence.

Global selector evidence does not establish runtime
component relationships or confirmed selector applicability.

See [analysis results and diagnostics](/docs/programmatic/results)
for component relationship queries and scope compatibility.

## `analyzeSvelteStyleBoundaries`

This function accepts normalized style rules and their surrounding
styling scopes.

Rule locations must already refer to the original source documents.

The returned `StyleBoundaryFindings` contains:

| Property          | Purpose                                        |
| ----------------- | ---------------------------------------------- |
| `boundaries`      | Inferred Svelte global selector boundaries.    |
| `scopeAttributes` | Empty collection for Svelte boundary analysis. |

Boundary interpretation requires component scope information.

Inherited selector representations are skipped to avoid repeating
findings from their original authored selectors.

## `svelteSelectorArgumentPseudos`

This readonly collection contains the `global` pseudo-selector
name for functional selector argument parsing.

Pass this collection to the CSS adapter's
`selectorArgumentPseudos` configuration option.

Existing CSS selector grammar handlers are preserved.

This configuration enables argument parsing, not Svelte stylesheet
compilation or runtime selector matching.

See [Svelte style analysis](/docs/frameworks/svelte/styles)
for scope representation and
[analysis finding contracts](/docs/packages/contracts/findings)
for the shared boundary finding types.
