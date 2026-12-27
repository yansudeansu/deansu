---
title: Source documents and locations
label: Source documents
description: Represent source documents, original source locations and document providers.
keywords:
  - SourceDocument
  - SourceLocation
  - SourceRange
  - SourcePosition
  - LanguageId
  - DocumentProvider
  - UTF-16
  - source offsets
---

Source contracts identify the original documents and locations used throughout Deansu.

## Usage

```typescript
import type { SourceDocument, SourceLocation } from '@deansu/contracts'

const document: SourceDocument = {
  uri: 'file:///project/styles.css',
  languageId: 'css',
  content: '.card { color: red; }',
}

function readSource(document: SourceDocument, location: SourceLocation): string | undefined {
  if (document.uri !== location.uri) {
    return undefined
  }

  return document.content.slice(location.range.start.offset, location.range.end.offset)
}
```

Use type imports when consuming the public contracts.

## Source documents

| Export             | Purpose                                                 |
| ------------------ | ------------------------------------------------------- |
| `SourceDocument`   | Document URI, language identifier and original content. |
| `LanguageId`       | Open-ended source language identifier.                  |
| `SourcePosition`   | Line, column and UTF-16 offset.                         |
| `SourceRange`      | Inclusive start and exclusive end positions.            |
| `SourceLocation`   | Document URI and source range.                          |
| `DocumentProvider` | Read-only access to available source documents.         |

Language identifiers should use lowercase canonical names,
such as `css`, `html` and `vue`.

The language identifier contract is not restricted to the
languages currently supported by Deansu.

### Source position conventions

- Lines and columns are zero-based.
- Offsets are measured in UTF-16 code units.
- Range starts are inclusive.
- Range ends are exclusive.
- Locations retain the original document URI.

### Document providers

A document provider exposes two operations:

```typescript
import type { DocumentProvider, SourceDocument } from '@deansu/contracts'

const documents = new Map<string, SourceDocument>()

const provider: DocumentProvider = {
  get: (uri) => documents.get(uri),
  list: () => [...documents.values()],
}
```

Resource acquisition and document mutation remain the
responsibility of the consuming application.

The provider contract does not require filesystem or browser
APIs.
