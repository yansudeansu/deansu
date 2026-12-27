---
title: 'Document and fragment analysis'
label: 'Document and fragment analysis'
description: 'Configure HTML document and fragment parsing and interpret analysis results.'
keywords:
  - 'HTML'
  - 'createHtmlAdapter'
  - 'HtmlAdapterOptions'
  - 'document parsing'
  - 'fragment parsing'
  - 'parsing mode'
  - 'HTML diagnostics'
---

The HTML adapter supports complete HTML documents and
standalone markup fragments through explicit parsing modes.

Choose the mode that corresponds to the source being analyzed.

## Configuration

The default adapter parses complete HTML documents.

Use `createHtmlAdapter` to explicitly configure fragment analysis.

```typescript
import { createHtmlAdapter } from '@deansu/adapter-html'

const adapter = createHtmlAdapter({
  mode: 'fragment',
})

const result = await adapter.analyze({
  uri: 'file:///project/fragment.html',
  languageId: 'html',
  content: '<article class="card">Available</article>',
})

console.log(result.elements)
console.log(result.classReferences)
```

| Option | Default    | Supported values       |
| ------ | ---------- | ---------------------- |
| `mode` | `document` | `document`, `fragment` |

The adapter does not infer the parsing mode from source content.

Use document mode for complete HTML documents and fragment mode
when analyzing standalone markup fragments.

External framework templates can require contextual analysis
rather than standalone HTML parsing.

The [Vue adapter](/docs/frameworks/vue/resources) and
[Angular adapter](/docs/frameworks/angular/resources) provide
contextual analysis of their supported external HTML templates
through the shared project analyzer.

## Example

Consider the following HTML document:

```html
<!doctype html>
<html lang="en">
  <head>
    <title>Service status</title>
    <style>
      .card {
        color: green;
      }
    </style>
  </head>
  <body>
    <article class="card featured">Service available</article>
  </body>
</html>
```

Deansu can discover the document's element structure, attributes,
references to the classes `card` and `featured`, and the embedded
CSS stylesheet.

The HTML adapter extracts the stylesheet content location.
A styling adapter is responsible for analyzing that content.

## Source locations and diagnostics

Recoverable HTML parsing problems can produce partial results
without discarding all available findings.

Failed analysis omits the normalized element structure.

An empty element array instead indicates that analysis completed
without discovering elements.

HTML parser diagnostics are not equivalent to comprehensive
HTML validation.

See [analysis results and diagnostics](/docs/programmatic/results)
for result interpretation and source position conventions.
