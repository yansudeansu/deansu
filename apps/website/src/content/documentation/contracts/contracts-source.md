---
title: Source documents and locations
label: Source documents
description: Represent source documents, original source locations and document providers.
keywords:
  - SourceDocument
  - SourceDocumentProvenance
  - SourceLocation
  - SourceRange
  - SourceOffsetRange
  - MappedSourceContent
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

| Export                     | Purpose                                                 |
| -------------------------- | ------------------------------------------------------- |
| `SourceDocument`           | Document URI, language identifier and original content. |
| `SourceDocumentProvenance` | Optional package acquisition provenance.                |
| `LanguageId`               | Open-ended source language identifier.                  |
| `SourcePosition`           | Line, column and UTF-16 offset.                         |
| `SourceRange`              | Inclusive start and exclusive end positions.            |
| `SourceLocation`           | Document URI and source range.                          |
| `DocumentProvider`         | Read-only access to available source documents.         |

Language identifiers should use lowercase canonical names,
such as `css`, `html` and `vue`.

The language identifier contract is not restricted to the
languages currently supported by Deansu.

### Source document provenance

A source document can include an optional `provenance` object
identifying the package from which it was acquired.

| Property         | Meaning                           |
| ---------------- | --------------------------------- |
| `origin`         | `workspace` or `dependency`.      |
| `packageName`    | Name of the referenced package.   |
| `packageRootUri` | URI identifying the package root. |

Provenance describes the document's acquisition origin.
It does not replace the document URI or alter source locations.

Ordinarily discovered documents do not require package provenance.

### Source position conventions

- Lines and columns are zero-based.
- Offsets are measured in UTF-16 code units.
- Range starts are inclusive.
- Range ends are exclusive.
- Locations retain the original document URI.

### Decoded source content

| Export                | Purpose                                                                 |
| --------------------- | ----------------------------------------------------------------------- |
| `SourceOffsetRange`   | Inclusive start and exclusive end offsets relative to authored content. |
| `MappedSourceContent` | Decoded text and corresponding original source ranges.                  |

Each UTF-16 code unit in the decoded value has a corresponding
source range.

Multiple code units can share the same original range.
Removed source characters do not require mapping entries.

These contracts support decoded content such as escaped
JavaScript strings and normalized HTML attribute values.

They do not represent general compiler source maps.

### Document providers

A document provider exposes two required operations:

```typescript
import type { DocumentProvider, SourceDocument } from '@deansu/contracts'

const documents = new Map<string, SourceDocument>()

const provider: DocumentProvider = {
  get: (uri) => documents.get(uri),
  list: () => [...documents.values()],
}
```

Providers can optionally implement `isExcluded(uri)` to
identify resources omitted by their acquisition policy.

An excluded URI does not necessarily identify an existing
resource.

Resource acquisition and document mutation remain the
responsibility of the consuming application.

The provider contract does not require filesystem or browser
APIs.
