---
title: Core API reference
label: API reference
description: Public API reference for Deansu's framework-independent analysis engine, indexes, resource resolution and static styling intelligence.
keywords:
  - core
  - API reference
  - analysis engine
  - adapter registry
  - project analyzer
  - document index
  - selector matching
  - declaration priority
  - source mapping
  - resource resolution
  - component ownership
  - component relationships
  - styling scope compatibility
  - external style overrides
---

The `@deansu/core` package coordinates source documents,
analysis adapters, resource relationships and normalized
static analysis findings.

It depends on `@deansu/contracts` and does not depend on
concrete language parsers or filesystem APIs.

Consumers supply the adapters and source documents required
by their integrations.

## Choose an analysis API

| API                           | Purpose                                                |
| ----------------------------- | ------------------------------------------------------ |
| `createProjectAnalyzer`       | Coordinate complete project analysis.                  |
| `createDocumentAnalysisIndex` | Maintain incremental document analysis.                |
| `createSourceDocumentIndex`   | Maintain available source documents.                   |
| `createClassIndex`            | Manage class definitions and references independently. |
| `createCustomPropertyIndex`   | Manage custom property findings independently.         |
| `collectAnalysisFindings`     | Collect aggregate findings from an analysis index.     |

Most integrations should begin with the project analyzer.

See [programmatic project analysis](/docs/programmatic/projects)
for complete usage examples.

## Adapter registry

### createAdapterRegistry

Creates a registry from explicitly supplied analysis adapters.

```typescript
import { cssAdapter } from '@deansu/adapter-css'
import { htmlAdapter } from '@deansu/adapter-html'
import { createAdapterRegistry } from '@deansu/core'

const registry = createAdapterRegistry([cssAdapter, htmlAdapter])

console.log(registry.size)
console.log(registry.list())
console.log(registry.select('css', 'styling'))
console.log(registry.select('html', 'framework'))
```

The adapter collection defaults to an empty array.

The returned `AdapterRegistry` exposes:

| Member                      | Purpose                                                  |
| --------------------------- | -------------------------------------------------------- |
| `size`                      | Number of registered adapters.                           |
| `get(id)`                   | Find an adapter by identifier.                           |
| `list()`                    | List registered adapters.                                |
| `select(languageId, kind?)` | Select an adapter by language and optional adapter kind. |

Duplicate adapter identifiers are rejected.

Multiple adapters of the same kind cannot claim the same
language identifier within one registry.

When both adapter kinds support a language, selection without
an explicit kind is ambiguous and throws an exception.

The registry does not discover or instantiate adapters.

## Source document index

### createSourceDocumentIndex

Creates a mutable in-memory source document collection.

```typescript
import { createSourceDocumentIndex } from '@deansu/core'

const documents = createSourceDocumentIndex()

documents.register({
  uri: 'file:///project/styles.css',
  languageId: 'css',
  content: '.card { color: red; }',
})

console.log(documents.get('file:///project/styles.css'))
```

The returned `SourceDocumentIndex` exposes:

| Member               | Purpose                           |
| -------------------- | --------------------------------- |
| `size`               | Number of registered documents.   |
| `register(document)` | Add or replace a document by URI. |
| `get(uri)`           | Retrieve a document.              |
| `has(uri)`           | Check whether a document exists.  |
| `remove(uri)`        | Remove a document.                |
| `list()`             | List registered documents.        |

Registered documents are stored as source snapshots.

The index implements the `DocumentProvider` contract and
can be supplied directly to a project analyzer.

It does not acquire or observe source files.

## Project analyzer

### createProjectAnalyzer

Creates a retained project analysis coordinator.

The factory accepts `ProjectAnalyzerOptions`.

| Option                         | Purpose                                              |
| ------------------------------ | ---------------------------------------------------- |
| `registry`                     | Required adapter registry.                           |
| `provider`                     | Required source document provider.                   |
| `resolveSpecifier`             | Optional resource specifier resolver.                |
| `acquireResource`              | Optional asynchronous resource acquisition callback. |
| `selectEmbeddedStylingAdapter` | Optional embedded stylesheet adapter selection.      |
| `selectExternalStylingAdapter` | Optional external stylesheet adapter selection.      |
| `selectImportedStylingAdapter` | Optional imported stylesheet adapter selection.      |

Without a resource resolver or acquisition callback,
authored resource specifiers cannot be resolved to target
documents.

Resource acquisition is optional and delegated to the
consuming integration.

The returned `ProjectAnalyzer` exposes an asynchronous
`analyze()` operation.

Its `ProjectAnalysisUpdate` distinguishes completed updates
from superseded requests.

A completed update contains a `ProjectAnalysisResult`.

Project findings include available authored component references
from inline and contextual external templates through
`findings.components.references` and
`contextualFindings.components.references`.

Shared external template references retain their individual
component owners. These findings do not establish resolved
target declarations.

Its `sourceDocuments` collection includes the source documents
participating in the project snapshot, including selectively
acquired resources.

See [programmatic project analysis](/docs/programmatic/projects)
and [incremental analysis](/docs/programmatic/incremental)
for result collections and update behavior.

### Contextual adapter selection

The optional adapter selectors allow consumers to choose
styling adapters appropriate to particular framework contexts.

| Export                           | Callback arguments                                                                     |
| -------------------------------- | -------------------------------------------------------------------------------------- |
| `EmbeddedStylingAdapterSelector` | Document, embedded block, framework adapter identifier.                                |
| `ExternalStylingAdapterSelector` | Importing document, external reference, target document, framework adapter identifier. |
| `ImportedStylingAdapterSelector` | Import origin, import chain, target document, framework adapter identifier.            |

Each selector returns a styling adapter or undefined.

Returning undefined allows the analyzer to use the applicable
registry selection.

These callbacks do not replace resource resolution or
automatically acquire source documents.

External and imported stylesheet selection are separate
configuration decisions.

### Project analysis types

| Export                        | Purpose                                             |
| ----------------------------- | --------------------------------------------------- |
| `ProjectAnalyzerOptions`      | Project analyzer configuration.                     |
| `ProjectAnalyzer`             | Retained project analysis interface.                |
| `ProjectAnalysisUpdate`       | Updated or superseded analysis request.             |
| `ProjectAnalysisResult`       | Completed project analysis collections.             |
| `ResourceAcquirer`            | Asynchronous resource acquisition callback.         |
| `ResourceAcquisitionResult`   | Acquired document or structured resolution outcome. |
| `ResourceSpecifierResolution` | Structured resource specifier resolution outcome.   |
| `ProjectResourceReference`    | Authored resource reference.                        |
| `ProjectResourceRelationship` | Reference and target relationship.                  |
| `ProjectResourceTarget`       | Resource target resolution state.                   |
| `EmbeddedStyleAnalysis`       | Embedded stylesheet analysis result.                |
| `ExternalStyleAnalysis`       | Contextual external stylesheet result.              |
| `ExternalTemplateAnalysis`    | Contextual external template result.                |
| `ImportedStyleAnalysis`       | Contextual stylesheet import result.                |
| `ImportedStyleOrigin`         | Embedded or external stylesheet import origin.      |
| `StylesheetImportOccurrence`  | Individual occurrence within an import chain.       |

## Document analysis index

### createDocumentAnalysisIndex

Creates an incremental document analysis index.

Use this API when an integration needs explicit control
over individual document updates.

```typescript
import { cssAdapter } from '@deansu/adapter-css'
import { collectAnalysisFindings, createDocumentAnalysisIndex } from '@deansu/core'

const index = createDocumentAnalysisIndex()

const update = await index.update(
  {
    uri: 'file:///project/styles.css',
    languageId: 'css',
    content: '.card { color: red; }',
  },
  cssAdapter,
)

if (update.kind !== 'superseded') {
  console.log(update.analysis.result)
}

console.log(collectAnalysisFindings(index))
```

The returned `DocumentAnalysisIndex` exposes:

| Member                      | Purpose                                         |
| --------------------------- | ----------------------------------------------- |
| `size`                      | Number of retained document analyses.           |
| `update(document, adapter)` | Analyze or reuse a document.                    |
| `get(uri)`                  | Retrieve a retained analysis.                   |
| `has(uri)`                  | Check whether an analysis exists.               |
| `remove(uri)`               | Remove analysis and invalidate pending updates. |
| `list()`                    | List retained document analyses.                |
| `listEmbeddedStyles(uri?)`  | List embedded stylesheet results.               |
| `listStyleRules()`          | List available normalized style rules.          |
| `classIndex`                | Read-only class index view.                     |
| `customPropertyIndex`       | Read-only custom property index view.           |

The asynchronous update operation returns a
`DocumentAnalysisUpdate`.

| Update kind  | Meaning                                        |
| ------------ | ---------------------------------------------- |
| `updated`    | A new analysis was retained.                   |
| `unchanged`  | An eligible existing analysis was reused.      |
| `superseded` | The request was invalidated before completion. |

Updated and unchanged results contain a `DocumentAnalysis`.

The analysis kind distinguishes framework results from
styling results.

### Embedded stylesheet configuration

`DocumentAnalysisIndexOptions` accepts an optional
`embeddedStyles` configuration.

The `EmbeddedStyleAnalysisOptions` contract requires a
registry and accepts an optional `selectStylingAdapter`
callback.

Without embedded stylesheet configuration, framework
documents are analyzed without independently executing
styling adapters against their extracted style blocks.

The project analyzer configures embedded stylesheet
analysis automatically.

### Related types

| Export                         | Purpose                                                |
| ------------------------------ | ------------------------------------------------------ |
| `DocumentAnalysis`             | Source snapshot, adapter identity and analysis result. |
| `DocumentAnalysisAdapter`      | Framework or styling adapter.                          |
| `DocumentAnalysisIndex`        | Incremental analysis interface.                        |
| `DocumentAnalysisIndexOptions` | Index configuration.                                   |
| `DocumentAnalysisUpdate`       | Document update outcome.                               |
| `EmbeddedStyleAnalysisOptions` | Embedded stylesheet configuration.                     |
| `ClassIndexView`               | Class index without mutation operations.               |
| `CustomPropertyIndexView`      | Custom property index without mutation operations.     |

## Aggregate findings

### collectAnalysisFindings

Collects normalized findings from a compatible read-only
analysis source, such as a document analysis index.

The returned `AnalysisFindings` contains:

| Property                  | Contents                                                      |
| ------------------------- | ------------------------------------------------------------- |
| `styleRules`              | Available normalized style rules.                             |
| `embeddedStyleBlocks`     | Discovered embedded stylesheet blocks.                        |
| `classes`                 | Class definitions, references and relationships.              |
| `components`              | Component declarations, references and inline style findings. |
| `customProperties`        | Custom property findings and dependency analysis.             |
| `potentialStyleConflicts` | Potentially competing declarations.                           |

The `AnalysisClassFindings` and
`AnalysisCustomPropertyFindings` types describe their
respective aggregate finding categories.

Project analysis already provides aggregate findings.
Consumers do not need to collect them again.

See [analysis results and diagnostics](/docs/programmatic/results)
for interpretation guidance.

## Class index

### createClassIndex

Creates an independently managed class finding index.

The returned `ClassIndex` accepts `ClassDocumentFindings`
containing a document URI, class definitions and class
references.

Registering findings for an existing document URI replaces
that document's previous findings.

| Member                                       | Purpose                                        |
| -------------------------------------------- | ---------------------------------------------- |
| `size`                                       | Number of indexed documents.                   |
| `register(findings)`                         | Add or replace document findings.              |
| `get(uri)`                                   | Retrieve document findings.                    |
| `has(uri)`                                   | Check whether findings exist.                  |
| `remove(uri)`                                | Remove document findings.                      |
| `list()`                                     | List indexed document findings.                |
| `findDefinitions(name)`                      | Find definitions by class name.                |
| `findReferences(name)`                       | Find named references by class name.           |
| `findRelationshipsForDefinition(definition)` | Find references sharing the definition's name. |
| `findRelationshipsForReference(reference)`   | Find definitions sharing the reference's name. |

`NamedClassReference` represents class references with
a known name.

Unresolved expressions are retained in document findings
but do not participate in name-based relationships.

Class relationships do not establish complete selector
matching or runtime applicability.

See [finding class usages](/docs/guides/class-usages).

## Custom property index

### createCustomPropertyIndex

Creates an independently managed custom property index.

The returned `CustomPropertyIndex` accepts
`CustomPropertyDocumentFindings` containing a document URI,
definitions and references.

| Member                                              | Purpose                                                         |
| --------------------------------------------------- | --------------------------------------------------------------- |
| `size`                                              | Number of indexed documents.                                    |
| `register(findings)`                                | Add or replace document findings.                               |
| `get(uri)`                                          | Retrieve document findings.                                     |
| `has(uri)`                                          | Check whether findings exist.                                   |
| `remove(uri)`                                       | Remove document findings.                                       |
| `list()`                                            | List indexed document findings.                                 |
| `findDefinitions(name)`                             | Find definitions by property name.                              |
| `findReferences(name)`                              | Find references by property name.                               |
| `findReferencesInDeclaration(declaration, scopes?)` | Find references within a declaration.                           |
| `findReferencesInDefinition(definition)`            | Find references within a contextual definition.                 |
| `findDependenciesForReference(reference)`           | Find potential definitions for a reference.                     |
| `findDependenciesForDefinition(definition)`         | Find potential consumers of a definition.                       |
| `findPotentiallyUnresolvedReferences()`             | Find references without an indexed definition of the same name. |

Custom property names are case-sensitive.

When scopes are supplied to `findReferencesInDeclaration`,
only references from the corresponding styling context
are returned.

Without scopes, all matching source-level occurrences
are returned.

Name-based dependencies do not establish runtime
definition applicability.

## Custom property dependency analysis

### analyzeCustomPropertyDependencies

Analyzes potential dependencies across an indexed
collection of custom property findings.

It accepts a `CustomPropertyIndexView` and returns
`CustomPropertyDependencyAnalysis`.

The result contains:

- Potential dependencies.
- Potentially unresolved references.
- Potential dependency cycles.

### traceCustomPropertyDependencies

Traces potential dependencies reachable from a particular
custom property reference, including its nested fallback
references.

It accepts a custom property index view and a reference.

```typescript
import { createCustomPropertyIndex, traceCustomPropertyDependencies } from '@deansu/core'
import { cssAdapter } from '@deansu/adapter-css'

const result = await cssAdapter.analyze({
  uri: 'file:///project/styles.css',
  languageId: 'css',
  content: ':root { --brand: red; --accent: var(--brand); }',
})

const index = createCustomPropertyIndex()

if (result.customProperties) {
  index.register({
    documentUri: result.documentUri,
    ...result.customProperties,
  })

  const reference = result.customProperties.references[0]

  if (reference) {
    console.log(traceCustomPropertyDependencies(index, reference))
  }
}
```

The returned `CustomPropertyDependencyTrace` includes
the starting reference and dependency analysis findings.

`PotentialCustomPropertyCycle` describes definitions and
dependencies witnessing a potential cycle.

Cycle findings do not establish simultaneous applicability
or computed-value invalidation at runtime.

See [tracing custom properties](/docs/guides/custom-properties).

## Selector matching

### matchSelectorPattern

Compares a supported normalized selector pattern against
a supplied markup element path.

Arguments:

- A selector compound collection or undefined.
- A markup element path beginning with the HTML document
  element and ending with the inspected element.

The returned `SelectorMatch` distinguishes:

| Result        | Meaning                                                   |
| ------------- | --------------------------------------------------------- |
| `match`       | Supported static constraints match.                       |
| `no-match`    | Supported constraints exclude a match.                    |
| `conditional` | Matching depends on unresolved conditions.                |
| `unsupported` | Available information cannot establish a supported match. |

This utility requires normalized selector patterns.

For CSS analysis, enable `includeSelectorPatterns` when
creating the CSS adapter.

See [CSS analysis](/docs/styling/css).

This utility does not implement a complete browser
selector engine.

## Specificity utilities

| Export                              | Purpose                                       |
| ----------------------------------- | --------------------------------------------- |
| `addSpecificities(left, right)`     | Add specificity tuple components.             |
| `compareSpecificities(left, right)` | Compare specificity tuples lexicographically. |
| `maxSpecificity(specificities)`     | Find the highest specificity in a collection. |

```typescript
import { addSpecificities, compareSpecificities, maxSpecificity } from '@deansu/core'

console.log(addSpecificities([0, 1, 0], [0, 0, 1]))
console.log(compareSpecificities([1, 0, 0], [0, 2, 0]))
console.log(
  maxSpecificity([
    [0, 1, 0],
    [0, 2, 0],
  ]),
)
```

Comparison returns a negative number, zero or a positive
number according to relative specificity.

An empty specificity collection has no maximum.

Specificity alone does not determine declaration priority.

## Declaration priority

### rankPropertyDeclarations

Ranks supported direct author declarations for an inspected
markup element and normalized property name.

Arguments:

- Style rules in cascade source order.
- A markup element path.
- A normalized property name.

The returned `PropertyRanking` contains:

| Property        | Purpose                                                         |
| --------------- | --------------------------------------------------------------- |
| `leading`       | Highest-ranked supported unconditional candidate, if available. |
| `lowerPriority` | Lower-ranked candidates and comparison reasons.                 |
| `conditional`   | Candidates depending on unresolved conditions.                  |
| `unsupported`   | Candidates outside supported ranking capabilities.              |

`DeclarationPriorityReason` distinguishes importance,
specificity and source order.

The ranking is restricted to supported authored global
rules without nesting or cascade layer contexts.

Potentially relevant shorthand declarations can be reported
as unsupported rather than incorrectly expanded.

The leading candidate is not a confirmed computed value.

### rankContextualPropertyDeclarations

Use `rankContextualPropertyDeclarations` to investigate declarations
for an individual markup target within a project.

Start with `collectMarkupContexts` and `collectMarkupTargets`
to identify the element you want to inspect.

`collectContextualStylesheets` associates stylesheet occurrences
with the relevant markup contexts. These associations retain
available source order, ownership and applicability evidence.

The returned ranking distinguishes the following states.

| Status        | Meaning                                                        |
| ------------- | -------------------------------------------------------------- |
| `established` | Available evidence establishes supported declaration priority. |
| `conditional` | A condition can change the leading declaration.                |
| `uncertain`   | Missing evidence can affect the result.                        |
| `unsupported` | Relevant styling requires unsupported analysis.                |
| `empty`       | No declaration establishes a supported candidate.              |

Inspect the individual candidates and comparison reasons alongside
the overall status. A declaration can lose priority for one property
while continuing to supply other properties.

Use `explainContextualPriority` to retrieve structured explanations
for the ranking.

### Contextual values

`traceContextualColorInheritance` investigates supported inherited
color declarations within an authored markup context.

`traceContextualCustomPropertyDefinitions` investigates available
custom property definitions.

`substituteContextualPropertyValue` evaluates supported variable
references in a leading declaration while preserving the original
authored value.

A resolved substitution describes available source evidence.
Runtime conditions and browser computation can still affect
the rendered result.

## Color inheritance

### traceColorInheritance

Traces supported author color declarations from an
inspected element toward the HTML document root.

It accepts style rules in cascade source order and a
markup element path.

The returned `ColorTraceStep` collection associates
elements with their declaration rankings.

| Step kind     | Meaning                                            |
| ------------- | -------------------------------------------------- |
| `inherit`     | Continue investigating an ancestor.                |
| `declaration` | A supported local declaration was identified.      |
| `initial`     | Initial-value behavior was identified.             |
| `unresolved`  | Available evidence cannot establish the next step. |
| `ancestor`    | Additional ancestor declaration shown for context. |

The supplied path must begin with the HTML document element.

Declaration values are not validated or computed.

Custom property expressions and unsupported declaration
conditions can prevent a complete trace.

## Potential style conflicts

### detectPotentialStyleConflicts

Accepts normalized style rules and returns potential
declaration conflicts.

```typescript
import { cssAdapter } from '@deansu/adapter-css'
import { detectPotentialStyleConflicts } from '@deansu/core'

const result = await cssAdapter.analyze({
  uri: 'file:///project/styles.css',
  languageId: 'css',
  content: '.card { color: red; } .card { color: blue; }',
})

console.log(detectPotentialStyleConflicts(result.rules))
```

Conflict findings describe potentially competing declarations
and supporting static evidence.

They do not establish that both declarations apply to
the same rendered element.

### getComparablePropertyName

Returns a normalized property name suitable for supported
semantic comparisons.

Ordinary property names use ASCII lowercase normalization.
Custom property names preserve their case.

Unavailable or unsupported property names can produce
undefined.

See [investigating style conflicts](/docs/guides/style-conflicts).

## Framework styling boundaries

### findPotentialBoundaryRelationships

Connects framework-specific selector boundary findings
with available class findings.

It accepts a class index view and a collection of
selector boundaries.

The returned `PotentialBoundaryRelationship` collection
describes potential relationships supported by available
class and boundary evidence.

These relationships do not establish component ownership,
runtime selector reach or confirmed style applicability.

## Component ownership and resources

Component queries identify components by their declaration
source locations rather than their names or document membership.

### createComponentLookup

Creates a read-only lookup from a collection of component
declarations.

The lookup identifies declarations using their document URI
and source range.

### resolveComponentOwner

Resolves an available component ownership location against
a component lookup.

Arguments:

- Component lookup.
- Component ownership location or undefined.

Returns the corresponding component declaration or undefined
when ownership cannot be resolved.

Ownership is not inferred from source range containment
or document membership.

### findComponentResources

Returns the resources explicitly associated with a component.

Arguments:

- Project analysis result or compatible resource collection.
- Component declaration source location.

The returned `ComponentResources` contains associated embedded
stylesheets, external stylesheets, imported stylesheets and
external templates.

Individual resource occurrences remain available when a
stylesheet participates in multiple contexts.

### findComponentStylingResults

Returns the available styling analysis results associated
with a component.

Arguments:

- Project analysis result or compatible resource collection.
- Component declaration source location.

Effective embedded stylesheet results are preferred when
available.

Failed styling results are excluded. Equivalent styling
interpretations are deduplicated while distinct contextual
interpretations remain available.

### findComponentStylingFindings

Collects normalized styling findings associated with a component.

Arguments:

- Project analysis result or compatible resource collection.
- Component declaration source location.

The returned `ComponentStylingFindings` contains:

| Property                    | Contents                                |
| --------------------------- | --------------------------------------- |
| `rules`                     | Associated normalized style rules.      |
| `classDefinitions`          | Associated class definitions.           |
| `customPropertyDefinitions` | Associated custom property definitions. |
| `customPropertyReferences`  | Associated custom property references.  |

Component association does not establish exclusive resource
ownership or component-specific styling scope.

## Component styling relationships

### findComponentConsumption

Collects authored consumption findings associated with
a component.

Arguments:

- Compatible aggregate analysis findings.
- Component declaration source location.

The returned `ComponentConsumption` contains:

| Property              | Contents                        |
| --------------------- | ------------------------------- |
| `classReferences`     | Authored class references.      |
| `componentReferences` | Authored component references.  |
| `inlineStyles`        | Authored inline style findings. |

Use the project's `contextualFindings` collection when
investigating contextual project relationships.

### findComponentClassRelationships

Returns contextual class relationships involving references
owned by the specified component.

Arguments:

- Project analysis result or compatible collection containing
  contextual findings and component style boundaries.
- Component declaration source location.
- Optional Shadow DOM consumer location.

Each `ComponentClassRelationship` includes the class definition
and reference, scope compatibility, relevant selector boundaries
and supporting inferred evidence.

Restricted and uncertain relationships remain available
for investigation.

### findComponentCustomPropertyDependencies

Returns potential custom property dependencies involving
definitions or references in a component's associated
styling findings.

Arguments:

- Project analysis result.
- Component declaration source location.

Dependencies can connect associated styling findings with
findings outside the component's associated resources.

These relationships do not establish runtime inheritance
or computed custom property values.

### findPotentialComponentStyleOverrides

Returns potential style conflicts between associated
component styling and external styling candidates.

Arguments:

- Project analysis result.
- Component declaration source location.
- Optional Shadow DOM consumer location.

Each `PotentialComponentStyleOverride` retains the component
location, associated and external candidates, scope compatibility
and original potential conflict.

External candidates are outside the component's associated
styling interpretations and are not necessarily located
in another source document.

These findings do not establish unintended overrides
or confirmed cascade winners.

## Styling scope compatibility

### evaluateClassScopeCompatibility

Evaluates available styling scopes against a supplied
consumer context.

Arguments:

- Collection of styling scopes.
- Consumer context.

The `ClassScopeContext` can include component ownership,
Shadow DOM context and relevant boundary owners.

The returned `ScopeCompatibility` distinguishes:

| Result       | Meaning                                                                 |
| ------------ | ----------------------------------------------------------------------- |
| `potential`  | Available scope information does not exclude the relationship.          |
| `restricted` | Available scope information indicates a boundary restriction.           |
| `uncertain`  | Available scope information is insufficient to establish compatibility. |

Known restrictions take precedence over uncertainty when
multiple scopes are evaluated.

CSS Modules, CSS scoping and unknown scopes can introduce
uncertainty.

Shadow DOM consumer context must be supplied when known.
It is not automatically inferred from component resource
associations.

Compatibility does not establish complete selector matching
or runtime stylesheet applicability.

### Contextual component boundaries

The `ComponentStyleBoundaryAnalysis` type describes available
framework selector boundary interpretations associated with
a component and its surrounding styling scopes.

Completed project results expose these interpretations
through `componentStyleBoundaries`.

Component class relationship queries use relevant contextual
boundary evidence when evaluating scope compatibility.

See [analysis results and diagnostics](/docs/programmatic/results)
for component relationship usage examples.

## Resource resolution

### resolveResource

Resolves an authored resource specifier against an available
document provider.

Arguments:

- Authored resource specifier.
- Importing document URI.
- Document provider.
- Resource specifier resolver.

The returned `ResourceResolution` distinguishes a resolved
document, a missing document, an excluded resource and an
unsupported specifier.

`ResourceSpecifierResolver` maps a specifier and importing
document URI to a `ResourceSpecifierResolution`.

| Outcome       | Meaning                                       |
| ------------- | --------------------------------------------- |
| `resolved`    | A target URI was determined.                  |
| `missing`     | The referenced resource could not be located. |
| `excluded`    | Resource access was excluded by policy.       |
| `unsupported` | The reference cannot be resolved.             |

A resolved outcome contains a target URI. Missing and excluded
outcomes may contain a URI when the target identity is known.

For resolved specifiers, the provider is queried for the target
document. If no document is available, the provider's optional
`isExcluded` operation distinguishes excluded and missing resources.

Other resolution outcomes are preserved without querying the provider.

Resolution does not acquire the target document.

### Resource acquisition

The optional `ResourceAcquirer` callback receives the importing
`SourceDocument` and authored resource specifier.

It asynchronously returns a `ResourceAcquisitionResult` containing
either an acquired source document or a structured specifier
resolution outcome.

An acquired document is registered in the current project snapshot
and analyzed using the available adapters. Supported references
from acquired documents can trigger further acquisition.

The consuming integration controls resource access, resolution
policies and acquisition limits.

The core engine does not perform filesystem access or package
lookup itself.

See [Node.js resource resolution](/docs/packages/node/resolution)
for filesystem-based package acquisition.

### createLocalResourceResolver

Creates a resolver for supported relative local resource
specifiers within a configured root URI.

`LocalResourceResolverOptions` supplies the root URI and
a `ResourceUriNormalizer` callback.

The normalizer performs environment-appropriate URI
normalization.

The resolver restricts supported specifier forms and
checks the normalized target against the configured root.

This is lexical resource resolution, not a filesystem
security sandbox.

For filesystem integrations, use the corresponding
resolver provided by `@deansu/node`.

## Stylesheet import resolution

### resolveStylesheetImports

Resolves stylesheet participation beginning at a specified
entry stylesheet.

Arguments:

- Entry stylesheet URI.
- Available `StylesheetImportDocument` collection.
- `StylesheetSpecifierResolver` callback.

The returned `StylesheetImportResolution` describes
resolved stylesheet participation, import relationships
and diagnostics.

Related exports include `ResolvedStylesheet` and
`ResolvedStylesheetImport`.

This utility does not acquire files, compile stylesheets
or establish complete runtime cascade order.

It is distinct from the contextual stylesheet import
analysis performed by the project analyzer.

## Source location utilities

| Export                                                             | Purpose                                                   |
| ------------------------------------------------------------------ | --------------------------------------------------------- |
| `offsetToPosition(content, offset)`                                | Convert an offset to a source position.                   |
| `createSourcePositionResolver(content)`                            | Create a reusable offset-to-position resolver.            |
| `createSourceLocationResolver(document)`                           | Create a reusable source range resolver.                  |
| `createEmbeddedSourceLocationMapper(document, fragment, location)` | Map fragment locations into an original document.         |
| `createMappedSourceLocationMapper`                                 | Map decoded fragment locations into an original document. |

```typescript
import { createSourceLocationResolver } from '@deansu/core'

const document = {
  uri: 'file:///project/styles.css',
  languageId: 'css',
  content: '.card { color: red; }',
}

const resolveLocation = createSourceLocationResolver(document)

console.log(resolveLocation(0, 5))
```

Source offsets use UTF-16 code units.

Lines and columns are zero-based. Range starts are
inclusive and range ends are exclusive.

Invalid offsets and ranges are rejected.

Embedded source mapping requires a fragment corresponding
to the supplied original source range.

Decoded source mapping uses explicit source ranges to map
decoded content back to its original authored representation.

These utilities are not general transformed-source or source map
implementations.

## Current limitations

The core engine does not currently provide:

- Built-in filesystem acquisition or filesystem watching.
- Automatic language adapter discovery.
- Complete runtime selector matching.
- Complete component hierarchy and scope applicability.
- Complete CSS Modules binding and generated class resolution.
- Automatic inference of runtime Shadow DOM consumer context.
- Complete cascade and computed-value resolution.
- Application execution or runtime style inspection.

Use concrete language adapters for parsing and environment
integration packages for source acquisition.

See [@deansu/contracts](/docs/packages/contracts) for the
shared analysis data model.
