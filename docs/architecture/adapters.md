# Adapter architecture

## Overview

Deansu uses adapters to separate framework-specific and
styling-specific knowledge from its core analysis engine.

Adapter contracts are defined in `@deansu/contracts` and build upon
the [unified style analysis model](./style-model.md).

## Design principles

- Framework independence.
- Extensible language identification.
- Consistent analysis results.
- Source location preservation.
- Explicit representation of analysis limitations.
- Support for synchronous and asynchronous implementations.
- No parser-specific structures in public contracts.

## Adapter metadata

Every adapter provides a stable identifier and a collection of
supported language identifiers.

Language identifiers are open-ended strings rather than a fixed union.

This allows additional adapters to support new languages without
modifying the shared contracts.

## Adapter categories

### Framework adapters

Framework adapters understand the structure of components and
markup documents.

Their responsibilities include:

- Discovering markup elements and attributes.
- Representing element relationships.
- Discovering class references.
- Discovering component declarations and references.
- Discovering authored inline styles.
- Preserving authored component ownership where available.
- Interpreting framework-specific styling boundaries.
- Discovering embedded stylesheets.
- Discovering external template references.
- Analyzing external templates in their component context.
- Discovering external stylesheet references.
- Preserving original source locations.
- Representing component-related styling scopes.
- Reporting analysis diagnostics.

The [HTML adapter](./html-adapter.md) provides the initial
framework adapter implementation.

The [Vue adapter](./vue-adapter.md) extends framework analysis to
Vue single-file components.

The [React adapter](./react-adapter.md) extends framework analysis to
JavaScript and TypeScript documents containing JSX.

The [Angular adapter](./angular-adapter.md) extends framework analysis
to TypeScript component declarations and their inline and external
templates.

The [Svelte adapter](./svelte-adapter.md) extends framework analysis
to Svelte components and their authored styling contexts.

### Styling adapters

Styling adapters understand styling languages and systems.

Their responsibilities include:

- Discovering style rules.
- Discovering selectors and declarations.
- Preserving normalized pseudo-selector and attribute selector syntax.
- Discovering class definitions.
- Discovering custom property occurrences where supported.
- Providing normalized comparison information where supported.
- Preserving styling conditions, scopes, and provenance.
- Reporting analysis diagnostics.

The [CSS adapter](./css-adapter.md) provides the initial
styling adapter implementation.

Future implementations may include SCSS, Sass, CSS Modules,
Tailwind CSS, and Less adapters.

More advanced styling systems may require additional project context
or configuration in future versions.

## Markup structure

Framework adapters can provide a normalized markup structure through
`FrameworkAnalysisResult.elements`.

The shared markup contracts include:

| Contract                 | Responsibility                                         |
| ------------------------ | ------------------------------------------------------ |
| `MarkupElement`          | Represents an element within a markup structure.       |
| `MarkupAttribute`        | Represents an attribute and its normalized value.      |
| `MarkupDynamicAttribute` | Represents an authored attribute expression or spread. |

Elements retain their tag names, attributes, available namespaces,
and child element relationships.

Elements distinguish between:

- Authored: directly represented in the original source markup.
- Implicit: introduced during parsing or tree construction.

Authored elements retain original source locations.

Implicit elements participate in the normalized structure without
fabricated source locations.

Opening and closing tag locations may be available independently.

Template content can be represented separately from ordinary element
children.

Attributes retain normalized values and available source locations
for the complete attribute, its name, and its value.

Attribute value locations exclude surrounding quotation marks.

Dynamic attributes preserve authored expressions and spreads
without establishing their runtime values.

Authored template relationships do not establish the structure
of a rendered document.

Markup structure is optional:

- Undefined: element structure is unavailable.
- Empty array: analysis discovered no elements.

Framework adapters are not required to provide a complete markup tree
when their supported analysis capabilities do not allow it.

## Embedded stylesheets

Framework adapters represent embedded stylesheet content through
`EmbeddedStyleBlock`.

An embedded stylesheet identifies:

- Its language.
- Its location within the original source document.
- Optional decoded content and corresponding source ranges.
- Optional authored component ownership.
- Additional scopes established by the surrounding component.

The source location identifies the stylesheet content without
including surrounding markup or delimiters.

Unchanged content can be extracted directly from the original
document without storing a duplicate copy.

When decoding changes the content, the block can provide
`MappedSourceContent` through its optional `mappedContent` property.

The core engine provides two source location mappers:

| Mapper                               | Responsibility                                     |
| ------------------------------------ | -------------------------------------------------- |
| `createEmbeddedSourceLocationMapper` | Maps unchanged, contiguous source fragments.       |
| `createMappedSourceLocationMapper`   | Maps decoded content using explicit source ranges. |

Both mappers translate fragment locations back to the original
source document and validate their mapping inputs.

Mapped content associates each decoded UTF-16 code unit with a
range relative to the original embedded content.

These mappers do not interpret arbitrary compiler-generated
source maps.

See [adapter utilities](./adapter-utils.md) for shared string
decoding and relative source mapping operations.

The [project analyzer](./project-analysis.md) coordinates complete
styling result translation and scope propagation.

## External template references

Framework adapters can discover authored external template references
through `FrameworkAnalysisResult.externalTemplateReferences`.

Each `ExternalTemplateReference` preserves the resource specifier,
available language information, original source locations, and
authored component ownership where provided.

Framework adapters can expose contextual template analysis through
their optional `externalTemplates` capability.

Contextual template analysis interprets an acquired template document
using the referencing component's context.

The same template document can be analyzed independently for multiple
component references.

Template findings retain locations in the template document while
component ownership identifies the referencing declaration.

The `ExternalTemplateAnalysisResult` contract supports optional
authored component references alongside class references and
normalized markup.

Available component references preserve their original template
locations, analysis evidence, and referencing component ownership.

Adapters are not required to provide component reference discovery
for contextual external templates.

Resource discovery and contextual template interpretation remain
separate from resource acquisition.

The shared project analyzer coordinates resource resolution,
contextual analysis, and effective project findings.

## External stylesheet references

Framework adapters can discover authored external stylesheet references
through `FrameworkAnalysisResult.externalStyleReferences`.

Each `ExternalStyleReference` preserves the resource specifier,
its optional language identifier, original source locations,
optional authored component ownership, and additional styling scopes.

External stylesheet discovery is optional:

- Undefined: discovery is unavailable.
- Empty array: no external stylesheet references were discovered.

References remain unresolved. Discovery does not imply filesystem
access, network requests, or stylesheet compilation.

Framework adapters preserve authored styling language identifiers
independently of available styling adapters.

## Selector syntax

Styling adapters can preserve additional selector syntax through
the shared `StyleSelector` contract.

| Contract             | Responsibility                                                   |
| -------------------- | ---------------------------------------------------------------- |
| `SelectorPseudo`     | Represents a pseudo-class or pseudo-element.                     |
| `SelectorArgument`   | Preserves authored argument text and location.                   |
| `SelectorAttribute`  | Represents attribute selector syntax and modifiers.              |
| `SelectorCombinator` | Represents discovered combinator syntax and its source location. |

Pseudo-selector, attribute and combinator metadata are independently optional:

- Undefined: syntax discovery is unavailable.
- Empty array: no corresponding occurrences were discovered.
- Populated array: corresponding syntax occurrences were discovered.

Syntax metadata preserves source-level information without requiring
a parser-specific syntax tree in the shared contracts.

The CSS adapter supports configurable selector argument grammar
while preserving existing CSS grammar handlers.

Discovering selector syntax does not establish selector matching,
effective specificity, or framework-specific styling semantics.

Selector syntax metadata is preserved in immutable analysis snapshots.

## Component ownership and styling boundaries

Framework adapters can discover component declarations and
authored component references.

A source document can contain multiple component implementations.

Markup elements, class references, component references,
inline style findings, embedded stylesheet blocks, and external
template and stylesheet references can retain their authored
component owners where supported.

Component ownership and styling scope are independent.
A stylesheet can retain its component owner even when its
effective styling scope is unknown.

Component ownership identifies an original source location rather
than a verified runtime component or element relationship.

Framework-specific boundary interpretation can produce findings
through the shared styling boundary contracts:

| Contract                  | Responsibility                                 |
| ------------------------- | ---------------------------------------------- |
| `SelectorBoundary`        | Represents an interpreted styling boundary.    |
| `ScopeAttributeCandidate` | Identifies a potential generated scope marker. |
| `StyleBoundaryFindings`   | Groups boundary and scope attribute findings.  |

Boundary interpretation operates on normalized styling information
and surrounding styling scopes.

Framework adapters can expose boundary interpretation through
the optional `FrameworkAdapter.analyzeStyleBoundaries` capability.

The capability receives normalized styling rules and their
surrounding styling scopes and returns `StyleBoundaryFindings`.

An unavailable capability is distinct from an available capability
that produces no boundary findings.

The shared project analyzer invokes this capability for supported
embedded, external, and imported stylesheet interpretations
associated with explicit component ownership information.

The originating framework adapter provides the framework-specific
interpretation after original source locations and contextual
styling scopes have been established.

Boundary interpretations retain their component identity and
contextual styling information in the project result.

The core coordinates interpretation without importing concrete
framework implementations.

Discovered combinator syntax is independent of supported selector
patterns. Combinators without available source locations are not
included in the syntax evidence collection.

Angular boundary interpretation uses pseudo-selector and combinator
evidence to identify host, host-context and legacy deep syntax
within supported encapsulation scopes.

The core engine provides `findPotentialBoundaryRelationships`
to connect interpreted boundaries with indexed class occurrences
across distinct known component owners.

These relationships use inferred evidence. They do not establish
runtime selector matches, component hierarchy, or styling conflicts.

The core also provides component-oriented relationship queries over
shared project analysis results.

These queries combine authored ownership, contextual styling
findings, normalized scope constraints, and available framework
boundary evidence.

Boundary evidence remains associated with its corresponding
contextual interpretation.

Unavailable boundary evidence does not establish unrestricted
styling applicability.

See [shared analysis findings](./analysis-findings.md) for
component relationship semantics and scope compatibility.

Framework discovery, styling language analysis, boundary
interpretation, and relationship analysis remain independent
responsibilities.

Framework-specific boundary interpretation is available through
the following adapters:

- [Vue adapter](./vue-adapter.md)
- [Svelte adapter](./svelte-adapter.md)
- [Angular adapter](./angular-adapter.md)

Each adapter documents its supported boundary syntax and
interpretation limitations.

See [project analysis](./project-analysis.md) for contextual
boundary collection and component resource associations.

## Inline style findings

Framework adapters can provide authored inline style findings
through `FrameworkAnalysisResult.inlineStyles`.

Entries distinguish supported literal property values, unresolved
property values, and unresolved expressions or members.

Inline style discovery does not establish generated CSS,
computed styles, or runtime declaration priority.

See the [unified style analysis model](./style-model.md) for
the shared component and inline style contracts.

## Custom property findings

Styling adapters may provide custom property analysis through
`StylingAnalysisResult.customProperties`.

Custom property findings contain definitions and references
discovered within normalized styling information.

Each occurrence retains its original source locations, consuming
or defining declaration, and surrounding styling context.

Custom property findings are optional:

- Undefined: custom property analysis is unavailable.
- Empty definition and reference arrays: no occurrences were discovered.
- Populated findings: custom property occurrences were discovered.

Adapters are responsible for discovering source-level occurrences,
not resolving dependencies across documents.

Indexing, potential dependency analysis and cycle detection are
responsibilities of the core analysis engine.

See [CSS custom property dependency tracing](./custom-property-dependencies.md)
for the current implementation.

## Style conflict analysis

Styling adapters may provide normalized information that supports
potential style conflict detection.

This information includes:

- Explicit selector subject constraints.
- Comparable property names.
- Selector specificity and declaration importance.
- Known conditional constraints.

Additional comparison information is optional and does not replace
authored source text or original source locations.

Adapters discover this information from supported source syntax.

The core analysis engine compares normalized rules and produces
potential conflict findings independently of concrete parsers.

Potential conflict findings use inferred evidence and do not establish
complete selector matches or cascade winners.

See [potential style conflict detection](./style-conflicts.md)
for supported comparisons and analysis limitations.

## Incremental document analysis

The core document analysis index coordinates adapter execution
and incremental analysis result updates.

Consumers explicitly supply an adapter when updating a document.

Unchanged documents retain their existing analysis snapshots.
Modified documents are reanalyzed and their indexed findings
are replaced.

The index supports synchronous and asynchronous adapters and
prevents outdated analysis results from replacing newer results.

The [project analyzer](./project-analysis.md) coordinates adapter
selection and project-wide analysis using explicitly registered
adapters.

See [incremental document indexing](./incremental-document-indexing.md)
for cache behavior, relationship index updates, and concurrency
handling.

## Analysis results

Every adapter returns a normalized analysis result containing:

- The analyzed document URI.
- An analysis status.
- Analysis diagnostics.
- Findings specific to the adapter category.

### Analysis status

| Status     | Meaning                                                         |
| ---------- | --------------------------------------------------------------- |
| `complete` | Analysis completed within the adapter's supported capabilities. |
| `partial`  | Reliable findings are available, but analysis was incomplete.   |
| `failed`   | Reliable findings could not be produced.                        |

A complete analysis does not guarantee that all dynamic expressions
were resolved or that runtime behavior has been verified.

Consumers must distinguish empty findings from failed or incomplete
analysis.

## Diagnostics

Adapters report problems using `AnalysisDiagnostic`.

Diagnostics contain a stable code, severity, human-readable message,
and reporting source.

They may also include primary and related source locations.

Diagnostic codes should remain stable within their reporting source
so consumers can identify and filter individual diagnostics.

## Extensibility

Adapters implement shared contracts without requiring the core
to import concrete framework or styling parser implementations.

For example, an external styling adapter can declare support for
a custom language:

```typescript
import type { SourceDocument, StylingAdapter, StylingAnalysisResult } from '@deansu/contracts'

const exampleAdapter = {
  id: 'example-styling',
  kind: 'styling',
  supportedLanguageIds: ['example-css'],

  analyze: (document: SourceDocument): StylingAnalysisResult => ({
    documentUri: document.uri,
    status: 'failed',
    rules: [],
    classDefinitions: [],
    diagnostics: [
      {
        code: 'not-implemented',
        severity: 'error',
        message: 'This example adapter has no parser implementation.',
        source: 'example-styling',
      },
    ],
  }),
} satisfies StylingAdapter
```

This example demonstrates contract compatibility only.
It does not implement a functional styling parser.

## Validation

Adapter contracts are validated through compile-time type assertions
under `packages/contracts/tests`.

Concrete adapter implementations include runtime tests covering
representative source documents, normalized findings, source locations,
malformed input, and failure handling.

## Current limitations

The CSS, HTML, React, Vue, Svelte, and Angular adapters provide
concrete implementations of the shared adapter contracts.

The following capabilities belong to subsequent implementation work:

- Additional framework and styling adapters.
- Project-specific configuration.
- Runtime inspection.

Implementation-specific capabilities and limitations are documented
in the individual adapter architecture documents.
