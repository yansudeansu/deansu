# Static cascade analysis

## Overview

The `@deansu/core` package provides framework-independent
operations for investigating declaration priority against
elements represented in source documents.

Static cascade analysis builds upon the unified style model
defined in `@deansu/contracts`.

The analysis does not require a browser, rendered DOM,
or framework-specific runtime.

## Responsibilities

The analysis is divided into separate responsibilities:

- Selector pattern extraction.
- Selector matching.
- Declaration priority ranking.
- Color inheritance analysis.
- Stylesheet order resolution.

Parser-specific knowledge remains within the styling adapter.

Framework-independent analysis belongs to the core package.

Consuming applications are responsible for presenting findings
and communicating their limitations.

## Contextual analysis

Contextual cascade analysis evaluates declarations against an
individual markup target within a project analysis result.

The analysis connects authored markup, component ownership,
stylesheet occurrences, selector applicability and declaration
priority through shared Core operations.

### Markup contexts

`collectMarkupContexts` identifies markup contexts from effective
documents and contextual external templates.

`collectMarkupTargets` exposes elements within each context.
Context and target identities distinguish occurrences that share
an authored source location.

An authored component reference alone does not establish a rendered
parent relationship.

### Stylesheet associations

`collectContextualStylesheets` associates relevant stylesheet
occurrences with each markup context.

Associations preserve embedded, external and imported stylesheet
evidence. Repeated occurrences retain their individual identities.

Module relationships can provide additional stylesheet associations
when analysis spans multiple source documents.

An application identity limits analysis to the potentially reachable
documents of the selected authored application.

Shared project analysis preserves distinct standalone entries,
individual bootstrap operations, and HTML-hosted applications
with their original source evidence in immutable snapshots.

Consumers select a discovered application through
`ContextualStylesheetOptions.applicationContextId`. Unknown
identities do not establish contextual associations. The
`applicationEntryUri` option remains available for explicit
document-root selection.

Standalone HTML entry discovery requires an authored document element.
Contextually interpreted component templates do not independently
establish application entries. Module graph roots alone do not
establish authored application entry evidence.

The playground automatically establishes a discovered application
only when the available application identity is unambiguous and
no explicit selection prevents automatic selection.

Deliberate source inspection can select a discovered application
independently of editor tab navigation. When a file corresponds
to multiple applications, the selected source range must identify
exactly one application through its authored evidence.

An authored HTML script reference can disambiguate a hosted
application through its original attribute value location and
relationship-specific bootstrap provenance. Repeated references
can identify the same application. A reference supporting multiple
applications remains ambiguous.

Programmatic source selection and document updates do not explicitly
select a different application identity.

Pending deliberate selections are associated with the current
workspace snapshot and editor revision. Only current analysis
results can reconcile these intentions against authored entry
evidence. Superseded analysis cannot consume a newer selection.

The playground distinguishes discovered selections from explicitly
configured entries. Discovered selections are revalidated against
current application identities and their authored evidence.
Source coordinates alone are insufficient to preserve an identity
when the authored source excerpt changes. Unchanged evidence at
unchanged coordinates preserves selection continuity.

Document and folder renames can preserve a selected identity
through established URI mappings. The remapped identity must
still correspond to a currently discovered application.

Switching application identities reuses unchanged document
analyses while updating contextual associations independently.

An obsolete discovered selection is
excluded from the effective analysis context and cleared through
the immutable workspace update lifecycle. Explicitly configured
entries are not invalidated solely by missing discovery evidence.

When an obsolete selection is released, normal entry discovery
rules apply. Any associated stylesheet profile is cleared rather
than transferred to another application entry.

The `retained-static-imports` profile permits supported static imports
to participate according to independently supplied programmatic
analysis assumptions.

The profile is optional. Without an explicit assumption, contextual
analysis preserves uncertainty about module stylesheet inclusion
and ordering.

Application discovery, potential reachability, stylesheet inclusion
and stylesheet ordering are separate determinations. Entry discovery
does not imply this profile or establish runtime stylesheet insertion
order.

Core evaluates whether the available authored relationships support
the assumption. Established inclusion alone does not establish a
complete stylesheet order. Unsupported or incomplete relationships
retain their analysis limitations.

Consumers must distinguish assumed static import order from
runtime-confirmed cascade behavior.

HTML-hosted application discovery does not establish a module
stylesheet ordering profile. Styles authored in the selected HTML
host can contribute uncertain associations to reachable framework
markup without proving that the markup is rendered in that host.

Application discovery, potential reachability, stylesheet
association, inclusion, and insertion order remain separate
conclusions.

A stylesheet may participate even when its position relative to
another stylesheet remains uncertain.

### Contextual declaration priority

`rankContextualPropertyDeclarations` evaluates property-specific
stylesheet and inline declaration candidates.

The ranking preserves leading, lower-priority, conditional,
uncertain, unsupported and excluded candidates where applicable.

Supported comparisons consider importance, inline precedence,
selector specificity and established source order.

An individual comparison can establish that a declaration loses
priority even when the final ranking remains unresolved.

A comparison for one longhand does not establish that an entire
shorthand declaration is ineffective. For example, a later
`margin-left` declaration can replace the left contribution of
`margin` while its other three contributions remain effective.

### Contextual inheritance and values

`traceContextualColorInheritance` investigates supported color
inheritance through available authored ancestor relationships.

Custom property analysis can trace definitions, inspect authored
registrations and evaluate supported variable substitutions.

`substituteContextualPropertyValue` preserves the authored declaration
and provides separate substitution evidence when resolution succeeds.

Unsupported values, incomplete ancestry and unresolved registration
semantics can limit substitution independently of declaration priority.

### Structured explanations

Core exposes structured priority and inheritance explanations with
supporting evidence and educational concepts.

Consumers can use `formatContextualExplanationEnglish` for English
descriptions or interpret supported explanation families directly.

Presentation components remain responsible for selecting relevant
details and providing navigation to original source locations.

## Selector patterns

The CSS adapter extracts structured selector patterns from
supported CSS selectors.

These patterns complement existing selector information,
including source locations, specificity and selector subjects.

Selector patterns provide a parser-independent representation
that can be evaluated against normalized markup elements.

Unsupported selector syntax must not be interpreted as a
confirmed match.

## Selector matching

Selector matching is implemented in:

`packages/core/src/selector-match.ts`

The matching operation evaluates supported selector patterns
against source elements and their structural relationships.

Matching operates on normalized markup rather than a live DOM.

Interactive states and unsupported selector constructs limit
the conclusions that static matching can establish.

## Declaration priority

Declaration ranking is implemented in:

`packages/core/src/declaration-priority.ts`

The `rankPropertyDeclarations` operation evaluates declarations
that may affect a requested property on a source element.

Supported candidates are ranked according to:

1. Declaration importance.
2. Selector specificity.
3. Resolved source order.

When multiple selectors from the same selector list match an
element, the highest matching specificity is considered.

Ranking distinguishes between:

- The leading declaration.
- Lower-priority declarations and their comparison reasons.
- Conditional candidates.
- Unsupported candidates.

The leading declaration represents an inferred priority within
the supported analysis model.

It does not represent a confirmed browser-computed value.

## Property overlap

Declaration ranking considers relationships between CSS
properties, including supported shorthand and longhand
relationships.

Property overlap alone does not establish that a declaration
can be fully evaluated.

Unsupported shorthand effects remain explicit limitations
rather than being silently interpreted as resolved values.

## Color inheritance

Color inheritance analysis is implemented in:

`packages/core/src/color-inheritance.ts`

The analysis investigates supported color declarations along
the ancestor hierarchy of a source element.

Declarations associated with ancestors remain distinguishable
from declarations that directly affect the selected element.

An ancestor declaration does not compete directly with a
declaration applied to the selected element.

Inheritance analysis is currently limited to supported color
scenarios.

It is not a general-purpose CSS computed-value engine.

## Stylesheet order

Declaration ranking depends on the order of the supplied
style rules.

Consumers that analyze multiple stylesheets must establish
their applicable stylesheet sequence before ranking
declarations.

The core stylesheet resolution operation provides a shared
foundation for resolving supported local imports.

Document discovery order must not be confused with cascade
source order.

## Relationship to conflict detection

Potential style conflict detection identifies declarations
that could compete with one another.

Static declaration ranking investigates priority for a
specific source element and property.

These operations serve different purposes.

A potential conflict does not establish an actual override,
and a lower-priority declaration is not necessarily a problem.

## Analysis evidence

Static cascade analysis must preserve the distinction between:

- Information directly observed in source documents.
- Relationships and priorities inferred from source information.
- Behavior confirmed through runtime observation.

Source locations allow consuming applications to connect
analysis findings to their original declarations.

## Current limitations

Static cascade analysis does not implement the complete
browser cascade or computed-value model.

Current limitations include:

- Unsupported selector patterns.
- Runtime-dependent selector states.
- Conditional rule evaluation.
- Cascade layer ordering.
- Nested and scoped rule contexts.
- Unsupported shorthand evaluation.
- General property inheritance.
- Runtime-generated styles and markup.

These limitations must remain visible to consuming applications.

Unsupported or conditional candidates must not be presented
as confirmed lower-priority declarations.

## Design principles

- Keep analysis independent of browser APIs.
- Keep parser-specific structures outside the core.
- Preserve source locations.
- Separate matching from declaration ranking.
- Distinguish source order from document discovery order.
- Represent uncertainty explicitly.
- Avoid claiming runtime behavior from static evidence.

## Compilation-dependent and dynamic stylesheet dependencies

The retained static import profile does not establish retention of
imports containing only inline type specifiers. Their authored
stylesheet references remain available, but their inclusion and
ordering depend on compilation behavior. Declaration-level type-only
imports remain excluded.

Literal dynamic stylesheet and local module imports describe
potential dependencies rather than retained static requests.
Dynamic-only stylesheet occurrences do not participate in the
established static module sequence.

Dynamic dependency inspection follows available authored module
relationships. A resolved stylesheet-free dependency does not
invalidate static ordering. An independently retained static path
can also make a dynamic module request redundant. Merely visiting
a module through a compilation-dependent path is insufficient.

Computed dynamic requests and incomplete dynamic dependency
closures preserve uncertainty. Unknown targets must not be treated
as evidence that no additional declarations can participate.

Independently supported static stylesheet inclusion can remain
established when dependency uncertainty prevents complete ordering.
Independent priority comparisons can establish a winner among known
declarations when the relevant dependency evidence is sufficiently
complete. Incomplete dynamic dependency evidence prevents that
conclusion from being promoted to an established overall winner.

These limitations are evaluated within the selected application
context. They do not establish runtime execution or stylesheet
insertion order.
