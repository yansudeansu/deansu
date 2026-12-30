---
title: 'HTML analysis'
label: 'Overview'
description: 'Analyze HTML documents and fragments using the HTML adapter and its normalized markup capabilities.'
keywords:
  - 'HTML'
  - 'HTML adapter'
  - 'htmlAdapter'
  - 'createHtmlAdapter'
  - 'HtmlAdapterOptions'
  - 'HTML analysis'
---

The `@deansu/adapter-html` package analyzes HTML source documents
and fragments using Deansu's shared framework analysis model.

It operates independently of browser DOM APIs and does not
execute application code.

## Getting started

```typescript
import { htmlAdapter } from '@deansu/adapter-html'

const result = await htmlAdapter.analyze({
  uri: 'file:///project/index.html',
  languageId: 'html',
  content: '<!doctype html><article class="card">Available</article>',
})

console.log(result.status)
console.log(result.elements)
console.log(result.classReferences)
console.log(result.styleBlocks)
console.log(result.diagnostics)
```

The adapter accepts documents with the `html` language identifier.

The supplied content is analyzed directly. The adapter does not
read the document URI or acquire external resources.

## Supported analysis

| Feature              | Available analysis                                         |
| -------------------- | ---------------------------------------------------------- |
| HTML documents       | Normalized document element structure.                     |
| HTML fragments       | Explicit fragment parsing.                                 |
| Elements             | Authored and implicit elements, namespaces and hierarchy.  |
| Attributes           | Normalized names, decoded values and source locations.     |
| Classes              | Static class references and original source ranges.        |
| Template content     | Separately represented template element content.           |
| Embedded stylesheets | Supported CSS content within style elements.               |
| Linked stylesheets   | Authored stylesheet references and applicability evidence. |
| Diagnostics          | Recoverable parser and source-mapping problems.            |

The adapter discovers markup information. Relationships between
markup and stylesheets are analyzed by `@deansu/core`.

## Documentation

- [Document and fragment analysis](/docs/markup/html/documents) — Configure HTML document and fragment parsing and interpret analysis results.
- [Elements and class references](/docs/markup/html/elements) — Inspect normalized HTML elements, attributes, class references and original source locations.
- [Stylesheets](/docs/markup/html/styles) — Discover embedded and linked stylesheets through shared project analysis.

## API reference

| Export                        | Purpose                                   |
| ----------------------------- | ----------------------------------------- |
| `htmlAdapter`                 | HTML adapter using document parsing mode. |
| `createHtmlAdapter(options?)` | Create a configured HTML adapter.         |
| `HtmlAdapterOptions`          | HTML adapter configuration.               |

Both adapter instances implement the shared `FrameworkAdapter`
contract.

The adapter identifier and supported language identifier
are both `html`.

See [shared analysis contracts](/docs/packages/contracts)
for the normalized framework result model.

## Current limitations

The HTML adapter does not currently provide:

- Complete CSS selector matching.
- CSS cascade resolution.
- Dynamic class expression analysis.
- Inline style attribute analysis.
- External stylesheet resolution.
- SVG stylesheet content normalization.
- Stylesheet media condition evaluation.
- Runtime DOM inspection.
- Comprehensive HTML validation.

Unterminated style elements are not extracted as stylesheet
blocks.

Malformed markup discarded or merged during HTML parsing may
not have independently available source locations.

Complete analysis refers to supported adapter capabilities,
rather than complete HTML interpretation.
