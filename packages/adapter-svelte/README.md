# @deansu/adapter-svelte

Svelte component analysis for Deansu.

## Overview

The Svelte adapter discovers authored template structure, static and
dynamic attributes, class references, component declarations and
potential component references, and embedded stylesheets.

Supported class attributes, class directives and class expressions
produce static, possible and unresolved class findings with original
source locations.

Template elements, class findings and stylesheets retain their
authored component ownership.

The adapter also provides Svelte-specific styling boundary
interpretation.

Supported string concatenation and template literal substitutions
can contribute class references. Partially unresolved expressions
preserve independently identifiable class names and original source
locations.

## Usage

```typescript
import { svelteAdapter } from '@deansu/adapter-svelte'

const result = await svelteAdapter.analyze({
  uri: 'file:///project/Card.svelte',
  languageId: 'svelte',
  content: '<article class="card">Available</article>',
})

console.log(result.classReferences)
console.log(result.componentDeclarations)
console.log(result.componentReferences)
console.log(result.styleBlocks)
```

Use the shared project analyzer to connect components with
their embedded stylesheets and supported stylesheet imports.

The adapter exposes Svelte boundary interpretation through the
optional `analyzeStyleBoundaries` framework adapter capability.

Shared component queries can use contextual global boundary
evidence when evaluating potential class relationships across
component styling scopes.

## Public API

| Export                          | Purpose                                           |
| ------------------------------- | ------------------------------------------------- |
| `svelteAdapter`                 | Default Svelte analysis adapter.                  |
| `createSvelteAdapter`           | Create a Svelte analysis adapter.                 |
| `analyzeSvelteStyleBoundaries`  | Interpret Svelte-specific styling boundaries.     |
| `svelteSelectorArgumentPseudos` | Supported Svelte selector argument configuration. |

### Contextual styling evidence

Svelte analysis provides supported attribute, class directive
and inline style evidence from authored component templates.

Local module and stylesheet references retain source locations
for project analysis.

The core analysis engine evaluates relevant styling relationships
using the available markup and boundary evidence.

## Requirements

- Node.js 24.11.0 or later.

The adapter depends on `@deansu/contracts`, `@deansu/core`,
`@deansu/adapter-utils`, and `svelte`.

Styling analysis requires appropriate styling language adapters.

## Current limitations

Indeterminate expression fragments and class composition helper
calls remain unresolved.

Supported inline styles preserve authored declaration evidence
and source locations.

Dynamic expressions can limit inline style analysis. Component
target resolution remains limited.

Embedded stylesheet languages are preserved, but preprocessor
semantics require appropriate styling adapters.

Functional global selectors and implicitly nested selectors
within global blocks are supported through the CSS adapter.

The adapter analyzes authored source without executing component
scripts or rendering applications.

Authored component ownership and styling boundaries do not
establish runtime hierarchy or selector applicability.

## Documentation

- [Svelte adapter](https://github.com/yansudeansu/deansu/blob/master/docs/architecture/svelte-adapter.md)
- [Project analysis](https://github.com/yansudeansu/deansu/blob/master/docs/architecture/project-analysis.md)
- [Public Svelte documentation](https://deansu.jp/docs/frameworks/svelte)
