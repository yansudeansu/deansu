# @deansu/adapter-vue

Vue single-file component analysis for Deansu.

## Overview

The Vue adapter discovers authored template structure, static and
dynamic attributes, class references, component declarations and
potential component references, embedded stylesheets, and external
resource references.

Supported class bindings produce static, possible and unresolved
class findings with original source locations.

Template elements, class findings and stylesheets retain their
authored component ownership.

It also provides contextual external HTML template analysis
and Vue-specific styling boundary interpretation.

Supported string concatenation and template literal substitutions
can contribute class references. Partially unresolved expressions
preserve independently identifiable class names and original source
locations.

## Usage

```typescript
import { vueAdapter } from '@deansu/adapter-vue'

const result = await vueAdapter.analyze({
  uri: 'file:///project/Card.vue',
  languageId: 'vue',
  content: '<template><article class="card">Available</article></template>',
})

console.log(result.classReferences)
console.log(result.componentDeclarations)
console.log(result.componentReferences)
console.log(result.styleBlocks)
console.log(result.externalTemplateReferences)
```

Use the shared project analyzer to connect components with
their embedded stylesheets and supported external resources.

The adapter exposes Vue boundary interpretation through the
optional `analyzeStyleBoundaries` framework adapter capability.

Shared component queries can use contextual deep, global, and
slotted boundary evidence when evaluating potential class
relationships across component styling scopes.

## Public API

| Export                       | Purpose                                        |
| ---------------------------- | ---------------------------------------------- |
| `vueAdapter`                 | Default Vue analysis adapter.                  |
| `createVueAdapter`           | Create a Vue analysis adapter.                 |
| `analyzeVueStyleBoundaries`  | Interpret Vue-specific styling boundaries.     |
| `vueSelectorArgumentPseudos` | Supported Vue selector argument configuration. |

### Contextual styling evidence

Vue analysis discovers supported local module and stylesheet
imports from component scripts.

Template analysis preserves supported class bindings, attribute
evidence and inline style inputs with their original source
locations.

Styling boundaries remain available for contextual analysis
without requiring component execution.

## Requirements

- Node.js 24.11.0 or later.

The adapter depends on `@deansu/contracts`, `@deansu/core`,
`@deansu/adapter-utils`, `@vue/compiler-dom`, `@vue/compiler-sfc`,
`@babel/parser`, and `@babel/types`.

Styling analysis requires appropriate styling language adapters.

## Current limitations

Indeterminate expression fragments and class composition helper
calls can remain unresolved.

Supported inline style expressions and attributes preserve
available declaration evidence and source locations. Dynamic
attribute names and component target resolution can limit
analysis.

External template analysis does not expose component reference
findings. CSS Modules mappings and preprocessor semantics are
not currently interpreted.

The adapter analyzes authored source without executing component
scripts or rendering applications.

Authored component ownership and styling boundaries do not
establish runtime hierarchy or selector applicability.

Potential boundary relationships do not establish runtime
descendant or slot relationships.

## Documentation

- [Vue adapter](https://github.com/yansudeansu/deansu/blob/master/docs/architecture/vue-adapter.md)
- [Project analysis](https://github.com/yansudeansu/deansu/blob/master/docs/architecture/project-analysis.md)
- [Public Vue documentation](https://deansu.jp/docs/frameworks/vue)
