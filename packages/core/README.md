# @deansu/core

Framework-independent static analysis engine for Deansu.

## Overview

The core engine coordinates analysis adapters, source documents,
resource relationships, and normalized analysis findings.

Concrete language adapters are supplied by consumers.

## Usage

```typescript
import { createSourceDocumentIndex } from '@deansu/core'

const documents = createSourceDocumentIndex()

documents.register({
  uri: 'file:///project/styles.css',
  languageId: 'css',
  content: '.card { color: red; }',
})

console.log(documents.list())
```

## Public API

| Export                            | Purpose                                       |
| --------------------------------- | --------------------------------------------- |
| `createAdapterRegistry`           | Register and select analysis adapters.        |
| `createProjectAnalyzer`           | Coordinate project-wide analysis.             |
| `createDocumentAnalysisIndex`     | Maintain incremental document analysis.       |
| `createSourceDocumentIndex`       | Maintain available source documents.          |
| `createClassIndex`                | Index class definitions and references.       |
| `createCustomPropertyIndex`       | Index custom property occurrences.            |
| `collectAnalysisFindings`         | Collect normalized analysis findings.         |
| `traceCustomPropertyDependencies` | Trace potential custom property dependencies. |
| `detectPotentialStyleConflicts`   | Identify potentially competing declarations.  |
| `resolveStylesheetImports`        | Resolve entry-based stylesheet participation. |
| `createLocalResourceResolver`     | Create a local resource specifier resolver.   |

Additional public utilities support source mapping, selector
comparison, declaration priority, and styling boundaries.

## Requirements

- Node.js 24 or later for package development.
- Appropriate analysis adapters for the source languages being analyzed.

The core depends on `@deansu/contracts` and remains independent
of filesystem APIs and concrete language parsers.

## Current limitations

Static analysis findings do not establish complete runtime
selector matching, stylesheet applicability, cascade resolution,
or computed styles.

The core does not acquire files, fetch remote resources, or
execute application code.

## Documentation

- [Project analysis](https://github.com/yansudeansu/deansu/blob/master/docs/architecture/project-analysis.md)
- [Incremental document indexing](https://github.com/yansudeansu/deansu/blob/master/docs/architecture/incremental-document-indexing.md)
- [Shared analysis findings](https://github.com/yansudeansu/deansu/blob/master/docs/architecture/analysis-findings.md)
- [Custom property dependencies](https://github.com/yansudeansu/deansu/blob/master/docs/architecture/custom-property-dependencies.md)
- [Static cascade analysis](https://github.com/yansudeansu/deansu/blob/master/docs/architecture/cascade-analysis.md)
