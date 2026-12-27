# @deansu/contracts

Shared TypeScript contracts for the Deansu analysis ecosystem.

## Overview

This package defines the common data model used by analysis
adapters, the core engine, and developer tools.

It provides type-only exports without package dependencies.

## Usage

```typescript
import type { SourceDocument } from '@deansu/contracts'

const document: SourceDocument = {
  uri: 'file:///project/styles.css',
  languageId: 'css',
  content: '.card { color: red; }',
}
```

## Public API

| Contract group           | Purpose                                                          |
| ------------------------ | ---------------------------------------------------------------- |
| Source documents         | Document identity, content, and source locations.                |
| Document providers       | Read-only access to source documents.                            |
| Adapter contracts        | Framework and styling analysis capabilities.                     |
| Styling model            | Selectors, declarations, rules, and styling contexts.            |
| Markup                   | Normalized elements, attributes, and template structure.         |
| Components               | Component declarations, references, and source ownership.        |
| Inline styles            | Authored inline style properties and unresolved expressions.     |
| Resource references      | Embedded styles, external resources, and imports.                |
| Analysis findings        | Class relationships, custom properties, and potential conflicts. |
| Diagnostics and evidence | Analysis status, limitations, and supporting evidence.           |

## Requirements

- Node.js 24 or later for package development.
- TypeScript for consuming the public type contracts.

The package does not require filesystem or browser APIs.

## Current limitations

Contracts describe analysis information but do not perform parsing,
resource acquisition, runtime validation, or analysis.

## Documentation

- [Shared contracts](https://github.com/yansudeansu/deansu/blob/master/docs/architecture/contracts.md)
- [Unified style analysis model](https://github.com/yansudeansu/deansu/blob/master/docs/architecture/style-model.md)
- [Adapter architecture](https://github.com/yansudeansu/deansu/blob/master/docs/architecture/adapters.md)
