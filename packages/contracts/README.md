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

### Framework adapter capabilities

Framework adapters can optionally provide `analyzeStyleBoundaries`
to interpret normalized stylesheet rules and their surrounding
styling scopes using framework-specific semantics.

An unavailable capability is represented by an undefined property,
rather than an empty collection of boundary findings.

Component ownership identifies authored source relationships.
Ownership and resource associations remain independent of styling
scope and do not establish runtime component hierarchy or
exclusive stylesheet ownership.

### Contextual analysis contracts

The public contracts describe authored module imports, markup
attribute and class evidence, structural relationships and
inline style declaration inputs.

Styling adapters can provide declaration value evidence,
structured selector tests and custom property registrations.

Optional discovery collections distinguish unavailable analysis
from completed discovery with an empty result.

`HtmlScriptReference` describes authored external classic and module
script references, including their specifiers, original source
locations, and optional resource resolution limitations.

Framework analysis results can expose these references through
`htmlScriptReferences`. Script references and application entry
evidence remain independent of runtime execution, stylesheet
inclusion, and stylesheet ordering.

Consumers using exhaustive switches should review the additional
markup and selector variants.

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
