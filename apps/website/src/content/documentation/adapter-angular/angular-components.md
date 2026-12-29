---
title: 'Angular component analysis'
label: 'Component analysis'
description: 'Discover component declarations, authored component references, component metadata and source-level ownership.'
keywords:
  - 'Angular'
  - 'components'
  - 'component declarations'
  - 'component references'
  - 'component metadata'
  - 'component ownership'
  - 'Component decorator'
  - 'componentDeclarations'
  - 'componentReferences'
  - 'source locations'
---

The Angular adapter discovers recognizable component declarations
and potential authored component references through
`result.componentDeclarations` and `result.componentReferences`.

Component analysis operates on source documents without rendering
components or executing application code.

## Component declarations

The adapter can recognize supported class declarations decorated
with `Component` imported from `@angular/core`.

A source document can contain multiple component declarations.

For example:

```typescript
import { Component } from '@angular/core'

@Component({
  selector: 'status-badge',
  template: '<span class="badge">Available</span>',
})
class StatusBadge {}

@Component({
  selector: 'status-card',
  template: '<article class="card"><status-badge></status-badge></article>',
  styles: ['.card { padding: 1rem; }'],
})
class StatusCard {}
```

Deansu discovers two component declarations: `StatusBadge`
and `StatusCard`.

Component declarations preserve their original source locations,
available names and analysis evidence.

Component recognition is based on supported source patterns
rather than verified runtime component behavior.

Named imports, aliased named imports and namespace imports
from `@angular/core` are supported.

## Component metadata

The adapter analyzes supported properties in component decorator
object literals.

| Property        | Available analysis                       |
| --------------- | ---------------------------------------- |
| `template`      | Inline template content.                 |
| `templateUrl`   | External template reference.             |
| `styles`        | Embedded stylesheet content.             |
| `styleUrl`      | External stylesheet reference.           |
| `styleUrls`     | Multiple external stylesheet references. |
| `encapsulation` | Component stylesheet scope.              |

Supported string literals and template literals without
substitutions can provide statically analyzable content.

Dynamic or ambiguous metadata can produce diagnostics without
discarding the component declaration or unrelated available
findings.

The `encapsulation` property determines the styling scopes associated
with discovered embedded and external stylesheets.

When the property is absent, Deansu represents Angular's default
emulated encapsulation. Unresolved encapsulation remains unknown
rather than being treated as global styling.

Component metadata is not evaluated through TypeScript execution
or Angular compilation.

## Component references

Authored hyphenated HTML element names can produce potential
component references.

In the previous example, `<status-badge></status-badge>` produces
a component reference named `status-badge`, owned by `StatusCard`.

Component references preserve their authored names, element and
name locations, available component ownership and source evidence.

Discovery supports inline and external Angular templates.
Repeated occurrences at different source locations remain
distinct findings.

Ordinary non-hyphenated HTML elements, Angular built-in template
elements such as `ng-container`, `ng-template` and `ng-content`,
and non-HTML elements are excluded.

Descendants of elements marked with `ngNonBindable` do not
produce component reference findings.

A component reference does not establish a resolved connection
to a component declaration. Hyphenated element names can also
represent custom elements.

Attribute, class and compound component selectors are not
resolved. Component references describe authored source evidence
rather than runtime component identity or hierarchy.

Through shared project analysis, component consumption queries
can collect authored component references from inline and
external templates for an individual Angular component.

## Component ownership

Markup elements, class references, component references,
embedded stylesheet blocks and external resource references
can identify their authored component owner.

In the previous example:

| Finding                            | Authored component owner |
| ---------------------------------- | ------------------------ |
| Class reference `badge`            | `StatusBadge`            |
| Class reference `card`             | `StatusCard`             |
| Component reference `status-badge` | `StatusCard`             |
| Embedded stylesheet block          | `StatusCard`             |

Ownership identifies the original source location of the
component declaration.

External templates and stylesheets can retain component ownership
across source documents.

When multiple components reference the same external template,
contextual analysis preserves their independent ownership.

When ownership cannot be established, the corresponding
component location remains unavailable.

Component ownership does not establish runtime component
hierarchy, component instances or stylesheet applicability.

## Source locations and evidence

Component declarations retain original source locations
and available analysis evidence.

Declaration names and their source locations may be unavailable
for unnamed component declarations.

Component discovery does not require successful template
or stylesheet analysis.

See the [normalized markup model](/docs/packages/contracts/markup)
and [analysis finding contracts](/docs/packages/contracts/findings)
for the shared TypeScript contracts.

See [elements and class references](/docs/frameworks/angular/elements)
for template markup discovery,
[style analysis](/docs/frameworks/angular/styles)
for embedded stylesheets and
[external resources](/docs/frameworks/angular/resources)
for templates and stylesheets stored in separate source documents.
