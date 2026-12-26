# Potential style conflict detection

## Overview

Deansu identifies potentially competing style declarations without
claiming complete selector matching or CSS cascade resolution.

Conflict detection operates on normalized style rules and is implemented
in `@deansu/core`.

The CSS adapter supplies source-level information through the shared
contracts defined in `@deansu/contracts`.

## Design principles

- Parser-independent conflict analysis.
- Conservative selector subject comparison.
- Explicit representation of uncertainty.
- Accurate source traceability.
- Independent comparison of cascade-related factors.
- No claims of confirmed runtime conflicts.

## Architecture

| Module                 | Responsibility                                 |
| ---------------------- | ---------------------------------------------- |
| `selector-subject.ts`  | Extracts explicit selector subject details.    |
| `media-type.ts`        | Extracts required media types.                 |
| `selector-overlap.ts`  | Compares selector subject constraints.         |
| `property-overlap.ts`  | Identifies overlapping declaration properties. |
| `condition-overlap.ts` | Compares known conditional contexts.           |
| `style-conflict.ts`    | Detects potential declaration conflicts.       |

Selector subject and media type extraction belong to the CSS adapter.

Selector, property, and condition comparison belong to the core
analysis engine.

The core does not depend on CSS Tree or another concrete parser.

## Public API

```typescript
import { cssAdapter } from '@deansu/adapter-css'
import { detectPotentialStyleConflicts } from '@deansu/core'

const result = await cssAdapter.analyze({
  uri: 'file:///styles.css',
  languageId: 'css',
  content: `
.button {
  color: red;
}

.primary {
  color: blue;
}
`,
})

const conflicts = detectPotentialStyleConflicts(result.rules)
```

The function accepts normalized style rules from one or more source
documents.

The result contains potential conflicts between declarations whose
selectors may affect the same styling subject.

Conflict detection does not modify the supplied rules.

## Selector subjects

A `SelectorSubject` represents explicit constraints on the subject
of a selector.

Available constraints include:

- An unqualified type name.
- An explicit ID.
- A supported pseudo-element target.

Constraints are extracted from the rightmost selector compound.

Ancestor constraints and functional pseudo-class arguments are not
used to establish subject identity.

CSS identifier escapes are decoded while authored selector text
and locations remain unchanged.

Pseudo-element targets distinguish between:

- Null: the selector targets an ordinary element.
- A string: the selector targets a recognized pseudo-element.
- Undefined: the target cannot be established reliably.

An absent subject indicates that subject information is unavailable
or unsupported.

An empty subject represents available information without established
explicit constraints.

### Subject comparison

Selectors may be considered potentially overlapping even when they
use different class names.

For example, `.button` and `.primary` may affect an element containing
both classes.

Known incompatible subject constraints exclude a candidate pair.

Examples include:

- Different explicit type names.
- Different explicit IDs under the supported single-ID element model.
- Different known pseudo-element targets.
- An ordinary element and a known pseudo-element target.

Name comparison is conservative with respect to ASCII case differences.

Namespace-specific identity, ancestor relationships, actual element
attributes, and functional pseudo-class matching are not resolved.

Selectors without subject information are excluded from conflict
candidate discovery.

## Property overlap

Conflict detection compares the properties affected by declarations.

Normalized property names are used when available.

Ordinary property names are compared without ASCII case distinctions.
Custom property names remain case-sensitive.

The analysis recognizes identical properties and selected shorthand
relationships.

Examples include:

| First property | Second property       | Overlapping property  |
| -------------- | --------------------- | --------------------- |
| `color`        | `COLOR`               | `color`               |
| `margin`       | `margin-left`         | `margin-left`         |
| `padding`      | `padding-top`         | `padding-top`         |
| `border`       | `border-image-source` | `border-image-source` |
| `flex`         | `flex-grow`           | `flex-grow`           |
| `--brand`      | `--brand`             | `--brand`             |

Supported shorthand relationships include common box, border,
background, font, flex, grid placement, alignment, overflow,
list-style, and text-decoration properties.

Some shorthand relationships account for reset-only properties.

Shorthand mappings are intentionally bounded rather than a complete
CSS property database.

The analysis does not expand shorthand values into computed longhand
values.

Declarations with the same comparable property name and equivalent
source value text are excluded.

Ordinary property values are compared after trimming surrounding CSS
whitespace. Custom property values retain exact text comparison.

Semantic equivalence between differently authored values is not
established.

## Conditional contexts

Conditional overlap describes whether known styling conditions
permit a potential relationship.

| Result                    | Meaning                                        |
| ------------------------- | ---------------------------------------------- |
| `unconditional`           | Neither rule has recorded conditions.          |
| `shared-conditions`       | Both rules have identical condition sequences. |
| `potentially-overlapping` | Different conditions may apply simultaneously. |

Identical condition sequences are determined using condition kinds
and authored condition text.

Known incompatible required media types exclude a potential conflict.

For example:

```css
@media screen {
  .button {
    color: red;
  }
}

@media print {
  .button {
    color: blue;
  }
}
```

The CSS adapter records a required media type when every supported
query alternative requires the same `screen` or `print` media type.

Negated media queries, mixed media alternatives, and queries without
an established required media type do not provide this constraint.

Contradictory required media types in nested condition sequences
also exclude candidate relationships.

Feature ranges, supports expressions, container queries, and other
conditional expressions are not evaluated.

## Conflict candidates

Each `StyleConflictCandidate` retains:

- The individual selector.
- The declaration.
- The containing normalized style rule.

Candidates are indexed by their affected properties.

This avoids comparing unrelated declarations solely because they
belong to the same analysis input.

Candidate pairs sharing multiple affected properties produce one
finding containing their overlapping properties.

Multiple selectors belonging to the same authored declaration
do not create conflicts with each other.

Distinct declarations within the same rule may produce findings.

Inherited declaration groups preserve their original selector
locations and independent declaration locations.

## Conflict findings

A `PotentialStyleConflict` contains:

- The first and second candidates.
- The overlapping properties.
- An importance comparison.
- A specificity comparison.
- A conditional overlap classification.
- Inferred analysis evidence.

Importance and specificity are compared independently.

Comparison results identify the first candidate, second candidate,
or equality.

Specificity may additionally be unknown when one or both selector
specificities are unavailable.

These comparisons describe individual factors rather than a winning
cascade declaration.

Scopes, layers, nesting, and provenance remain available through
the original normalized style rules.

Input order determines candidate ordering, not CSS cascade precedence.

## Evidence and source locations

Every potential conflict uses inferred evidence.

Evidence includes a human-readable reason and source locations for
both selectors and both declarations.

The available source information allows developer-facing tools to
navigate directly to the potentially competing declarations.

A finding does not establish that:

- Both stylesheets are loaded.
- Both selectors match an element.
- Both styling scopes are applicable.
- Both conditions are satisfied.
- The declarations constitute an unintended override.

Potential conflicts are analysis findings rather than automatic
CSS errors or diagnostics.

## Validation

Unit tests cover:

- Explicit selector subject extraction.
- Escaped identifiers and pseudo-element targets.
- Compatible and incompatible subject constraints.
- Property name normalization and shorthand overlap.
- Conditional overlap and incompatible media types.
- Importance and specificity comparison.
- Candidate ordering and duplicate prevention.
- Missing or unsupported analysis information.

Cross-package integration tests exercise real CSS adapter results
through the public core conflict detection API.

Integration coverage includes cross-document conflicts, negative cases,
nested declaration groups, selector lists, and original source locations.

## Current limitations

Conflict detection does not currently perform:

- Complete selector matching.
- Full selector satisfiability analysis.
- Namespace-aware element identity resolution.
- Complete CSS shorthand expansion.
- Logical-to-physical property mapping.
- Wildcard property expansion through `all`.
- Semantic declaration value comparison.
- Complete conditional expression evaluation.
- Component, CSS Module, or CSS scope applicability resolution.
- Cascade layer ordering and identity resolution.
- Stylesheet loading or document-order resolution.
- Complete CSS cascade resolution.
- Runtime style inspection.

The analysis may report intentional overrides and other relationships
that never become actual runtime conflicts.

Unsupported or unavailable information can also prevent potential
relationships from being discovered.

The absence of findings does not establish the absence of style
conflicts.

## Related analysis architecture

- [Static cascade analysis](./cascade-analysis.md)
- [Shared analysis findings](./analysis-findings.md)
