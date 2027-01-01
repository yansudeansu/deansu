# @deansu/adapter-css

CSS parsing and normalized styling analysis for Deansu.

## Overview

The CSS adapter converts authored CSS into framework-independent
styling findings while preserving original source locations.

The adapter supports explicit and implicit native CSS nesting,
including nested rules within supported styling contexts.

## Usage

```typescript
import { cssAdapter } from '@deansu/adapter-css'

const result = await cssAdapter.analyze({
  uri: 'file:///project/styles.css',
  languageId: 'css',
  content: '.card { color: var(--brand); }',
})

console.log(result.rules)
console.log(result.classDefinitions)
console.log(result.customProperties)
```

## Public API

| Export                      | Purpose                               |
| --------------------------- | ------------------------------------- |
| `cssAdapter`                | Default CSS analysis adapter.         |
| `createCssAdapter`          | Create a configured CSS adapter.      |
| `CssAdapterOptions`         | CSS adapter configuration.            |
| `extractCssImports`         | Discover authored stylesheet imports. |
| `CssImportExtractionResult` | Stylesheet import extraction result.  |

### Contextual styling evidence

CSS analysis provides structured evidence for supported selector
patterns, declaration values and custom property registrations.

Declaration list analysis supports CSS content supplied by
framework adapters for inline style inspection.

Registration findings preserve authored descriptors and their
source locations. Registration interpretation and contextual
value resolution belong to the core analysis engine.

## Requirements

- Node.js 24 or later for package development.

The adapter depends on `@deansu/contracts`, `@deansu/core`,
and `css-tree`.

## Current limitations

CSS analysis does not execute preprocessors, acquire imported
resources, or establish computed browser styles.

Import discovery does not establish stylesheet participation
or cascade order.

## Documentation

- [CSS adapter](https://github.com/yansudeansu/deansu/blob/master/docs/architecture/css-adapter.md)
- [Stylesheet resolution](https://github.com/yansudeansu/deansu/blob/master/docs/architecture/stylesheet-resolution.md)
- [Unified style analysis model](https://github.com/yansudeansu/deansu/blob/master/docs/architecture/style-model.md)
