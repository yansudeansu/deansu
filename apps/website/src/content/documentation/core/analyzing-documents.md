---
title: Analyzing source documents
label: Analyzing documents
description: Analyze individual CSS, HTML, React, Vue, Svelte and Angular source documents using Deansu's public adapters.
keywords:
  - source document
  - document analysis
  - CSS adapter
  - HTML adapter
  - React adapter
  - JSX
  - TSX
  - Vue adapter
  - Svelte adapter
  - Angular adapter
  - TypeScript
  - source locations
  - language identifiers
  - class definitions
  - class references
---

Deansu adapters analyze source text and return normalized findings
for a supported language.

Individual document analysis is useful when inspecting a stylesheet,
analyzing markup, or building a tool that manages its own source
documents.

## Create a source document

All adapters accept the shared `SourceDocument` contract.

```typescript
import type { SourceDocument } from '@deansu/contracts'

const document: SourceDocument = {
  uri: 'file:///project/styles.css',
  languageId: 'css',
  content: '.card { color: red; }',
}
```

The URI should uniquely identify the document within your integration.
Use consistent document identities when analyzing the same source
multiple times.

The language identifier determines how the source should be interpreted.
It is not inferred from the URI by an individual adapter.

The content contains the original source text. Adapters do not read
files automatically.

## Select an adapter

| Language  | Identifier        | Default adapter  |
| --------- | ----------------- | ---------------- |
| CSS       | `css`             | `cssAdapter`     |
| HTML      | `html`            | `htmlAdapter`    |
| React JSX | `javascriptreact` | `reactAdapter`   |
| React TSX | `typescriptreact` | `reactAdapter`   |
| Vue       | `vue`             | `vueAdapter`     |
| Svelte    | `svelte`          | `svelteAdapter`  |
| Angular   | `typescript`      | `angularAdapter` |

Each adapter is available from its corresponding package.

Use the authored language identifier rather than relabeling unsupported
source languages as CSS or HTML.

## Analyze CSS

```typescript
import { cssAdapter } from '@deansu/adapter-css'

const result = await cssAdapter.analyze({
  uri: 'file:///project/styles.css',
  languageId: 'css',
  content: `
    :root {
      --brand: #2457a7;
    }

    .card {
      color: var(--brand);
    }
  `,
})

console.log(result.rules)
console.log(result.classDefinitions)
console.log(result.customProperties)
console.log(result.diagnostics)
```

The CSS adapter discovers normalized stylesheet rules, class
definitions, custom property definitions and references, and
supported stylesheet imports.

Import discovery identifies authored references. It does not
automatically acquire or analyze the referenced stylesheets.

## Analyze HTML

```typescript
import { htmlAdapter } from '@deansu/adapter-html'

const result = await htmlAdapter.analyze({
  uri: 'file:///project/index.html',
  languageId: 'html',
  content: '<article class="card featured">Available</article>',
})

console.log(result.classReferences)
console.log(result.elements)
console.log(result.diagnostics)
```

The HTML adapter discovers authored markup elements and static
class references.

The example contains references to the classes `card` and `featured`.
Determining whether those classes have corresponding stylesheet
definitions requires additional analysis.

The adapter does not execute scripts or inspect a live browser DOM.

## Analyze React

```typescript
import { reactAdapter } from '@deansu/adapter-react'

const result = await reactAdapter.analyze({
  uri: 'file:///project/Card.tsx',
  languageId: 'typescriptreact',
  content: `
    import './card.css'

    function Card() {
      return <article className="card">Available</article>
    }
  `,
})

console.log(result.classReferences)
console.log(result.elements)
console.log(result.componentDeclarations)
console.log(result.externalStyleReferences)
console.log(result.diagnostics)
```

The React adapter discovers authored JSX elements, class references,
component information, inline styles, and supported external
stylesheet references.

Use the shared project analyzer to connect imported stylesheets
with available framework findings.

See [React JSX and TSX](/docs/frameworks/react) for supported
React syntax, component ownership, and framework-specific limitations.

## Analyze Vue

```typescript
import { vueAdapter } from '@deansu/adapter-vue'

const result = await vueAdapter.analyze({
  uri: 'file:///project/Card.vue',
  languageId: 'vue',
  content: `
    <template>
      <article class="card">Available</article>
    </template>

    <style scoped>
      .card {
        color: red;
      }
    </style>
  `,
})

console.log(result.classReferences)
console.log(result.elements)
console.log(result.diagnostics)
```

The Vue adapter discovers template findings, embedded stylesheet
information, and supported external resource references.

Use the shared project analyzer to analyze embedded stylesheets
and connect their findings with component markup.

See [Vue single-file components](/docs/frameworks/vue) for supported
Vue syntax, styling scopes, and framework-specific limitations.

## Analyze Svelte

```typescript
import { svelteAdapter } from '@deansu/adapter-svelte'

const result = await svelteAdapter.analyze({
  uri: 'file:///project/Card.svelte',
  languageId: 'svelte',
  content: `
    <article class="card">Available</article>

    <style>
      .card {
        padding: 16px;
      }
    </style>
  `,
})

console.log(result.classReferences)
console.log(result.elements)
console.log(result.diagnostics)
```

The Svelte adapter discovers authored template findings,
class references, component ownership and embedded stylesheets.

Use the shared project analyzer to analyze embedded stylesheets
and connect their findings with component markup.

See [Svelte components](/docs/frameworks/svelte) for supported
Svelte syntax, styling scopes, and framework-specific limitations.

## Analyze Angular

```typescript
import { angularAdapter } from '@deansu/adapter-angular'

const result = await angularAdapter.analyze({
  uri: 'file:///project/Card.ts',
  languageId: 'typescript',
  content: `
    import { Component } from '@angular/core'

    @Component({
      template: '<article class="card">Available</article>',
      styles: ['.card { color: red; }'],
    })
    class Card {}
  `,
})

console.log(result.classReferences)
console.log(result.elements)
console.log(result.componentDeclarations)
console.log(result.styleBlocks)
console.log(result.diagnostics)
```

The Angular adapter discovers component declarations, template
findings, embedded stylesheet information, and supported external
resource references.

Use the shared project analyzer to analyze embedded stylesheets
and external resources in their referencing component context.

See [Angular components and templates](/docs/frameworks/angular)
for supported Angular syntax, component ownership, and
framework-specific limitations.

## Understand adapter results

Adapters return normalized analysis results rather than exposing
parser-specific syntax trees.

| Result category    | Purpose                                                                |
| ------------------ | ---------------------------------------------------------------------- |
| Status             | Indicates whether analysis completed, was partial, or failed.          |
| Diagnostics        | Describe analysis problems and limitations.                            |
| Framework findings | Describe markup, class references, and available resource information. |
| Styling findings   | Describe stylesheet rules, class definitions, and custom properties.   |

Framework and styling adapters expose different result contracts.
Do not assume that every adapter returns the same finding categories.

Inspect the result status and diagnostics before consuming findings.

## Preserve source locations

Deansu associates findings with their original source documents
and source ranges.

Use these locations to highlight source text, navigate to findings,
or associate diagnostics with an editor document.

Keep the analyzed source text available when displaying findings.
If the document changes, previously returned locations may no longer
correspond to the updated content.

## Analyze multiple documents

Individual adapters do not automatically connect their findings
with other source documents.

Use a document analysis index when maintaining analysis results
across document updates.

Use the shared project analyzer when connecting markup with
stylesheets, analyzing embedded styles, or resolving supported
external resources.

## Current limitations

Individual document analysis does not provide complete runtime
selector matching, computed browser styles, application rendering,
or arbitrary expression evaluation.

Unsupported syntax and analysis capabilities depend on the
selected adapter.
