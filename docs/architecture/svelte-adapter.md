# Svelte adapter

## Overview

The Svelte adapter provides styling-related analysis of authored
Svelte components through the shared framework adapter contracts.

The adapter uses the public parser from `svelte/compiler` with
the modern abstract syntax tree representation.

Analysis operates on authored source without compiling components,
executing scripts or rendering applications.

## Public API

The `@deansu/adapter-svelte` package exposes:

| Export                          | Purpose                                           |
| ------------------------------- | ------------------------------------------------- |
| `svelteAdapter`                 | Default Svelte analysis adapter.                  |
| `createSvelteAdapter`           | Create a Svelte analysis adapter.                 |
| `analyzeSvelteStyleBoundaries`  | Interpret Svelte-specific styling boundaries.     |
| `svelteSelectorArgumentPseudos` | Supported Svelte selector argument configuration. |

The framework adapter supports documents with the `svelte`
language identifier.

## Template analysis

Template analysis discovers authored elements and preserves their
source locations, attributes, children and component ownership.

Supported template structures include:

- Native elements and component tags.
- Conditional blocks.
- Each blocks and fallback branches.
- Await blocks.
- Key blocks.
- Snippet bodies.
- Supported Svelte special elements.

Elements discovered within control flow retain their authored
template structure. Analysis does not select runtime branches
or expand repeated elements.

Static attributes preserve decoded values and original source
locations.

Supported expression attributes, shorthand attributes and spread
attributes are represented as dynamic attributes. Interpolated
attribute values retain their authored expression text.

## Component declarations and references

Each successfully parsed Svelte document contributes an authored
component declaration.

Component tags and supported identifier-based dynamic component
references contribute potential component references.

Component references preserve their authored names, source
locations and declaring component ownership.

These findings describe authored references rather than resolved
component targets or runtime component instances.

## Class references

Class discovery supports:

- Static class attributes.
- Class directives.
- String literals and template literals with supported substitutions.
- String concatenation with statically recognizable string operands.
- Supported array and object expressions.
- Conditional and logical expressions.
- Supported TypeScript expression wrappers.
- Statically discoverable class properties in attribute spreads.

String composition preserves independently identifiable class tokens
within partially unresolved expressions. Unknown fragments do not
establish class token boundaries.

Composed tokens retain original authored source ranges, including
intervening expression syntax where necessary.

Class composition helper calls remain unresolved.

See [Class discovery](./class-discovery.md#dynamic-class-expressions)
for shared composition semantics and framework support.

Class findings use the shared static, possible and unresolved
reference representations.

For example:

```svelte
<div class="card" class:active={enabled}>
  <span class={ready ? 'ready' : 'pending'}>Status</span>
  <span class={additionalClasses}>Details</span>
</div>
```

The `card` class is static. The `active`, `ready` and `pending`
classes are possible references. The `additionalClasses`
expression remains unresolved.

Class directives with statically false values do not contribute
class references.

Supported object and attribute spread expressions account for
known replacement behavior. Uncertain replacements preserve
appropriate class reference uncertainty.

## Expression parsing and source mapping

Class expressions are analyzed using the expression nodes
provided by the Svelte parser.

The adapter reuses shared HTML attribute and JavaScript string
mapping utilities to associate decoded class names with their
original authored source ranges.

Unsupported expressions remain unresolved when their authored
source ranges are available.

Recursive expression analysis is bounded. Expressions exceeding
the supported analysis depth remain unresolved.

## Embedded stylesheets

Embedded stylesheets preserve:

- Original stylesheet content locations.
- Authored styling language identifiers.
- Declaring component ownership.
- Component styling scopes.

Stylesheet content locations exclude the enclosing style tags.

Stylesheet analysis is delegated to the appropriate styling
language adapter through shared project orchestration.

The Svelte parser also parses embedded CSS. Stylesheets using
unsupported syntax can therefore prevent ordinary component
parsing.

When ordinary parsing fails, the adapter can retry parsing with
a candidate stylesheet's content replaced by whitespace.

Recovery preserves source offsets and line endings. A recovered
stylesheet is accepted only when the parsed stylesheet boundaries
match the original candidate boundaries.

The original stylesheet content remains available for independent
styling analysis.

If recovery cannot establish a matching stylesheet, the original
parser diagnostic is preserved.

## External stylesheet references

The adapter discovers static stylesheet module imports in both module
and instance scripts using the shared adapter utilities.

References preserve authored order, repeated occurrences, decoded
specifiers and original source locations.

Ordinary stylesheet imports retain global scope metadata. CSS Modules
imports retain unknown scope without resolving imported class bindings.

References declare module resolution semantics and are resolved through
shared project analysis.

Declaration-level type-only imports are excluded. Stylesheet links in
Svelte markup and runtime stylesheet insertion are not established by
this discovery capability.

Authored import order does not establish runtime stylesheet insertion
order or contextual cascade priority.

## Styling scopes

Embedded Svelte stylesheets carry component scope metadata
associated with the declaring component.

This metadata describes the enclosing authored styling context.
It does not establish that every selector is restricted to that
component.

Global selector syntax is interpreted separately through styling
boundary findings.

Generated component scope identifiers are not inferred from
authored source.

## Selector syntax

The Svelte adapter exposes `svelteSelectorArgumentPseudos`
for configuring styling adapters to discover selector arguments
within supported functional global syntax.

For example:

```typescript
import { createCssAdapter } from '@deansu/adapter-css'
import { svelteSelectorArgumentPseudos } from '@deansu/adapter-svelte'

const svelteCssAdapter = createCssAdapter({
  selectorArgumentPseudos: svelteSelectorArgumentPseudos,
})
```

This configuration preserves discoverable selector arguments and
class definitions without rewriting authored selector text.

Selector specificity may remain unavailable for framework-specific
selector syntax. Styling diagnostics preserve this uncertainty.

## Styling boundaries

The `analyzeSvelteStyleBoundaries` function interprets normalized
style rules within a component styling context.

Supported functional global syntax includes:

```css
:global(.surface) {
  background: white;
}

.card :global(.label) {
  color: rebeccapurple;
}
```

Boundary findings preserve the declaring component, complete
selector location, boundary syntax location and affected selector
argument location.

Standalone global block markers can also contribute boundary
findings. Explicitly and implicitly nested descendant selectors
contribute additional findings through the shared CSS adapter.

Inherited selector records do not produce duplicate boundary
findings.

Global boundary findings represent inferred source-level styling
relationships rather than confirmed selector applicability.

## Potential cross-component relationships

Svelte boundary findings can be combined with the shared class
index and potential boundary relationship analysis.

Class definitions within affected selector ranges can contribute
potential relationships with class references authored in other
components.

These relationships retain original source locations and inferred
evidence. They do not establish runtime component hierarchy or
confirmed selector matches.

## Source locations

Source locations use the shared Deansu source location contracts.

The adapter preserves original document URIs and UTF-16 offsets,
including source containing byte order marks, Unicode characters
and different line endings.

Embedded stylesheet findings are projected into their original
component documents through shared source location projection.

Imported stylesheet findings retain their original stylesheet
locations while preserving contextual component styling scopes.

## Diagnostics

Malformed component source produces parser diagnostics when
recovery is unavailable.

Unexpected parser and analysis failures are represented through
the shared analysis result contracts.

Class source mapping inconsistencies produce diagnostics rather
than fabricated source locations.

Unsupported embedded stylesheet languages and styling parser
diagnostics are reported through shared project analysis.

## Core integration

The Svelte adapter participates in shared adapter registration,
document analysis and project orchestration.

Consumers can select a Svelte-aware CSS adapter for embedded
stylesheets and their contextual stylesheet imports.

Shared project analysis handles:

- Embedded stylesheet analysis and source location projection.
- Supported local stylesheet imports.
- Contextual styling scope projection.
- Class and custom property findings.
- Authored component declarations and references.

Framework-specific boundary interpretation remains in the Svelte
adapter.

The adapter exposes its boundary analysis helper through the
optional `analyzeStyleBoundaries` framework adapter capability.

The shared project analyzer collects contextual boundary
interpretations from supported component-associated styling results.

Component class relationship queries can use corresponding global
boundary evidence when evaluating styling scope compatibility.

These relationships preserve contextual styling information and
inferred evidence without establishing runtime selector matches.

See [shared analysis findings](./analysis-findings.md) for component
relationship semantics and scope compatibility.

See [Project analysis](project-analysis.md) for shared project
orchestration and resource resolution.

## Validation

Package tests cover parsing, stylesheet recovery, template
normalization, class discovery, component references, source
mapping, styling boundaries and diagnostic handling.

Representative project fixtures exercise embedded stylesheet
analysis, transitive stylesheet imports, contextual styling scopes
and potential cross-component styling relationships.

Integration tests also verify unsupported stylesheet languages
and implicit nested selector discovery within global blocks.

Component relationship integration tests exercise project-level
global boundary collection and potential cross-component class
relationships with inferred evidence.

## Current limitations

Class expressions requiring variable resolution or advanced
expression analysis remain unresolved.

Inline style property findings and component target resolution
are not currently supported.

Preprocessor semantics require appropriate styling language
adapters.

Functional global selectors and implicitly nested selectors
within global blocks are supported through the shared CSS adapter.

Boundary discovery depends on the availability of normalized
selector structures. Unsupported or malformed selector syntax
may prevent individual boundary findings from being discovered.

The original stylesheet is preserved and styling diagnostics
remain available in these cases.

See [CSS adapter](css-adapter.md) for shared CSS parsing
limitations.

## Potential script dependencies

Module and instance scripts preserve compilation-dependent
stylesheet references containing only inline type specifiers.

Supported literal dynamic imports preserve potential stylesheet
and local module dependencies. Computed dynamic requests preserve
their original expression and argument locations without
establishing a target.

This evidence does not establish compiler retention, runtime
evaluation or stylesheet insertion order.
