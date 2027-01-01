# @deansu/adapter-react

React JSX and TSX parsing and normalized markup analysis for Deansu.

## Overview

The React adapter discovers authored JSX markup, class references,
component declarations, component references, inline styles, and
external stylesheet references while preserving original source
locations.

It distinguishes static, possible, and unresolved class references
and associates authored findings with inferred source components
where supported.

Supported string concatenation and template literal substitutions
can contribute class references. Partially unresolved expressions
preserve independently identifiable class names and original source
locations.

## Usage

```typescript
import { reactAdapter } from '@deansu/adapter-react'

const result = await reactAdapter.analyze({
  uri: 'file:///project/Card.tsx',
  languageId: 'typescriptreact',
  content: `
    import './card.css'

    export function Card() {
      return <article className="card" style={{ marginTop: 8 }}>Available</article>
    }
  `,
})

console.log(result.classReferences)
console.log(result.componentDeclarations)
console.log(result.inlineStyles)
console.log(result.externalStyleReferences)
```

Use the shared project analyzer to analyze React components and
their document-level external stylesheet resources.

Shared component queries expose authored consumption findings
and potential class relationships with discovered stylesheet
definitions.

Document-level stylesheet imports do not automatically acquire
individual component ownership.

## Public API

| Export               | Purpose                          |
| -------------------- | -------------------------------- |
| `reactAdapter`       | Default React analysis adapter.  |
| `createReactAdapter` | Create a React analysis adapter. |

### Contextual styling evidence

React analysis preserves supported JSX and TSX class evidence,
inline style declarations and authored local module imports.

The core analysis engine can associate these findings with
relevant stylesheet occurrences when the necessary project
relationships are available.

Dynamic expressions and imported class bindings can limit
the available evidence.

## Requirements

- Node.js 24 or later for package development.

The adapter depends on `@deansu/contracts`, `@deansu/core`,
`@babel/parser`, and `@babel/types`.

Supported source language identifiers are `javascriptreact` and
`typescriptreact`.

Styling analysis requires appropriate styling language adapters.

## Current limitations

The adapter does not execute component code, render applications,
evaluate arbitrary JavaScript expressions, or compile stylesheet
preprocessors.

Component declarations and ownership are inferred from authored
source and do not establish runtime component identity or hierarchy.

Stylesheet import discovery does not establish runtime stylesheet
participation, component scope, or cascade order.

CSS Modules are discovered as external stylesheet resources with
unknown scope. Imported class bindings are not resolved.

Unknown styling scopes retain uncertainty during component
class relationship evaluation.

Inline style findings preserve authored properties and supported
literal values without establishing computed styles.

## Documentation

- [React adapter](https://github.com/yansudeansu/deansu/blob/master/docs/architecture/react-adapter.md)
- [Project analysis](https://github.com/yansudeansu/deansu/blob/master/docs/architecture/project-analysis.md)
- [Public React documentation](https://deansu.jp/docs/frameworks/react)
