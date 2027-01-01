---
title: 'Angular components and templates'
label: 'Overview'
description: 'Analyze Angular component declarations and templates using the Angular framework adapter and its source-level analysis capabilities.'
keywords:
  - 'Angular'
  - 'TypeScript'
  - 'templates'
  - 'framework adapter'
  - 'angularAdapter'
  - 'createAngularAdapter'
  - 'analyzeAngularStyleBoundaries'
  - 'view encapsulation'
  - 'static analysis'
---

Deansu provides a framework adapter for analyzing Angular components
and templates without running the application.

The Angular adapter is available through the programmatic API,
the CLI in the source workspace, and the [interactive playground](/playground).
The playground analyzes source files locally without running the application.

## Getting started

```typescript
import { angularAdapter } from '@deansu/adapter-angular'

const result = await angularAdapter.analyze({
  uri: 'file:///project/StatusCard.ts',
  languageId: 'typescript',
  content: `
    import { Component } from '@angular/core'

    @Component({
      template: '<article class="card">Available</article>',
    })
    class StatusCard {}
  `,
})

console.log(result.status)
console.log(result.elements)
console.log(result.classReferences)
console.log(result.componentDeclarations)
console.log(result.componentReferences)
console.log(result.styleBlocks)
console.log(result.externalTemplateReferences)
console.log(result.externalStyleReferences)
console.log(result.diagnostics)
```

The adapter accepts documents with the `typescript` language
identifier.

External HTML templates can be analyzed through the adapter's
contextual external template capability.

The supplied content is analyzed directly. The adapter does not
read the document URI or acquire external resources.

The package must be available to the consuming workspace project.
Deansu packages are not yet published to npm.

## Configuration

The Angular adapter does not currently expose configuration options.

Use `angularAdapter` for the default instance or `createAngularAdapter()`
to create a separate adapter instance.

Styling language configuration belongs to the corresponding
styling adapter.

## Supported analysis

The Angular adapter can discover:

- Authored template elements and their relationships.
- Static attributes and dynamic attribute expressions.
- Static, possible and unresolved class references.
- Component declarations and potential authored component references.
- Authored component ownership.
- Embedded stylesheets declared through component metadata.
- External template and stylesheet references.
- Statically recognizable component styling scopes.
- Original source locations.

When combined with styling analysis and the core engine, Deansu
can connect authored class references with available stylesheet
definitions across source documents.

Normalized stylesheet rules can also be interpreted for Angular-specific
selector boundaries within their component styling context.

## Example

Consider a component named `StatusCard.ts`:

```typescript
import { Component } from '@angular/core'

@Component({
  selector: 'status-card',
  template: `
    <article class="card surface">
      <span [ngClass]="available ? 'available' : 'unavailable'"> Service status </span>
    </article>
  `,
  styles: ['.card { padding: 1rem; }'],
  styleUrl: './theme.css',
})
class StatusCard {
  available = true
}
```

Deansu discovers the static class references `card` and `surface`,
together with the possible class references `available` and
`unavailable`.

Each reference retains its original source location and the
`StatusCard` component as its authored owner.

The embedded stylesheet contains a rule defining the `card` class.
Its content can be analyzed using the corresponding styling adapter.

Both stylesheet resources retain the `StatusCard` component scope
because Angular uses emulated encapsulation by default.

The external stylesheet reference retains the authored specifier
`./theme.css` without loading the referenced file.

## Documentation

- [Elements and class references](/docs/frameworks/angular/elements) — Inspect authored template elements, attributes, class references and original source locations.
- [Component analysis](/docs/frameworks/angular/components) — Discover component declarations, authored component references and source-level ownership.
- [Style analysis](/docs/frameworks/angular/styles) — Discover embedded stylesheets, decoded source content and available styling scopes.
- [External resources](/docs/frameworks/angular/resources) — Discover external templates, stylesheets and their associated component ownership.

## API reference

| Export                                         | Purpose                                        |
| ---------------------------------------------- | ---------------------------------------------- |
| `angularAdapter`                               | Default Angular framework adapter.             |
| `createAngularAdapter()`                       | Create an Angular framework adapter.           |
| `analyzeAngularStyleBoundaries(rules, scopes)` | Interpret Angular-specific styling boundaries. |

Both adapter instances implement the shared `FrameworkAdapter`
contract.

The adapter identifier is `angular`. The supported language
identifier is `typescript`.

Contextual external template analysis supports the `html`
language identifier.

See [shared analysis contracts](/docs/packages/contracts)
for the normalized framework result model.

## Current limitations

Deansu does not currently resolve:

- Arbitrary TypeScript and Angular template expressions.
- Dynamic component metadata.
- Component reference targets and runtime component hierarchy.
- Encapsulation expressions that cannot be resolved statically.
- Bundler configuration and unsupported resource specifiers.
- Preprocessor compilation.
- Computed styles and runtime styling behavior.

Component reference discovery is limited to supported authored
hyphenated HTML element names. It does not resolve attribute,
class or compound component selectors.

Angular analysis preserves supported inline style inputs and
their original source locations.

Angular analysis cannot always resolve inline style properties
from template attributes or style bindings.

Embedded and external stylesheet analysis requires an appropriate
styling language adapter.

Authored component ownership and styling scopes do not establish
runtime stylesheet participation or selector applicability.

See [Angular style analysis](/docs/frameworks/angular/styles)
for supported encapsulation modes and selector boundary syntax.

The playground exposes authored component references through
the Explorer and Graph, including references in external templates.

Source navigation opens the original TypeScript or HTML document
at the corresponding authored source range.

The Graph represents authored references rather than resolved
component relationships.

Live rendering and more complete contextual cascade analysis
remain future work.
