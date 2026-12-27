# @deansu/adapter-angular

Angular component and template parsing and normalized markup analysis for Deansu.

## Overview

The Angular adapter discovers authored template markup, class references,
component declarations, embedded stylesheets, external template references,
and external stylesheet references while preserving original source
locations.

It distinguishes static, possible, and unresolved class references
and associates authored findings with statically recognized source
components.

The adapter supports inline templates, external HTML templates,
and inline and external component stylesheets. Source locations
preserve authored text across decoded TypeScript strings and
HTML attribute values.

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
console.log(result.styleBlocks)
console.log(result.externalStyleReferences)
```

Use the shared project analyzer to analyze embedded stylesheets
and connect Angular components with external templates and
supported external stylesheet resources.

## Public API

| Export                 | Purpose                             |
| ---------------------- | ----------------------------------- |
| `angularAdapter`       | Default Angular analysis adapter.   |
| `createAngularAdapter` | Create an Angular analysis adapter. |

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

Component stylesheet scopes are currently unknown. Angular view
encapsulation, runtime stylesheet participation, and cascade order
are not established.

Component references and inline style attribute findings are not
currently extracted.

## Documentation

- [Angular adapter](https://github.com/yansudeansu/deansu/blob/master/docs/architecture/angular-adapter.md)
- [Project analysis](https://github.com/yansudeansu/deansu/blob/master/docs/architecture/project-analysis.md)
- [Public Angular documentation](https://deansu.jp/docs/frameworks/angular)
