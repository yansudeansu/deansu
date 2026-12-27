# @deansu/adapter-vue

Vue single-file component analysis for Deansu.

## Overview

The Vue adapter discovers authored template structure, class
references, component ownership, embedded stylesheets, and
external resource references.

It also provides contextual external HTML template analysis
and Vue-specific styling boundary interpretation.

## Usage

```typescript
import { vueAdapter } from '@deansu/adapter-vue'

const result = await vueAdapter.analyze({
  uri: 'file:///project/Card.vue',
  languageId: 'vue',
  content: '<template><article class="card">Available</article></template>',
})

console.log(result.classReferences)
console.log(result.styleBlocks)
console.log(result.externalTemplateReferences)
```

Use the shared project analyzer to connect components with
their embedded stylesheets and supported external resources.

## Public API

| Export                       | Purpose                                        |
| ---------------------------- | ---------------------------------------------- |
| `vueAdapter`                 | Default Vue analysis adapter.                  |
| `createVueAdapter`           | Create a Vue analysis adapter.                 |
| `analyzeVueStyleBoundaries`  | Interpret Vue-specific styling boundaries.     |
| `vueSelectorArgumentPseudos` | Supported Vue selector argument configuration. |

## Requirements

- Node.js 24 or later for package development.

The adapter depends on `@deansu/contracts`, `@deansu/core`,
`@deansu/adapter-utils`, `@vue/compiler-dom`, and
`@vue/compiler-sfc`.

Styling analysis requires appropriate styling language adapters.

## Current limitations

The adapter does not execute component scripts, evaluate dynamic
class bindings, compile preprocessors, or render applications.

Authored component ownership and styling boundaries do not
establish runtime hierarchy or selector applicability.

## Documentation

- [Vue adapter](https://github.com/yansudeansu/deansu/blob/master/docs/architecture/vue-adapter.md)
- [Project analysis](https://github.com/yansudeansu/deansu/blob/master/docs/architecture/project-analysis.md)
- [Public Vue documentation](https://deansu.jp/docs/frameworks/vue)
