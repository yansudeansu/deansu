# Source document index

## Overview

The source document index is an environment-independent, in-memory
collection of source documents provided to the analysis engine.

It is implemented in `@deansu/core` and uses source document contracts
defined in `@deansu/contracts`.

## Usage

```typescript
import { createSourceDocumentIndex } from '@deansu/core'

const documents = createSourceDocumentIndex()

documents.register({
  uri: 'file:///src/button.css',
  languageId: 'css',
  content: '.button { color: red; }',
})

const document = documents.get('file:///src/button.css')
```

## Public API

| Operation            | Description                                                        |
| -------------------- | ------------------------------------------------------------------ |
| `size`               | Returns the number of registered documents.                        |
| `register(document)` | Registers or replaces a document.                                  |
| `get(uri)`           | Returns a document or undefined.                                   |
| `has(uri)`           | Checks whether a document is registered.                           |
| `remove(uri)`        | Removes a document and reports whether it existed.                 |
| `list()`             | Returns a snapshot of all registered documents in insertion order. |

## Document identity

Documents are identified by their exact URI.

The index does not normalize paths, convert case, or validate URI
schemes. Consumers are responsible for providing consistent document
identifiers.

Both file-based and virtual documents are supported.

## Document replacement

Registering a document with an existing URI replaces the previous
document without increasing the index size or changing its insertion
position.

Removing and subsequently registering a document places it at the end
of the insertion order.

## Immutability

Registered documents are copied and frozen before being stored.

Changes to the original input object do not affect the index.

Previously retrieved documents remain unchanged when their registered
counterparts are replaced.

The list operation creates a separate array snapshot, preventing
changes to the returned collection from modifying internal storage.

The returned array is readonly at the type level. Stored document
objects are also frozen at runtime.

## Environment independence

The index does not access the filesystem, browser APIs, or framework
internals.

Documents are supplied directly by consumers, allowing the same index
to be used by the CLI, browser playground, language server, and other
integrations.

Each index instance maintains independent internal storage.

## Current limitations

The document index does not perform:

- Filesystem discovery.
- File watching.
- Document version tracking.
- Dependency resolution.
- Parsing or style analysis.
- Incremental analysis invalidation.

These capabilities belong to subsequent implementation work.
