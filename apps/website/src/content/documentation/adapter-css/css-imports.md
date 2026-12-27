---
title: CSS stylesheet imports
label: Stylesheet imports
description: Discover authored CSS import references, placement information and import modifiers.
keywords:
  - extractCssImports
  - CssImportExtractionResult
  - StylesheetImport
  - stylesheet imports
  - '@import'
  - import modifiers
---

## Stylesheet imports

Supported top-level import references are available through
`result.imports`.

For example:

```css
@import './tokens.css';
@import './components.css' layer(components);
```

Import findings retain authored specifiers, source locations,
placement information and available modifiers.

Repeated import occurrences remain distinct.

The adapter does not acquire imported files or determine their
runtime applicability.

Use [programmatic project analysis](/docs/programmatic/projects)
to connect supported imports with available source documents.

## `extractCssImports`

Use this function when only stylesheet import discovery
is required, without full stylesheet normalization.

```typescript
import { extractCssImports } from '@deansu/adapter-css'

const result = extractCssImports({
  uri: 'file:///project/styles.css',
  languageId: 'css',
  content: "@import './tokens.css';",
})

console.log(result.imports)
console.log(result.diagnostics)
```

The function returns a `CssImportExtractionResult` containing
the discovered imports and parser diagnostics.

It does not resolve or load imported resources.

An empty import collection does not necessarily indicate
successful parsing. Inspect the diagnostics as well.
