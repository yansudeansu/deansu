# Vue adapter

## Overview

The `@deansu/adapter-vue` package provides static analysis of Vue
single-file components through the shared framework adapter contracts.

The adapter uses the Vue compiler packages to parse authored source
without executing component scripts, rendering components, or compiling
stylesheets.

The Vue compiler packages provide single-file component and template
parsing. Babel provides JavaScript and TypeScript expression parsing
for supported template bindings.

Expression analysis uses the authored attribute content rather than
depending on compiler-transformed template expressions.

See the [adapter architecture](./adapters.md) for shared contracts
and analysis responsibilities.

## Public API

The package exports:

- `createVueAdapter`: creates a Vue framework adapter.
- `vueAdapter`: provides a reusable Vue framework adapter instance.
- `analyzeVueStyleBoundaries`: interprets Vue-specific selector syntax
  within normalized styling information.
- `vueSelectorArgumentPseudos`: provides additional pseudo-selector names
  whose arguments can be parsed as selector lists.

The adapter identifier is `vue`, and its supported language identifier
is `vue`.

The adapter can be supplied explicitly to the core document analysis
index or invoked directly through its `analyze` method.

## Template analysis

The adapter discovers authored elements, static attributes and
supported dynamic attribute bindings within Vue templates.

Normalized markup preserves:

- Authored tag names.
- Static attribute names and normalized values.
- Dynamic attribute names and authored expressions.
- Object-wide attribute binding expressions.
- Authored component ownership.
- Available element namespaces.
- Parent and child element relationships.
- Original source locations.

Component tags participate in the authored markup structure without
requiring component imports to be resolved.

Vue directives are not represented as ordinary static attributes.

Supported named `v-bind` directives produce expression attributes.
Object-wide `v-bind` directives produce spread attributes.

Dynamic attributes retain the complete directive location, expression
location and, for named bindings, the authored attribute name location.

Supported shorthand bindings retain the authored name as their
expression. Dynamically named arguments and unsupported name
transformations are not normalized.

Other directives are not interpreted as attribute bindings.

Unsupported template languages are reported as analysis limitations.

External templates are discovered as authored resource references.
The adapter provides contextual analysis of external HTML templates
through its external template capability.

External template analysis uses the same markup normalization and
class extraction pipeline as embedded templates.

## Component declarations and references

Each successfully analyzed single-file component exposes an authored
component declaration identifying the complete source document.

The adapter does not manufacture component names from filenames
or infer declaration names from component imports.

Potential component references are discovered using Vue compiler
element classification. Native elements, Vue built-in components
and dynamic component placeholders are excluded.

Reference findings preserve the authored tag name, element location,
name location, owning component and source evidence.

Component references do not establish resolved component targets.

External template analysis retains component ownership on its
markup and class findings. Its shared result contract does not
currently expose component reference findings.

## Class references

Static class attributes produce normalized static class references.

Supported class bindings produce static, possible and unresolved
class references.

The extraction pipeline recognizes:

- String literals and template literals with supported substitutions.
- String concatenation with statically recognizable string operands.
- Arrays containing supported class expressions.
- Object properties with recognizable class names.
- Conditional and basic logical expressions.
- Supported parenthesized and TypeScript expression wrappers.
- Explicit class properties in supported object-wide attribute bindings.

String composition preserves independently identifiable class tokens
within partially unresolved expressions. Unknown fragments do not
establish class token boundaries.

Composed tokens retain original authored source ranges, including
intervening expression syntax where necessary.

Class composition helper calls remain unresolved.

See [Class discovery](./class-discovery.md#dynamic-class-expressions)
for shared composition semantics and framework support.

Object properties with literal false or null values do not produce
class references. Recognizable conditional class names retain possible
certainty.

Duplicate known object properties follow last-property precedence.
Unknown spreads, computed properties and unsupported object keys
are handled conservatively.

For supported object-wide attribute bindings, a later unknown
property can reduce the certainty of an earlier class property.

Unsupported class expressions retain unresolved findings where
authored source locations can be established. Expression traversal
is bounded to limit recursive analysis.

Class references preserve their decoded class names and original
source locations, including references containing HTML character
references.

Repeated class occurrences retain their individual source locations.

Each discovered class reference retains its authored component owner.
The owner identifies the complete original single-file component.

Component ownership identifies where a class reference was authored.
It does not establish runtime element ownership, component hierarchy,
or class forwarding behavior.

## Expression parsing and source mapping

Attribute value source mapping is shared with the HTML adapter
through the `@deansu/adapter-utils` package.

Class binding analysis composes the following source mappings:

1. Decode the authored attribute expression with `mapAttributeValue`,
   preserving the original attribute source ranges.
2. Parse the decoded expression with Babel using JavaScript and
   TypeScript expression syntax.
3. Map supported class literals through `mapJavaScriptString`,
   preserving JavaScript string escapes.
4. Translate class token ranges through both mappings to the
   original Vue source document.

Class names are separated using HTML ASCII whitespace.

Unresolved findings retain the authored expression rather than a
reconstructed or decoded representation.

Malformed class bindings can produce diagnostics and unresolved
findings. Unsupported object-wide binding expressions remain
available as normalized dynamic attributes.

Source mapping guards prevent findings from claiming locations
that cannot be established reliably.

Expression analysis does not resolve variables or execute
application expressions.

## Embedded stylesheets

Embedded style blocks are represented through `EmbeddedStyleBlock`.

Each block preserves:

- Its styling language identifier.
- Its original content location, excluding surrounding style tags.
- Its authored component owner.
- Its additional styling scopes.

A style block without an explicit language defaults to CSS.

Explicit language identifiers are normalized without restricting
them to a predefined set of styling languages.

For example, an embedded SCSS block retains the `scss` language
identifier rather than being interpreted as CSS.

The framework adapter discovers stylesheet content but does not
invoke styling adapters or compile preprocessors.

## External stylesheet references

Style blocks with a `src` attribute are represented through
`ExternalStyleReference`.

Each reference preserves:

- The authored resource specifier.
- The explicit styling language identifier, when available.
- The complete reference location.
- The specifier location, excluding surrounding quotation marks.
- The authored component owner.
- Additional styling scopes.

External references remain unresolved.

The adapter does not read referenced files, access network resources,
or infer a styling language from the resource extension.

## Styling scopes

Ordinary style blocks are represented as global styles.

Embedded and external stylesheets retain explicit component
ownership independently of their styling scopes. A global
stylesheet can therefore have an authored component owner
without acquiring component scope.

Scoped style blocks retain component scope metadata associated
with the original component document.

Style modules are represented with an unknown scope until their
styling semantics can be analyzed reliably.

A component scope describes the surrounding styling context.
It does not establish that every selector is restricted to elements
authored by that component.

Vue-specific selector syntax can extend or modify the surrounding
styling boundary.

## Selector syntax

Styling adapters can preserve pseudo-selector and attribute selector
occurrences through the shared selector contracts.

The Vue adapter interprets this normalized syntax independently
of the styling parser.

The CSS adapter supports additional selector argument grammar through
its `selectorArgumentPseudos` option:

```typescript
import { createCssAdapter } from '@deansu/adapter-css'
import { vueSelectorArgumentPseudos } from '@deansu/adapter-vue'

const stylingAdapter = createCssAdapter({
  selectorArgumentPseudos: vueSelectorArgumentPseudos,
})
```

This configuration allows supported Vue-specific functional
pseudo-selectors to expose class definitions and other selector
syntax within their arguments.

Existing CSS grammar handlers are preserved. The configuration
is isolated to the created styling adapter instance.

Extending the parser grammar does not establish selector matching
semantics or effective specificity after Vue scoped selector rewriting.

## Styling boundaries

The `analyzeVueStyleBoundaries` function interprets normalized
style rules together with their surrounding styling scopes.

Supported boundary kinds include:

| Kind      | Syntax       | Intended Vue behavior                                      |
| --------- | ------------ | ---------------------------------------------------------- |
| `deep`    | `:deep()`    | Extend styling beyond the enclosing scoped boundary.       |
| `global`  | `:global()`  | Apply a selector without the enclosing scoped restriction. |
| `slotted` | `:slotted()` | Target content supplied through component slots.           |

Supported functional legacy aliases include `:v-deep()`,
`:v-global()`, `:v-slotted()`, and their double-colon forms.

For example:

```vue
<style scoped>
.card :deep(.label) {
  color: red;
}

:global(.surface) {
  box-sizing: border-box;
}

:slotted(.item) {
  margin-inline-start: 1rem;
}
</style>
```

Each discovered boundary is represented through `SelectorBoundary`
and preserves:

- The boundary kind and framework identifier.
- The original selector and pseudo-selector locations.
- The original argument location, when available.
- The enclosing component owner.
- Inferred analysis evidence.

Boundary findings require an enclosing component scope and a
non-empty functional argument.

Nested pseudo-selector occurrences are not independently interpreted
as styling boundaries. Inherited selector occurrences are skipped
to avoid duplicate findings.

The normalized syntax metadata is not a complete selector syntax tree.
Unsupported, escaped, or legacy non-functional syntax may not expose
all class definitions within selector arguments.

Boundary findings do not modify the original normalized style rules.

## Scope attribute candidates

Vue scoped styling commonly uses generated attributes resembling
`data-v-example` and `data-v-example-s`.

When corresponding attribute selector metadata is available,
the boundary analyzer can report `ScopeAttributeCandidate` findings.

Component and slot scope attribute candidates preserve their
attribute names, original source locations, selector locations,
framework identifiers, and inferred evidence.

Candidate detection is based on attribute naming conventions.

It does not generate scope identifiers, verify compiler-generated
attributes, or associate a candidate with a specific component.

Authored attributes with similar names may also produce candidates.

## Potential cross-component relationships

The core engine exposes `findPotentialBoundaryRelationships`
for connecting interpreted styling boundaries with indexed class
definitions and references.

A potential relationship requires:

- A class definition located within the boundary argument.
- A named class reference with the same class name.
- A known reference owner distinct from the boundary owner.

Each `PotentialBoundaryRelationship` preserves the class definition,
class reference, interpreted boundary, and inferred evidence.

These relationships complement ordinary class-name relationships
without replacing them.

A relationship does not establish that the referenced component is
a descendant, a slot consumer, or a runtime selector match.

Cross-component styling is not inherently a conflict or an error.

## Source locations

Inline framework findings refer to the original Vue single-file component.

External template findings retain locations in the original template
document and component ownership in the referencing Vue component.

Offsets follow the shared UTF-16 source location conventions.

Embedded stylesheet content and attribute values can be extracted
from their original source ranges without reconstructing the
component source.

The core engine exposes `createEmbeddedSourceLocationMapper`
for translating locations from unchanged, contiguous source fragments
back to their original documents.

The mapper validates fragment content, document identity, and
source ranges.

It does not support transformed source or compiler-generated source maps.

The shared project analyzer translates embedded styling findings to
their original source locations and propagates component scopes.

Consumers invoking styling adapters independently remain responsible
for this translation.

## Diagnostics

The adapter reports parser errors and unsupported analysis
conditions through shared analysis diagnostics.

Analysis results distinguish complete, partial, and failed analysis.

A complete result indicates that analysis completed within the
adapter's supported capabilities. It does not imply that dynamic
expressions or runtime styling behavior have been resolved.

## Core integration

The Vue adapter implements the shared framework adapter contract
without introducing Vue parser dependencies into the core engine.

Consumers can explicitly register analyzed Vue documents in the
core document analysis index.

External stylesheet references are retained in immutable analysis
snapshots alongside other framework findings.

Selector syntax metadata is retained in immutable styling snapshots.

Framework discovery, styling language analysis, boundary interpretation,
and cross-document relationship analysis remain separate responsibilities.

The [project analyzer](./project-analysis.md) coordinates embedded
stylesheet analysis, external template interpretation, external
stylesheet analysis, and contextual stylesheet import traversal.

The Vue adapter exposes its boundary analysis helper through
the optional `analyzeStyleBoundaries` framework adapter capability.

The project analyzer collects contextual boundary interpretations
from supported component-associated styling results.

Component class relationship queries use corresponding boundary
evidence when evaluating styling scope compatibility.

Boundary evidence remains associated with its original component
and contextual styling interpretation. Potential relationships
do not establish runtime descendant or slot relationships.

See [shared analysis findings](./analysis-findings.md) for component
relationship semantics and scope compatibility.

Resource acquisition remains a consumer responsibility.

## Validation

Adapter tests cover supported source syntax, markup normalization,
dynamic attribute bindings, expression parsing, class reference
certainty, composed source mapping, component declarations and
references, component ownership, stylesheet metadata, boundary
interpretation, scope attribute candidates, diagnostics, and
failure handling.

Core tests cover embedded source location mapping, immutable selector
metadata, and potential cross-component styling relationships.

The [Vue project fixture](../../tests/fixtures/projects/vue/README.md)
provides cross-document integration coverage using nested components,
static classes, dynamic bindings, embedded CSS and SCSS, external
stylesheet references, and Vue-specific selector syntax.

Integration tests explicitly connect the framework adapter, configured
CSS adapter, source location mapper, boundary analyzer, and class index.

Boundary integration tests exercise explicit boundary analysis
and project-level collection of deep, global, and slotted findings.

Component relationship integration tests verify potential
cross-component class relationships with inferred boundary evidence,
as well as potential custom property dependencies and external
style overrides.

The [project orchestration fixture](../../tests/fixtures/projects/vue-project/README.md)
additionally verifies external templates, embedded and external
stylesheets, transitive imports, and contextual project findings
through the shared project analyzer.

Integration tests verify that possible class findings, dynamic
attributes and component ownership survive core indexing and
project aggregation while preserving original source locations.

The fixture is analyzed as source code and is not executed.

## Current limitations

The current adapter has the following analysis limitations:

- Class expressions requiring variable resolution or advanced
  expression analysis remain unresolved.
- Dynamically named attributes and unsupported binding forms
  are not normalized.
- Object-wide class extraction is limited to supported object
  literals rather than arbitrary attribute-producing expressions.
- Dynamic inline style expressions can limit the declaration
  evidence available for contextual analysis.
- Potential component references are not resolved to their
  target declarations.
- External template analysis does not expose component reference
  findings.
- Scope attribute candidates are not associated with verified
  component identities.
- Preprocessor and CSS Modules semantics are not interpreted.

Framework discovery, resource acquisition, styling language analysis
and relationship analysis remain separate architectural responsibilities.

The adapter analyzes authored source rather than compiling or
executing applications.

The adapter is available through the programmatic API and CLI
within the source workspace.

Vue project analysis is not yet integrated into the
interactive playground.
