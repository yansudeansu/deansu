---
title: 'Angular style analysis'
label: 'Style analysis'
description: 'Discover Angular stylesheet content, styling languages, component ownership and styling scopes.'
keywords:
  - 'Angular'
  - 'styleBlocks'
  - 'styles'
  - 'embedded stylesheets'
  - 'styling languages'
  - 'styling scopes'
  - 'component ownership'
  - 'source mapping'
  - 'view encapsulation'
---

The Angular adapter discovers stylesheet content and its
associated framework styling context.

A corresponding styling adapter is responsible for interpreting
the stylesheet language.

## Embedded and external stylesheets

Embedded stylesheet content is represented through
`result.styleBlocks`.

External stylesheet references are represented through
`result.externalStyleReferences`.

Both preserve available language, component ownership and
styling scope information.

Angular components can declare embedded stylesheets through
the `styles` metadata property:

```typescript
import { Component } from '@angular/core'

@Component({
  template: '<article class="card">Available</article>',
  styles: ['.card { padding: 1rem; }', '.card { color: green; }'],
  styleUrl: './theme.css',
})
class StatusCard {}
```

Deansu discovers two embedded stylesheet blocks and an external
stylesheet reference.

Supported string literals and template literals without
substitutions can provide embedded stylesheet content.

Dynamic or unsupported stylesheet expressions can produce
diagnostics while preserving other available stylesheet blocks.

External references retain their resource specifiers and source
locations without loading the referenced files.

Inline style properties from template attributes and style
bindings are not currently discovered.

## Styling languages

Embedded stylesheet blocks use the CSS language identifier.

External stylesheet language identifiers can be inferred from
recognized resource filename extensions.

For example:

```typescript
import { Component } from '@angular/core'

@Component({
  template: '<article class="card">Available</article>',
  styleUrls: ['./card.css', './theme.scss'],
})
class StatusCard {}
```

Deansu discovers external stylesheet references with the
language identifiers `css` and `scss`.

An unrecognized filename extension leaves the language
identifier unavailable.

Discovering an SCSS reference does not mean that its declarations,
variables or nesting have been interpreted.

Embedded stylesheet content can contain escaped characters
that change its decoded representation:

```typescript
import { Component } from '@angular/core'

@Component({
  styles: ['.c\u0061rd { color: green; }'],
})
class StatusCard {}
```

The decoded stylesheet contains the class selector `.card`.

Shared project analysis maps stylesheet findings back to their
original source locations, including escaped characters.

Framework analysis and styling language analysis are separate
responsibilities.

## Styling scopes

The adapter represents styling scopes as follows:

| Stylesheet          | Scope representation |
| ------------------- | -------------------- |
| Embedded stylesheet | Unknown scope.       |
| External stylesheet | Unknown scope.       |

Angular view encapsulation is not currently interpreted.
Generated scope attributes and framework-specific selector
boundaries are not resolved.

Embedded stylesheet blocks and external stylesheet references
can retain the original location of their authored component
owner independently of their styling scopes.

Component ownership does not establish whether a stylesheet
participates in global or component-scoped styling at runtime.

See [Angular component analysis](/docs/frameworks/angular/components)
for component ownership and
[external resources](/docs/frameworks/angular/resources)
for cross-document analysis.

The shared styling contracts are documented in the
[normalized styling model](/docs/packages/contracts/styling).
