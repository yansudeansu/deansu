# @deansu/adapter-angular

Angular component and template parsing and normalized markup analysis for Deansu.

## Overview

The Angular adapter discovers authored template markup, class references,
component declarations, potential component references, embedded
stylesheets, external template references, and external stylesheet
references while preserving original source locations.

It distinguishes static, possible, and unresolved class references
and associates authored findings with statically recognized source
components.

The adapter supports inline templates, external HTML templates,
and inline and external component stylesheets. Source locations
preserve authored text across decoded TypeScript strings and
HTML attribute values.

Component stylesheet scopes reflect statically recognizable Angular
view encapsulation, including default emulated encapsulation, global
styling, and Shadow DOM boundaries. Unresolved encapsulation remains
explicitly unknown.

Normalized stylesheet rules can be interpreted for Angular-specific
selector boundaries while preserving authored selector syntax and
source locations.

Supported string concatenation and template literal substitutions
can contribute class references. Partially unresolved expressions
preserve independently identifiable class names and original source
locations.

## Usage

```typescript
import { angularAdapter } from '@deansu/adapter-angular'

const result = await angularAdapter.analyze({
  uri: 'file:///project/Card.ts',
  languageId: 'typescript',
  content: `
    import { Component } from '@angular/core'

    @Component({
      selector: 'status-card',
      template: '<article class="card" [class.active]="available">Available</article>',
      styles: '.card { padding: 1rem; }',
      styleUrl: './card.css',
    })
    export class CardComponent {
      available = true
    }
  `,
})

console.log(result.classReferences)
console.log(result.componentDeclarations)
console.log(result.componentReferences)
console.log(result.styleBlocks)
console.log(result.externalStyleReferences)
```

Use the shared project analyzer to analyze embedded stylesheets
and connect Angular components with external templates and
supported external stylesheet resources.

The adapter exposes Angular boundary interpretation through the
optional `analyzeStyleBoundaries` framework adapter capability.

Shared component queries preserve independent component identities
and contextual styling scopes when multiple components reference
the same stylesheet.

## Public API

| Export                          | Purpose                                        |
| ------------------------------- | ---------------------------------------------- |
| `angularAdapter`                | Default Angular analysis adapter.              |
| `createAngularAdapter`          | Create an Angular analysis adapter.            |
| `analyzeAngularStyleBoundaries` | Interpret Angular-specific styling boundaries. |

### Contextual styling evidence

Angular analysis preserves supported class binding evidence,
inline style content and authored local module imports.

Inline and external templates retain source locations and
available component ownership information.

The core analysis engine uses this evidence when investigating
stylesheet applicability and declaration priority.

## Requirements

- Node.js 24.15.0 or later within the 24.x release line, or Node.js 26 or later.

The adapter depends on `@deansu/adapter-utils`, `@deansu/contracts`,
`@deansu/core`, `@angular/compiler`, `@babel/parser`, and `@babel/types`.

The supported component source language identifier is `typescript`.
Contextual external template analysis supports `html`.

Styling analysis requires appropriate styling language adapters.

## Current limitations

The adapter does not execute component code or decorators, render
applications, perform Angular compilation, evaluate arbitrary
expressions, or compile stylesheet preprocessors.

Component discovery is limited to statically recognizable
module-level class declarations with supported Angular component
decorators and metadata.

Component ownership describes authored source relationships
and does not establish runtime component identity or hierarchy.

Class bindings are analyzed conservatively. Possible class
references do not establish which classes are applied at runtime.
Unsupported or indeterminate class expressions remain unresolved.

Dynamic component metadata is not evaluated.

Encapsulation expressions that cannot be resolved statically retain
unknown styling scopes.

Legacy deep combinators can be discovered as Angular boundary syntax,
but their CSS specificity remains unsupported.

Host and host-context findings, and deep combinator findings without
an explicit argument location, do not establish argument-based
cross-component class relationships.

Styling scopes and selector boundaries describe authored styling
context rather than confirmed runtime stylesheet participation
or selector applicability.

Authored hyphenated HTML element names can produce potential
component references in inline and external templates.

Component references do not establish resolved target declarations.
Custom elements can also produce these findings. Attribute, class
and compound component selectors are not resolved.

Angular built-in template elements, non-HTML elements and descendants
of elements marked with `ngNonBindable` are excluded from component
reference discovery.

Supported inline style attributes preserve their authored content
and source locations for contextual declaration analysis.

Runtime-dependent bindings and unresolved expressions can limit
the available declaration evidence.

## Documentation

- [Angular adapter](https://github.com/yansudeansu/deansu/blob/master/docs/architecture/angular-adapter.md)
- [Project analysis](https://github.com/yansudeansu/deansu/blob/master/docs/architecture/project-analysis.md)
- [Public Angular documentation](https://deansu.jp/docs/frameworks/angular)
