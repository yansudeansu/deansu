---
title: 'HTML embedded stylesheets'
label: 'Embedded styles'
description: 'Discover embedded CSS stylesheets in HTML and analyze them through the shared project analyzer.'
keywords:
  - 'HTML'
  - 'embedded stylesheets'
  - 'style elements'
  - 'styleBlocks'
  - 'EmbeddedStyleBlock'
  - 'embedded CSS'
---

The HTML adapter discovers embedded stylesheet content
without performing stylesheet analysis itself.

## Embedded stylesheets

The adapter extracts supported CSS content from style elements
with explicit opening and closing tags.

```html
<style>
  .card {
    color: green;
  }
</style>
```

Supported stylesheet types include:

- An omitted type attribute.
- An empty type attribute.
- A case-insensitive text/css type.

Embedded stylesheet information is available through
`result.styleBlocks`.

Each block identifies the stylesheet language, original
content location and associated styling scopes.

Standalone HTML does not introduce additional component-specific
styling scopes.

Extraction does not establish that a stylesheet is active
at runtime.

## Project analysis

Combine the HTML adapter with a styling adapter through the
shared project analyzer.

This allows Deansu to analyze embedded stylesheets and connect
authored class references with available stylesheet definitions.

See [CSS analysis](/docs/styling/css) for supported CSS
capabilities and
[programmatic project analysis](/docs/programmatic/projects)
for adapter registration and document providers.

See the [normalized styling model](/docs/packages/contracts/styling)
for shared styling contracts.
