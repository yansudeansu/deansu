---
title: 'Svelte components'
label: 'Overview'
description: 'Analyze Svelte components using the Svelte framework adapter and its source-level analysis capabilities.'
keywords:
  - 'Svelte'
  - 'Svelte 5'
  - 'Svelte components'
  - 'framework adapter'
  - 'svelteAdapter'
  - 'createSvelteAdapter'
  - 'static analysis'
---

Deansu provides a framework adapter for analyzing Svelte components
without running the application.

The Svelte adapter is available through the programmatic API,
the CLI in the source workspace, and the [interactive playground](/playground).
The playground analyzes source files locally without running the application.

## Getting started

```typescript
import { svelteAdapter } from '@deansu/adapter-svelte'

const result = await svelteAdapter.analyze({
  uri: 'file:///project/StatusCard.svelte',
  languageId: 'svelte',
  content: '<article class="card">Available</article>',
})

console.log(result.status)
console.log(result.elements)
console.log(result.classReferences)
console.log(result.componentDeclarations)
console.log(result.componentReferences)
console.log(result.styleBlocks)
console.log(result.diagnostics)
```

The adapter accepts documents with the `svelte` language identifier.

The supplied content is analyzed directly. The adapter does not
read the document URI or acquire external resources.

The package must be available to the consuming workspace project.
Deansu packages are not yet published to npm.

## Configuration

The Svelte adapter does not currently expose configuration options.

Use `svelteAdapter` for the default instance or
`createSvelteAdapter()` to create a separate adapter instance.

Styling language configuration belongs to the corresponding
styling adapter.

## Supported analysis

The Svelte adapter can discover:

- Authored template elements and their relationships.
- Static attributes and supported dynamic attributes.
- Static, possible and unresolved class references.
- Authored component declarations and potential component references.
- Component ownership of template elements, class references and stylesheets.
- Embedded stylesheet content and styling language identifiers.
- Component styling scopes.
- Original source locations.

When combined with styling analysis and the core engine, Deansu
can also discover Svelte-specific global styling boundaries and
potential cross-component styling relationships.

## Example

Consider a component named `StatusCard.svelte`:

```svelte
<script>
  let available = true
</script>

<article class="card surface" class:active={available}>
  <span class="status">Available</span>
</article>

<style>
  .card {
    padding: 16px;
  }
</style>
```

Deansu discovers the static class references `card`, `surface`
and `status`, together with the possible class reference `active`.

Each reference retains its original source location and
`StatusCard.svelte` as its authored component owner.

The embedded stylesheet is identified as CSS with component
scope metadata.

## Documentation

- [Template analysis](/docs/frameworks/svelte/templates) — Inspect authored Svelte template elements, dynamic attributes, class expressions and component ownership.
- [Style analysis](/docs/frameworks/svelte/styles) — Discover embedded stylesheets, styling languages, component scopes and stylesheet imports.
- [Styling boundaries](/docs/frameworks/svelte/boundaries) — Interpret Svelte global selectors and potential cross-component styling relationships.

## API reference

| Export                                        | Purpose                                                                  |
| --------------------------------------------- | ------------------------------------------------------------------------ |
| `svelteAdapter`                               | Default Svelte framework adapter.                                        |
| `createSvelteAdapter()`                       | Create a Svelte framework adapter.                                       |
| `analyzeSvelteStyleBoundaries(rules, scopes)` | Interpret Svelte-specific styling boundaries.                            |
| `svelteSelectorArgumentPseudos`               | Additional selector argument grammar configuration for styling adapters. |

Both adapter instances implement the shared `FrameworkAdapter`
contract.

The adapter identifier and supported language identifier
are both `svelte`.

See [shared analysis contracts](/docs/packages/contracts)
for the normalized framework result model.

## Current limitations

Class expressions requiring variable resolution or more advanced
expression analysis remain unresolved.

Attribute spreads expose class findings from supported object
literals, but not from arbitrary attribute-producing expressions.

Inline style property findings and component target resolution
are not currently supported.

Embedded stylesheet analysis requires an appropriate styling
language adapter.

Functional global selectors and implicitly nested selectors
within global blocks are supported through the CSS adapter.

The adapter analyzes authored styling evidence without compiling
or executing the application. Component ownership describes source
relationships rather than the runtime component hierarchy.
