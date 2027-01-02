# @deansu/adapter-html

HTML parsing and normalized markup analysis for Deansu.

## Overview

The HTML adapter discovers authored markup elements and static
class references while preserving original source locations.

## Usage

```typescript
import { htmlAdapter } from '@deansu/adapter-html'

const result = await htmlAdapter.analyze({
  uri: 'file:///project/index.html',
  languageId: 'html',
  content: '<button class="button">Save</button>',
})

console.log(result.classReferences)
console.log(result.elements)
```

## Public API

| Export               | Purpose                           |
| -------------------- | --------------------------------- |
| `htmlAdapter`        | Default HTML analysis adapter.    |
| `createHtmlAdapter`  | Create a configured HTML adapter. |
| `HtmlAdapterOptions` | HTML adapter configuration.       |

### Contextual markup analysis

HTML analysis provides authored element relationships and
inline style content for contextual declaration analysis.

Source locations distinguish authored elements from implicit
document structure. Stylesheet references retain their original
locations and applicability evidence.

### Authored application relationships

Document analysis discovers external classic and module script
references from authored HTML elements, preserving their original
source locations and decoded resource specifiers.

Unsupported resource URLs retain resolution limitation evidence.
Inline scripts, non-executable script types, and scripts inside
inert template content do not establish external script relationships.

The adapter reports authored references without resolving or
executing scripts. Project-level relationship resolution is
coordinated by the core engine.

Authored HTML document entry evidence remains independent of
script references. Fragment analysis does not establish standalone
application entries.

## Requirements

- Node.js 24 or later for package development.

The adapter depends on `@deansu/contracts`, `@deansu/core`,
`@deansu/adapter-utils`, and `parse5`.

## Current limitations

The adapter does not execute scripts, inspect a live DOM,
or independently resolve external stylesheets.

Authored markup findings do not establish runtime element state.

## Documentation

- [HTML adapter](https://github.com/yansudeansu/deansu/blob/master/docs/architecture/html-adapter.md)
- [Class discovery](https://github.com/yansudeansu/deansu/blob/master/docs/architecture/class-discovery.md)
- [Adapter utilities](https://github.com/yansudeansu/deansu/blob/master/docs/architecture/adapter-utils.md)
