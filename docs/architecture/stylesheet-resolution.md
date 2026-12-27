# Stylesheet resolution

## Overview

Stylesheet resolution establishes the applicable sequence of
stylesheets and style rules from a collection of source documents.

It separates document discovery from stylesheet participation
and provides a foundation for source-order-sensitive analysis.

The resolution model is independent of browser APIs,
filesystem access and network requests.

## Package responsibilities

### Contracts

The `@deansu/contracts` package defines the shared stylesheet
import representation.

Import information preserves the target, relevant modifiers
and source locations.

The representation remains independent of parser-specific
syntax trees.

### CSS adapter

Stylesheet import extraction is implemented in:

`packages/adapter-css/src/stylesheet-import.ts`

The CSS adapter identifies stylesheet imports and normalizes
their information into the shared analysis model.

The adapter does not load imported resources or establish
the final stylesheet sequence.

### Core

Stylesheet resolution is implemented in:

`packages/core/src/stylesheet-resolution.ts`

The core resolves supported imports against supplied source
documents using an explicit entry stylesheet.

Resource discovery and document acquisition remain the
responsibility of the consuming application.

## Relationship to project analysis

The entry-based stylesheet resolver and the shared project analyzer
serve different analysis purposes.

| Operation                         | Purpose                                                        |
| --------------------------------- | -------------------------------------------------------------- |
| Entry-based stylesheet resolution | Establish supported stylesheet participation and source order. |
| Project resource resolution       | Discover and resolve relationships across available documents. |
| Contextual stylesheet analysis    | Preserve component scopes and authored import occurrences.     |

The [project analyzer](./project-analysis.md) resolves resource
relationships and traverses imports from embedded and external
stylesheet interpretations.

Its contextual import traversal does not establish cascade order
or evaluate import conditions.

Both operations resolve resources supplied by consumers without
acquiring missing documents.

## Resolution model

Resolution begins with an entry stylesheet.

Supported local imports are resolved relative to their
importing stylesheet.

Imported content participates in the resolved sequence
according to authored import order.

Consider the following entry stylesheet:

```css
@import './tokens.css';
@import './components.css';
@import './overrides.css';
```

The resulting stylesheet sequence preserves the relationship
between the imported stylesheets and the entry stylesheet.

Nested imports are resolved recursively within the supported
import model.

Repeated imports preserve their authored occurrences rather
than being globally deduplicated.

## Circular imports

An import may directly or indirectly reference a stylesheet
that is already being resolved.

Circular relationships must be detected to prevent
unbounded recursion.

Cycle detection must distinguish between an active import
chain and a stylesheet that has previously been resolved.

A repeated import is not necessarily a circular import.

## Diagnostics

Resolution can report problems involving:

- Missing local stylesheet targets.
- Circular import relationships.
- Unsupported import modifiers.
- Invalid import placement.
- Unsupported import targets.

Diagnostics preserve source information so consuming
applications can identify the relevant import declaration.

An unresolved or unsupported import must not be silently
interpreted as successfully loaded stylesheet content.

## Document discovery and participation

A source document can be available to the analysis engine
without participating in the resolved stylesheet sequence.

Document-wide findings may therefore include definitions
and references from stylesheets that are not reachable
from the selected entry stylesheet.

Consumers must distinguish between:

- Available source documents.
- Discovered definitions and references.
- Resolved stylesheet participation.
- Inferred declaration priority.

The order in which documents are discovered or presented
by a consuming application does not establish cascade order.

## Integration with cascade analysis

Resolved stylesheet order provides the source-order context
required by declaration ranking.

When declaration importance and selector specificity are
equal, source order can determine declaration priority.

The resolution operation does not itself evaluate selector
matching or declaration priority.

These responsibilities are described in
[static cascade analysis](./cascade-analysis.md).

## Current limitations

The current resolution model supports unconditional,
unlayered local stylesheet imports.

It does not implement:

- Network resource acquisition.
- Conditional import evaluation.
- Cascade layer ordering.
- Framework-specific module resolution.
- Build-tool-specific import transformations.
- Complete browser stylesheet loading behavior.

Unsupported imports remain explicit limitations.

## Design principles

- Keep resource acquisition outside the analysis core.
- Preserve authored import order.
- Preserve repeated import occurrences.
- Detect circular import relationships.
- Preserve source locations.
- Separate document discovery from stylesheet participation.
- Share resolution behavior across consuming applications.
- Represent unsupported import contexts explicitly.
