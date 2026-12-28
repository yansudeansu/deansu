---
title: 'Svelte style analysis'
label: 'Style analysis'
description: 'Discover Svelte embedded stylesheets, styling languages, component scopes and contextual stylesheet imports.'
keywords:
  - 'Svelte'
  - 'embedded stylesheets'
  - 'scoped CSS'
  - 'component scope'
  - 'stylesheet imports'
  - 'styling languages'
---

The Svelte adapter discovers embedded stylesheet content and
preserves its authored styling context.

## Embedded stylesheets

```svelte
<article class="card">Available</article>

<style>
  .card {
    padding: 16px;
  }
</style>
```

The embedded stylesheet retains its original content location,
the `css` language identifier and the declaring component.

The stylesheet content location excludes the enclosing style tags.

## Styling languages

The authored `lang` attribute determines the embedded stylesheet
language. When no language is specified, the adapter uses `css`.

```svelte
<style lang="scss">
  $spacing: 16px;

  .card {
    padding: $spacing;
  }
</style>
```

The stylesheet is discovered with the `scss` language identifier.

Discovery does not require the stylesheet to be interpreted as CSS.
Shared project analysis reports unsupported embedded stylesheet
languages when no appropriate styling adapter is available.

## Styling scopes

Embedded Svelte stylesheets retain component scope metadata.

The component scope identifies the enclosing authored styling
context. Global selector syntax can extend this context and is
represented separately through styling boundary findings.

Deansu does not infer generated component scope identifiers.

See [Svelte styling boundaries](/docs/frameworks/svelte/boundaries)
for global selector interpretation.

## Stylesheet imports

Supported local stylesheet imports can be followed through
shared project analysis.

```svelte
<style>
  @import './theme.css';

  .card {
    padding: var(--spacing);
  }
</style>
```

The Svelte adapter discovers the embedded stylesheet. The CSS
adapter discovers the stylesheet import and its authored specifier.

The shared project analyzer can resolve the imported stylesheet
using the supplied document provider and resource resolver.

Imported stylesheet findings retain their original source
locations and contextual component styling scopes.

## Project analysis

Use the shared project analyzer to combine Svelte component
analysis with appropriate styling adapters.

Embedded stylesheet findings are projected into their original
component documents.

Contextual stylesheet findings preserve authored styling
relationships without establishing runtime stylesheet
participation or selector applicability.

See [programmatic project analysis](/docs/programmatic/projects)
for adapter registration, document providers and resource
resolution.
