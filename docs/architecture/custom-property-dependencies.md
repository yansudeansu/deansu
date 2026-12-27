# CSS custom property dependency tracing

## Overview

Deansu identifies relationships between custom property declarations
and source-level references to those properties.

The analysis consists of three parts:

- Custom property discovery in `@deansu/adapter-css`.
- Document-aware indexing in `@deansu/core`.
- Potential dependency graph analysis in `@deansu/core`.

Shared contracts are defined in `@deansu/contracts`.

The analysis does not determine computed CSS values.

## Discovery

Custom property definitions are discovered from normalized style
declarations.

References are discovered from explicitly closed `var()` expressions
within declaration values, including custom property values and
nested fallback expressions.

The CSS adapter reuses CSS Tree's tokenizer without enabling
structured parsing of all custom property values.

This preserves support for arbitrary custom property token sequences
and avoids introducing an additional parser dependency.

Strings and comments are not interpreted as custom property
references.

Names are decoded using CSS identifier escaping rules and compared
case-sensitively.

Original authored text remains accessible through source locations.

## Source locations

Definitions retain the location of their original property name.

References retain:

- The location of the referenced property name.
- The location of the complete `var()` expression.
- The location of the consuming declaration.
- The location and original text of any fallback.

Source locations use the shared zero-based UTF-16 conventions.

Fallback information distinguishes between:

| Expression           | Fallback text |
| -------------------- | ------------- |
| `var(--color)`       | Unavailable   |
| `var(--color,)`      | Empty string  |
| `var(--color, blue)` | Authored text |

Fallback text preserves whitespace, comments, commas and nested
expressions.

An empty fallback is distinct from an absent fallback.

## Styling context

Every custom property definition and reference retains its surrounding
styling context.

This includes:

- Selectors and selector origin.
- Conditional styling contexts.
- Styling scopes.
- Cascade layers.
- Enclosing style rules.
- Original rule or declaration group location.

Context information allows consumers to distinguish definitions
authored under different conditions and scopes.

It does not establish whether those conditions are satisfied,
whether selectors match, or whether a definition is inherited.

## Adapter results

Styling adapters may provide custom property findings through
`StylingAnalysisResult.customProperties`.

Undefined indicates that custom property analysis is unavailable.

Empty definition and reference arrays indicate that no occurrences
were discovered.

The CSS adapter provides available findings for complete and partial
analysis results.

Failed analysis results do not contain custom property findings.

## Custom property index

`createCustomPropertyIndex()` creates an independent, environment-free
index of document findings.

Documents are identified by their URI.

Registering a document replaces its previous findings. Removing a
document removes its definitions, references and declaration ownership
entries.

Registered findings are protected by immutable snapshots.

Lookup order is deterministic and repeated authored occurrences
are preserved.

The index supports:

- Definition lookup by custom property name.
- Reference lookup by custom property name.
- Reference lookup within a declaration or definition.
- Potential dependencies for references.
- Potential consumers of definitions.
- References without indexed candidate definitions.

Declaration identity is based on the source URI, source offsets
and property name rather than object identity.

This allows declaration ownership to be preserved when findings
are copied into immutable snapshots.

Declaration reference queries can additionally specify styling scopes.
Definition-based queries use the definition's surrounding scopes.

Dependency traversal distinguishes contextual declaration and reference
identities using their ordered styling scopes.

This preserves distinct contextual occurrences of the same authored
declaration without establishing runtime scope compatibility.

Potential dependency candidates remain name-based.

## Dependency relationships

A potential dependency connects a custom property reference
to an indexed definition of the same name.

Multiple definitions of the same property remain distinct
potential candidates.

Every dependency is supported by inferred evidence containing
the original reference and definition locations.

For example:

```css
:root {
  --primary: red;
  --accent: var(--primary);
}

.button {
  color: var(--accent);
}
```

The reference to `--accent` can be traced through its definition
to the reference and definition of `--primary`.

This establishes a potential dependency chain, not a confirmed
computed value.

## Dependency graph analysis

`traceCustomPropertyDependencies()` analyzes dependencies reachable
from a supplied reference and its indexed nested fallback references.

`analyzeCustomPropertyDependencies()` analyzes potential dependencies
across all registered documents.

The analysis returns:

- Potential dependency relationships.
- References without indexed candidate definitions.
- Potential cycle witnesses.

Traversal uses an explicit stack and tracks visited declarations.

Shared dependencies are not repeatedly expanded, and repeated
dependency edges are not duplicated.

Dependency analysis does not require recursive function calls.

## Potentially unresolved references

A reference is potentially unresolved when no indexed definition
has the same decoded custom property name.

Fallback availability does not change this relationship.

An unresolved reference may still have a valid fallback or a
definition outside the analyzed documents.

Conversely, an indexed candidate definition does not guarantee
that the property can be resolved.

Potentially unresolved references are analysis findings, not
automatic CSS syntax errors.

## Potential dependency cycles

Custom property definitions may reference one another.

For example:

```css
:root {
  --first: var(--second);
  --second: var(--first);
}
```

Graph traversal detects dependencies returning to active
declarations in the current traversal path.

Each cycle witness retains the involved definitions and dependency
edges.

Cycle witnesses are based on declaration identity, not merely
custom property names.

The analysis does not enumerate every possible cycle permutation.

Definitions within a potential cycle may have different scopes,
selectors or conditions. Consequently, a potential cycle does
not establish a computed-value failure.

References in fallback expressions also contribute potential
dependencies.

## Example

```typescript
import { cssAdapter } from '@deansu/adapter-css'
import { createCustomPropertyIndex, traceCustomPropertyDependencies } from '@deansu/core'

const index = createCustomPropertyIndex()

const result = await cssAdapter.analyze({
  uri: 'file:///styles.css',
  languageId: 'css',
  content: `
    :root {
      --primary: red;
      --accent: var(--primary);
    }

    .button {
      color: var(--accent);
    }
  `,
})

if (result.customProperties) {
  index.register({
    documentUri: result.documentUri,
    ...result.customProperties,
  })
}

const reference = index.findReferences('--accent')[0]

if (reference) {
  const trace = traceCustomPropertyDependencies(index, reference)

  console.log(trace.dependencies)
  console.log(trace.potentiallyUnresolvedReferences)
  console.log(trace.potentialCycles)
}
```

## Validation

Unit tests cover token traversal, original source locations,
fallbacks, immutable findings, indexing and dependency graph analysis.

Cross-document integration tests exercise the public CSS adapter
and core APIs together.

Long dependency chains are tested without relying on recursive
graph traversal.

## Current limitations

Custom property dependency tracing does not currently perform:

- Complete CSS value grammar validation.
- Selector matching or stylesheet applicability analysis.
- Cascade and inheritance resolution.
- Evaluation of media, supports or container conditions.
- Fallback selection or computed-value substitution.
- Registration analysis through `@property`.
- External stylesheet resolution.
- Runtime verification of dependency cycles.

Discovery is limited to declarations normalized by the CSS adapter.
Unsupported syntax and at-rule blocks retain the adapter's existing
analysis limitations.

External resource resolution is handled separately by the
[project analyzer](./project-analysis.md), which can include
contextual stylesheet findings in dependency analysis.

Other analysis capabilities can be extended without changing
the meaning of potential dependency relationships.
