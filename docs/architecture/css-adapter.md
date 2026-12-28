# CSS adapter

## Overview

The `@deansu/adapter-css` package analyzes CSS source documents and
converts styling information into Deansu's unified style analysis model.

It implements the `StylingAdapter` contract defined in
`@deansu/contracts` without exposing parser-specific types through
its public API.

## Parser selection

CSS Tree was selected as the CSS parser after considering PostCSS
and Lightning CSS.

The selection was based on the following requirements:

- Structured selector and declaration representations.
- Support for CSS nesting and conditional at-rules.
- Accurate source offsets.
- Recoverable parsing diagnostics.
- Environment-independent operation.
- Minimal external dependencies.

CSS Tree provides the parser structure required by the adapter
without requiring separate selector and value parsers.

The adapter extends CSS Tree's grammar to support implicit
nested style rules without introducing another parser dependency
or modifying authored source content.

## Architecture

The CSS adapter is divided into the following internal modules:

| Module                | Responsibility                                     |
| --------------------- | -------------------------------------------------- |
| `adapter.ts`          | Implements the public styling adapter contract.    |
| `parser.ts`           | Parses CSS and collects syntax diagnostics.        |
| `selector-grammar.ts` | Configures shared and extended parser grammars.    |
| `nesting-grammar.ts`  | Extends parsing of nested style rule blocks.       |
| `source.ts`           | Resolves original source text and locations.       |
| `selector.ts`         | Normalizes authored selectors.                     |
| `specificity.ts`      | Calculates selector specificity.                   |
| `selector-subject.ts` | Extracts explicit selector subject constraints.    |
| `class-definition.ts` | Extracts authored class selector occurrences.      |
| `declaration.ts`      | Normalizes CSS declarations.                       |
| `rule.ts`             | Constructs authored and inherited style rules.     |
| `block.ts`            | Preserves declaration groups and block ordering.   |
| `context.ts`          | Accumulates styling contexts.                      |
| `media-type.ts`       | Extracts known required media types.               |
| `stylesheet.ts`       | Recursively traverses and normalizes stylesheets.  |
| `custom-property.ts`  | Discovers custom property definitions and uses.    |
| `var-reference.ts`    | Extracts references and fallbacks from CSS values. |
| `index.ts`            | Exposes the public package API.                    |

The adapter depends on `@deansu/contracts`, `@deansu/core`,
and CSS Tree.

The contracts and core packages remain independent of CSS Tree.

## Public API

```typescript
import { cssAdapter } from '@deansu/adapter-css'

const result = await cssAdapter.analyze({
  uri: 'file:///styles.css',
  languageId: 'css',
  content: '.button { color: red; }',
})
```

The result conforms to `StylingAnalysisResult` and includes normalized
style rules, class definitions, custom property findings, analysis
stylesheet imports, status, and diagnostics.

The adapter currently supports documents identified by the `css`
language identifier.

## Source locations

Source locations follow the shared Deansu conventions:

- Zero-based lines and columns.
- UTF-16 offsets.
- Inclusive range starts.
- Exclusive range ends.
- Original document URIs.

The adapter converts parser offsets using the reusable source
location resolver provided by `@deansu/core`.

The resolver indexes line endings and uses binary search for
subsequent position lookups.

LF, CRLF, and CR line endings are supported.

## Selectors and declarations

Selectors are preserved as authored source text.

Functional pseudo-class arguments are not emitted as independent
top-level selectors.

Selector specificity is calculated independently for each selector
in a selector list.

When specificity cannot be calculated reliably, the selector is
preserved without a specificity value and an analysis diagnostic
is reported.

The calculation incorporates enclosing style rules and CSS scope
boundaries where applicable.

See [selector specificity analysis](./selector-specificity.md)
for supported syntax, calculation rules, and limitations.

### Selector subjects

The adapter extracts explicit selector subject constraints from
supported structured selectors.

Subject information may include:

- An unqualified type name.
- An explicit ID.
- A recognized pseudo-element target.

Constraints are extracted from the rightmost selector compound.

Identifier escapes are decoded without modifying authored selector
text or source locations.

Ancestor constraints and functional pseudo-class arguments are
not interpreted as direct subject constraints.

Complex or unsupported pseudo-element targets and unsupported
selector syntax may prevent subject extraction.

Nesting selectors do not fabricate subject information from
enclosing style rules.

Subject information is optional and does not establish that a
selector matches an actual element.

### Declaration normalization

Declarations retain the following information:

- Original property spelling.
- Normalized property name.
- Original value text and whitespace.
- Standard importance information.
- Declaration source location.
- Property source location, when available.
- Value source location.

Normalized property names decode CSS identifier escapes.

Ordinary property names use ASCII lowercase normalization.
Custom property names retain their case-sensitive identity.

Normalization does not replace the authored property spelling
or evaluate declaration values.

Complete semantic value comparison belongs to subsequent
analysis stages.

## Class definitions

Class definitions are extracted from structured selector nodes within
authored style rules.

Each definition represents an individual class selector occurrence,
including occurrences inside functional pseudo-class arguments.

Class definitions preserve:

- The decoded class name without its leading dot.
- The original class selector token location, including the dot.
- The containing authored selector location.
- Enclosing styling scopes.
- Styling provenance.

CSS identifier escapes are decoded for name-based analysis without
modifying authored selector text or source ranges.

Repeated class occurrences remain distinct definitions.

Class definitions are extracted from authored rules only. Inherited
declaration groups do not create duplicate definitions.

Attribute selectors, raw selector syntax, and selectors appearing
only in at-rule preludes are not interpreted as class definitions.

Class definition discovery does not establish that the selector
matches an element or that its declarations are applicable.

See [class discovery](./class-discovery.md) for indexing and
cross-document relationship queries.

## Custom property discovery

Custom property definitions and references are extracted from
normalized declaration groups.

Reference discovery uses CSS Tree's tokenizer to identify
explicitly closed `var()` expressions within declaration values.

Structured parsing of all custom property values is not enabled.
This avoids introducing parser restrictions on arbitrary custom
property token sequences.

Custom property discovery preserves:

- Decoded, case-sensitive property names.
- Original property name locations.
- Complete `var()` expression locations.
- Consuming declarations.
- Original fallback text and locations.
- Surrounding styling contexts.

References within nested functions, blocks and fallback expressions
are discovered independently.

Strings and comments are not interpreted as references.

Absent fallbacks and explicitly empty fallbacks are distinguished.

Token-relative offsets are translated into original document
locations using the declaration's value location.

The adapter provides custom property findings for complete and
partial analysis results. Failed results omit these findings.

Custom property indexing, dependency traversal and potential cycle
detection belong to the core analysis engine.

See [CSS custom property dependency tracing](./custom-property-dependencies.md)
for dependency relationships and analysis limitations.

## Stylesheet import discovery

The adapter discovers supported top-level stylesheet import references
through `StylingAnalysisResult.imports`.

Import findings preserve authored resource specifiers, source locations,
placement information, and available import modifiers.

Repeated import occurrences remain distinct.

Discovery does not load imported resources, evaluate import conditions,
or establish stylesheet participation.

The [project analyzer](./project-analysis.md) uses these findings
for resource resolution and contextual import traversal.

## CSS nesting

The adapter supports explicit and implicit nested style rules,
including relative selectors and rules within supported nested
conditional at-rules, cascade layers and CSS scopes.

The parser grammar extension uses balanced token lookahead to
distinguish nested style rules from declarations while preserving
custom property token sequences and parser recovery behavior.

Declaration-only descriptor blocks retain their existing parser
behavior.

The default parser is shared, while adapters requiring additional
selector argument grammar use independently configured parsers.

Nested selectors are preserved without expansion or insertion
of synthetic nesting selectors.

The same parsing capability is available to standalone CSS
documents and CSS stylesheets analyzed through the shared project
analyzer, including embedded, external and imported stylesheets
where supported by the originating adapter.

The adapter maintains enclosing style rules in their original
nesting order.

Declarations preceding nested rules belong to the authored rule.
Subsequent declaration groups and declarations inside nested
conditional at-rules inherit their selectors from the nearest
enclosing authored style rule, subject to CSS scope boundaries.

Inherited groups preserve the original selector locations,
specificity values, and subject information and have their own
declaration group locations.

Rule traversal preserves the relative source order of declaration
groups, nested rules, and nested at-rules.

Authored rules without declarations are retained.

## Styling contexts

The adapter supports the following styling contexts:

| At-rule           | Normalized representation |
| ----------------- | ------------------------- |
| `@media`          | Media condition           |
| `@supports`       | Supports condition        |
| `@container`      | Container condition       |
| `@starting-style` | Other condition           |
| `@layer`          | Cascade layer             |
| `@scope`          | CSS scope                 |

Conditions, scopes, and layers are accumulated without mutating
their enclosing contexts.

Condition and CSS scope text preserves the authored at-rule header,
including formatting and comments.

Media conditions may provide a known required media type when
every supported query alternative requires the same `screen`
or `print` media type.

Media query negation, mixed media alternatives, and feature-only
queries do not establish a required media type.

The adapter does not evaluate media features.

Named cascade layers retain their authored prelude text.
Anonymous cascade layers are represented by a null name.

CSS scope boundaries participate in selector specificity analysis.
Scope root and boundary selectors do not contribute their specificity
to enclosed style rules.

Declarations directly within a CSS scope are not currently normalized
into generated scope rules. They are reported rather than incorrectly
associated with an enclosing authored style rule.

Layer ordering and identity resolution are outside the current
adapter's responsibilities.

## Style conflict analysis

Normalized selectors, declarations, and styling conditions provide
the information required for potential style conflict detection.

The adapter does not compare declarations across normalized rules.

Conflict detection belongs to the core analysis engine and operates
independently of CSS Tree.

See [potential style conflict detection](./style-conflicts.md)
for the comparison model and public API.

## Diagnostics

The adapter retains recoverable CSS syntax diagnostics and
normalizes the remaining available styling information.

Analysis results distinguish between:

- Complete: supported analysis finishes without diagnostics.
- Partial: analysis produces results but encounters diagnostics.
- Failed: the document cannot be analyzed.

Unsupported block at-rules are reported without interpreting
their contents as ordinary style rules.

Unsupported or unresolved selector specificity produces a
`css-unsupported-specificity` diagnostic.

Declarations directly within a CSS scope that cannot be normalized
produce a `css-unsupported-scoped-declaration` diagnostic.

Parser and normalization failures are converted into analysis
diagnostics.

A parser diagnostic does not necessarily mean that the source
is invalid according to the CSS specification. It may indicate
a limitation of the current parser implementation.

## Validation

The adapter includes unit and integration tests covering:

- Valid and malformed CSS documents.
- Source text and location preservation.
- Selector and declaration normalization.
- Selector specificity and functional pseudo-classes.
- Explicit selector subject extraction.
- Escaped identifiers and normalized property names.
- Class definition extraction.
- Repeated class selector occurrences.
- Custom property definitions and decoded names.
- Nested `var()` references and fallback locations.
- Arbitrary custom property token sequences.
- Explicit and implicit nested style rule parsing.
- Explicit and implicit nesting specificity calculations.
- Declaration and nested rule disambiguation.
- Original nested selector and class definition locations.
- CSS scope boundaries.
- Unsupported selector syntax.
- Conditional at-rules and styling contexts.
- Required media type extraction.
- Named and anonymous cascade layers.
- Nested rules and inherited declaration groups.
- Declaration ordering.
- Parser and normalization failure handling.
- Public adapter behavior.

Tests exercise real parser output, with controlled failure
simulation for defensive error-handling paths.

Regression tests also document limitations of the currently
selected parser version.

Cross-package integration tests verify class discovery through
the CSS adapter, HTML adapter, and core class index.

Additional integration tests verify implicit nesting through
the CSS, HTML, React, Vue, Angular and Svelte adapters.

These tests cover supported stylesheet acquisition paths,
original source locations, specificity, declaration ordering,
contextual styling scopes, component ownership and class
relationships.

Additional integration tests verify custom property dependency
tracing through the CSS adapter and core custom property index.

Style conflict integration tests verify that normalized CSS results
can be analyzed through the public core conflict detection API.

## Current limitations

The adapter does not currently perform:

- Selector matching or nesting expansion.
- Complete selector or declaration value grammar validation.
- Class reference discovery within markup documents.
- Cross-document relationship resolution.
- Custom property dependency graph analysis or computed-value resolution.
- Custom property registration analysis through `@property`.
- Style conflict detection across normalized rules.
- Complete conditional expression evaluation.
- Cascade layer ordering and identity resolution.
- Complete CSS cascade resolution.
- Import resolution.
- CSS preprocessing or framework-specific transformations.
- Runtime style inspection.

Non-selector constructs, including keyframes and font-face rules,
are not currently normalized into style rules.

Specificity analysis, selector subject extraction, and class
definition discovery depend on selector syntax that can be
interpreted reliably.

Custom property discovery depends on the availability of normalized
declarations and their source locations.

The nesting grammar extension does not provide complete CSS
grammar validation or preprocessor nesting semantics.

Specificity calculation remains dependent on supported structured
selector representations. Authored source content is not rewritten
to compensate for unsupported syntax.

Recovery from malformed CSS depends on the parser. Certain syntax
errors may prevent otherwise valid neighboring rules from being
recovered.

Analysis completeness refers to supported adapter capabilities,
rather than complete CSS interpretation.

## Related analysis architecture

- [Static cascade analysis](./cascade-analysis.md)
- [Stylesheet resolution](./stylesheet-resolution.md)
