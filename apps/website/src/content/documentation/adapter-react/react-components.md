---
title: 'React component analysis'
label: 'Component analysis'
description: 'Discover component declarations, authored component references and source-level ownership.'
keywords:
  - 'React'
  - 'components'
  - 'component declarations'
  - 'component references'
  - 'component ownership'
  - 'componentDeclarations'
  - 'componentReferences'
  - 'source locations'
---

The React adapter discovers recognizable component declarations
and authored component references through
`result.componentDeclarations` and `result.componentReferences`.

Component analysis operates on source documents without rendering
components or executing application code.

## Component declarations

The adapter can recognize supported function and class component
implementations.

A source document can contain multiple component declarations.

For example:

```jsx
function StatusBadge() {
  return <span className="badge">Available</span>
}

function StatusCard() {
  return (
    <article className="card">
      <StatusBadge />
    </article>
  )
}
```

Deansu discovers two component declarations: `StatusBadge`
and `StatusCard`.

Component declarations preserve their original source locations,
available names and analysis evidence.

Component recognition is based on supported source patterns
rather than verified runtime component behavior.

## Component references

Authored JSX component usages can produce component references.

In the previous example, `<StatusBadge />` produces a reference
to `StatusBadge`.

Component references preserve their authored names, source
locations and available component ownership.

A component reference does not establish a resolved connection
to a particular component declaration.

Imported components and their implementations are not resolved
through component reference discovery.

## Component ownership

Markup elements, class references, component references and
inline style findings can identify their authored component owner.

In the previous example:

| Finding                           | Authored component owner |
| --------------------------------- | ------------------------ |
| Class reference `badge`           | `StatusBadge`            |
| Class reference `card`            | `StatusCard`             |
| Component reference `StatusBadge` | `StatusCard`             |

Ownership identifies the original source location of the
component implementation.

When ownership cannot be established, the corresponding
component location remains unavailable.

Component ownership does not establish runtime component
hierarchy, component instances or stylesheet applicability.

Through shared project analysis, component consumption queries
can collect authored class references, component references
and inline styles for an individual React component.

Component class relationship queries can also connect its
class references with available stylesheet definitions.

These relationships do not require the stylesheet to be
owned by the consuming component.

See [analysis results and diagnostics](/docs/programmatic/results)
for component relationship queries.

## Source locations and evidence

Component declarations and references retain original source
locations and available analysis evidence.

Declaration names and their source locations may be unavailable
for unnamed component implementations.

Component discovery does not require every JSX element to belong
to a recognized component.

See the [normalized markup model](/docs/packages/contracts/markup)
and [analysis finding contracts](/docs/packages/contracts/findings)
for the shared TypeScript contracts.

See [elements and class references](/docs/frameworks/react/elements)
for JSX markup discovery and
[style analysis](/docs/frameworks/react/styles)
for authored inline styles.
