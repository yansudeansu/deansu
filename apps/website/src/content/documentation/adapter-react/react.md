---
title: 'React JSX and TSX'
label: 'Overview'
description: 'Analyze React JSX and TSX documents using the React framework adapter and its source-level analysis capabilities.'
keywords:
  - 'React'
  - 'JSX'
  - 'TSX'
  - 'framework adapter'
  - 'reactAdapter'
  - 'createReactAdapter'
  - 'static analysis'
---

Deansu provides a framework adapter for analyzing React JSX and TSX
documents without running the application.

The React adapter is available through the programmatic API,
the CLI in the source workspace, and the [interactive playground](/playground).
The playground analyzes source files locally without running the application.

## Getting started

```typescript
import { reactAdapter } from '@deansu/adapter-react'

const result = await reactAdapter.analyze({
  uri: 'file:///project/StatusCard.tsx',
  languageId: 'typescriptreact',
  content: 'function StatusCard() { return <article className="card">Available</article> }',
})

console.log(result.status)
console.log(result.elements)
console.log(result.classReferences)
console.log(result.componentDeclarations)
console.log(result.componentReferences)
console.log(result.inlineStyles)
console.log(result.externalStyleReferences)
console.log(result.diagnostics)
```

The adapter accepts documents with the `javascriptreact` and
`typescriptreact` language identifiers.

The supplied content is analyzed directly. The adapter does not
read the document URI or acquire external resources.

The package must be available to the consuming workspace project.
Deansu packages are not yet published to npm.

## Configuration

The React adapter does not currently expose configuration options.

Use `reactAdapter` for the default instance or `createReactAdapter()`
to create a separate adapter instance.

Styling language configuration belongs to the corresponding
styling adapter.

## Supported analysis

The React adapter can discover:

- Authored JSX elements and their relationships.
- Static attributes and dynamic attribute expressions.
- Static, possible and unresolved class references.
- Component declarations and authored component references.
- Authored component ownership.
- Inline style properties and unresolved style expressions.
- External stylesheet references and associated styling scopes.
- Original source locations.

When combined with styling analysis and the core engine, Deansu
can connect authored class references with available stylesheet
definitions across source documents.

## Example

Consider a component named `StatusCard.tsx`:

```tsx
import './theme.css'

function StatusCard({ available }: { available: boolean }) {
  return (
    <article className="card surface" style={{ padding: 16 }}>
      <span className={available ? 'available' : 'unavailable'}>Service status</span>
    </article>
  )
}
```

Deansu discovers the static class references `card` and `surface`,
together with the possible class references `available` and
`unavailable`.

Each reference retains its original source location and the
`StatusCard` component as its authored owner.

The inline style contains a static `padding` property with the
numeric value `16`.

The external stylesheet reference retains the authored specifier
`./theme.css` without loading the referenced file.

## Documentation

- [Elements and class references](/docs/frameworks/react/elements) — Inspect authored JSX elements, attributes, class references and original source locations.
- [Component analysis](/docs/frameworks/react/components) — Discover component declarations, authored component references and source-level ownership.
- [Style analysis](/docs/frameworks/react/styles) — Discover authored inline style properties, literal values and unresolved style expressions.
- [External resources](/docs/frameworks/react/resources) — Discover imported stylesheets, styling languages and CSS Modules references.

## API reference

| Export                 | Purpose                           |
| ---------------------- | --------------------------------- |
| `reactAdapter`         | Default React framework adapter.  |
| `createReactAdapter()` | Create a React framework adapter. |

Both adapter instances implement the shared `FrameworkAdapter`
contract.

The adapter identifier is `react`. The supported language
identifiers are `javascriptreact` and `typescriptreact`.

See [shared analysis contracts](/docs/packages/contracts)
for the normalized framework result model.

## Current limitations

Deansu does not currently resolve:

- Arbitrary JavaScript and TypeScript expressions.
- Component imports and runtime component hierarchy.
- CSS Modules class name mappings.
- CSS-in-JS and utility styling semantics.
- Bundler configuration and unsupported resource specifiers.
- Preprocessor compilation.
- Computed styles and runtime styling behavior.

External stylesheet analysis requires an appropriate styling
language adapter.

Authored component ownership and styling scopes do not establish
runtime stylesheet participation or selector applicability.

The playground exposes static analysis findings. Live rendering
and more complete contextual cascade analysis remain future work.
