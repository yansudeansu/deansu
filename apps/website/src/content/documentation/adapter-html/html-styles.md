---
title: 'HTML stylesheets'
label: 'Stylesheets'
description: 'Discover embedded and linked HTML stylesheets through shared project analysis.'
keywords:
  - 'HTML'
  - 'embedded stylesheets'
  - 'style elements'
  - 'styleBlocks'
  - 'EmbeddedStyleBlock'
  - 'embedded CSS'
---

The HTML adapter discovers embedded stylesheet content and external references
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

## Linked stylesheets

HTML stylesheet links are discovered in authored order.

```html
<link rel="stylesheet" href="./styles/base.css" />
<link rel="stylesheet" href="./styles/print.css" media="print" />
```

References are available through `result.externalStyleReferences`
and retain their original source locations.

Shared project analysis resolves supported local stylesheet URLs
and follows supported CSS imports. Repeated links retain distinct
authored occurrences.

Missing and unsupported resources produce diagnostics.
Remote URLs are not fetched by stylesheet discovery.

## Applicability

Authored media conditions and limitations such as disabled,
alternate and inert stylesheets remain available as analysis evidence.

Unsupported URL forms and document-level base href declarations
can prevent resource resolution.

Authored stylesheet order and supported import expansion do not
establish runtime activity or definitive cascade winners.

## Project analysis

Combine the HTML adapter with a styling adapter through the
shared project analyzer.

This allows Deansu to analyze embedded and linked stylesheets and connect
authored class references with available stylesheet definitions.

See [CSS analysis](/docs/styling/css) for supported CSS
capabilities and
[programmatic project analysis](/docs/programmatic/projects)
for adapter registration and document providers.

See the [normalized styling model](/docs/packages/contracts/styling)
for shared styling contracts.
