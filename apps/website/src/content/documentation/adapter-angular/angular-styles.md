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
  - 'ViewEncapsulation'
  - 'selector boundaries'
  - 'analyzeAngularStyleBoundaries'
  - ':host'
  - ':host-context'
  - '::ng-deep'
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

Angular component stylesheet scopes are derived from the
`encapsulation` metadata property.

| Encapsulation                                     | Scope representation |
| ------------------------------------------------- | -------------------- |
| Default or `ViewEncapsulation.Emulated`           | `component`          |
| `ViewEncapsulation.None`                          | `global`             |
| `ViewEncapsulation.ShadowDom`                     | `shadow-root`        |
| `ViewEncapsulation.ExperimentalIsolatedShadowDom` | `shadow-root`        |
| Unresolved encapsulation                          | `unknown`            |

The default applies when the metadata property is known to be absent.

For example:

```typescript
import { Component, ViewEncapsulation } from '@angular/core'

@Component({
  template: '<article class="card">Available</article>',
  styles: [':host { display: block; }'],
  styleUrl: './card.css',
  encapsulation: ViewEncapsulation.ShadowDom,
})
class StatusCard {}
```

The embedded stylesheet and external stylesheet reference both
retain a `shadow-root` scope associated with `StatusCard`.

Named, aliased and namespace imports of `ViewEncapsulation` from
`@angular/core` are supported, along with recognized numeric
encapsulation values.

Dynamic or ambiguous encapsulation metadata produces a diagnostic
when associated stylesheets are discovered. Their scopes remain
unknown.

Scopes describe configured encapsulation rather than the effective
behavior of a compiled Angular application. Both Shadow DOM modes
use the shared `shadow-root` representation.

Component ownership is preserved independently of styling scope,
including when a component uses global styling.

Shared project analysis preserves these scopes across supported
stylesheet imports. A shared stylesheet can retain distinct
interpretations for different referencing components.

## Selector boundaries

Angular-specific selector syntax can express styling relationships
that differ from ordinary CSS selector relationships.

| Selector syntax       | Boundary kind  | Supported encapsulation |
| --------------------- | -------------- | ----------------------- |
| `:host`, `:host(...)` | `host`         | Emulated, Shadow DOM    |
| `:host-context(...)`  | `host-context` | Emulated, Shadow DOM    |
| `::ng-deep`           | `deep`         | Emulated                |
| `/deep/`, `>>>`       | `deep`         | Emulated                |

These findings represent inferred boundary interpretations, not
confirmed selector matches or runtime component relationships.

Legacy deep syntax is recognized for analysis of existing source
code. The CSS adapter reports unsupported specificity for
`/deep/` and `>>>` while retaining available selector evidence.

Boundary interpretation requires supported parsed selector syntax
and an identifiable component or Shadow DOM scope. Global and
unknown scopes do not produce Angular boundary findings.

Generated Angular scope attributes are not synthesized, and
authored selectors are not rewritten.

## Boundary analysis

Use `analyzeAngularStyleBoundaries` with normalized stylesheet rules
and their associated styling scopes.

For example, given an existing project analysis result:

```typescript
import { analyzeAngularStyleBoundaries } from '@deansu/adapter-angular'

for (const embedded of result.embeddedStyles) {
  const findings = analyzeAngularStyleBoundaries(embedded.result.rules, embedded.block.scopes)

  console.log(findings.boundaries)
}
```

The helper returns shared `StyleBoundaryFindings` containing
recognized boundaries and an empty scope attribute candidate
collection.

Each boundary preserves its original selector location, boundary
syntax location, component owner and available argument location.

The helper interprets existing styling analysis results. It does
not parse stylesheet source or acquire external resources.

The Angular adapter also provides this interpretation through
its optional framework styling boundary capability.

Shared project analysis collects available contextual boundary
findings from associated embedded, external and imported
stylesheets.

Host and host-context findings do not establish cross-component
class relationships. Angular deep selector syntax is recognized,
but does not currently provide the argument locations required
for argument-based boundary relationships.

When investigating component class relationships or potential
external style overrides, consumers can explicitly supply
known Shadow DOM context.

This context is not automatically inferred from stylesheet
ownership or encapsulation metadata.

See [analysis results and diagnostics](/docs/programmatic/results)
for component relationship queries and scope compatibility.

See [Angular component analysis](/docs/frameworks/angular/components)
for component ownership and
[external resources](/docs/frameworks/angular/resources)
for cross-document analysis.

The shared styling contracts are documented in the
[normalized styling model](/docs/packages/contracts/styling).
