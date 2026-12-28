# Shared analysis findings

## Overview

The `@deansu/core` package provides a shared operation for
collecting analysis findings across indexed source documents.

This operation establishes a consistent foundation for
consuming applications without coupling the analysis engine
to a particular interface or execution environment.

## Implementation

Shared findings collection is implemented in:

`packages/core/src/analysis-findings.ts`

The `collectAnalysisFindings` operation consumes a document
analysis index and produces aggregated analysis findings.

Document parsing and incremental indexing remain separate
responsibilities.

## Collected findings

The shared findings model includes:

- Style rules.
- Embedded style blocks.
- Class definitions.
- Class references.
- Class reference relationships.
- Component declarations.
- Component references.
- Inline style findings.
- Custom property definitions and references.
- Custom property dependency analysis.
- Potential style conflicts.

Findings preserve the source information provided by the
underlying document analysis results.

Class references, component findings, inline style findings, and
embedded stylesheet blocks retain their original source locations
and available component ownership.

Component ownership can identify a declaration in a different
source document from the associated finding.

Embedded stylesheet blocks can retain decoded content and
corresponding authored source ranges.

These collections aggregate authored findings without resolving
component implementations, runtime hierarchy, or computed styles.

## Document analysis lifecycle

The document analysis index represents the current collection
of analyzed source documents.

Documents can be added, updated or removed independently.

Findings collection operates on the current indexed analysis
results rather than maintaining a separate document lifecycle.

Removed documents must no longer contribute findings.

Failed document analyses must not introduce stale findings
from previously successful analysis results.

## Cross-document relationships

Definitions and references may originate from different
source documents.

Aggregating document analysis results allows relationships
to be investigated across the available document collection.

The shared operation provides a consistent foundation for
class relationship discovery, custom property dependency
analysis and potential style conflict detection.

## Project analysis integration

The [project analyzer](./project-analysis.md) builds on shared
findings collection to provide source-level and contextual findings.

Effective external template interpretations replace superseded
standalone framework findings.

Multiple contextual interpretations of a shared external template
can retain distinct component owners at the same template source
locations.

Embedded stylesheet findings derived from decoded content retain
locations in the original authored source document.

Contextual stylesheet findings preserve original source locations
and additional styling scopes.

Component ownership and styling scope remain independent.
An identified component owner does not establish stylesheet
applicability.

Equivalent contextual styling findings are deduplicated without
discarding distinct normalized interpretations.

These aggregate collections do not establish runtime stylesheet
participation, selector matching, or scope applicability.

Component relationship queries build on the project result without
changing the semantics of the underlying aggregate findings.

## Component relationship queries

The core exposes component-oriented queries over shared project
analysis results and associated resource collections.

| Operation                                 | Responsibility                                                                |
| ----------------------------------------- | ----------------------------------------------------------------------------- |
| `createComponentLookup`                   | Index component declarations by source identity.                              |
| `resolveComponentOwner`                   | Resolve authored ownership against known declarations.                        |
| `findComponentResources`                  | Discover resources associated with a component.                               |
| `findComponentStylingResults`             | Collect associated styling interpretations.                                   |
| `findComponentStylingFindings`            | Collect associated rules and styling occurrences.                             |
| `findComponentConsumption`                | Collect authored class references, component references, and inline styles.   |
| `findComponentClassRelationships`         | Investigate class relationships and styling scope compatibility.              |
| `findComponentCustomPropertyDependencies` | Find potential dependencies involving associated custom property occurrences. |
| `findPotentialComponentStyleOverrides`    | Investigate potential conflicts with external styling rules.                  |

These operations remain independent of concrete framework parsers
and consumer presentation models.

### Component identity and ownership

Component identity is established by the original source document
URI and declaration source range rather than component names or
object identity.

Ownership resolution uses explicit authored component information.
It does not infer ownership from document membership or source
range containment.

A source document can contain multiple components, and a resource
can be associated with multiple component declarations.

Resource association does not establish exclusive ownership,
component-specific styling scope, or runtime applicability.

Component consumption describes authored findings associated with
a component. Component references do not establish a resolved
runtime component hierarchy.

### Contextual finding identity

Component styling queries preserve original source locations and
normalized styling contexts.

Equivalent styling interpretations are deduplicated without
discarding distinct contextual findings originating from the same
source occurrence.

Custom property definition and reference identity includes their
normalized styling context and associated declaration information.

Matching source locations alone is insufficient to establish
equivalent contextual interpretations.

### Class relationships

Component class relationship queries select discovered class
relationships involving references owned by the requested component.

Relationships retain their class definitions, references, styling
scope compatibility, and inferred analysis evidence.

The shared `evaluateClassScopeCompatibility` operation evaluates
normalized styling scopes independently of concrete framework
implementations.

| Compatibility | Meaning                                                                 |
| ------------- | ----------------------------------------------------------------------- |
| `potential`   | Available scope information does not exclude the relationship.          |
| `restricted`  | Known scope constraints restrict the relationship.                      |
| `uncertain`   | Available scope information is insufficient to determine compatibility. |

Restricted and uncertain relationships remain available to consumers
rather than being discarded.

Known scope restrictions take precedence over uncertainty when
multiple scope constraints are evaluated.

Global, component, and shadow-root scopes contribute supported
compatibility constraints. CSS Module, CSS scope, unknown, and
unavailable scope information can retain uncertainty.

Consumers can supply known shadow-root context when evaluating
component class relationships or potential external overrides.

Component identity alone does not establish the consumer's
shadow-root context.

A potential relationship does not establish complete selector
matching or runtime stylesheet applicability.

### Framework styling boundaries

Framework adapters can provide interpreted boundary evidence through
the shared project analyzer.

Supported argument-based boundary findings can contribute to
potential cross-component class relationships.

Boundary evidence must correspond to the contextual class
definition, component owner, selector location, and affected
selector argument.

Boundary evidence from unrelated contextual interpretations is
not transferred between class relationships.

Host and host-context findings do not establish cross-component
scope relaxation.

Angular deep combinator findings without an explicit argument
location remain available as boundary evidence but do not establish
argument-based cross-component relationships.

Boundary interpretation does not establish runtime component
hierarchy or complete selector applicability.

### Custom property dependencies

Component custom property queries select existing potential
dependencies involving associated definitions or references.

Dependencies can connect component-associated styling findings
with findings originating outside the component.

Contextual occurrence identity is preserved when selecting
dependencies from the project findings.

These queries reuse shared custom property dependency analysis
without introducing separate dependency resolution semantics.

They do not establish runtime inheritance, resolved custom
property values, or computed styles.

### Potential external overrides

Potential external override queries select existing potential
style conflicts between a component-associated rule and a rule
outside its associated styling findings.

The external rule is evaluated against the requested component's
available styling scope context.

The resulting findings preserve the original potential conflict
and its analysis evidence.

External styling is not inherently incorrect. Shared styles and
intentional overrides can produce potential conflict findings.

These queries do not establish declaration priority, cascade
winners, or confirmed runtime overrides.

## Consumer responsibilities

Consuming applications remain responsible for:

- Discovering or supplying source documents.
- Selecting appropriate analysis adapters.
- Managing the document analysis lifecycle.
- Collecting and presenting diagnostics.
- Presenting findings and source locations.
- Applying context-specific filtering.
- Supplying known consumer styling context where available.
- Distinguishing authored ownership from inferred relationships.
- Communicating analysis limitations.

The shared findings operation does not define a user interface,
command-line report format or browser-specific interaction model.

## CLI integration

The `@deansu/cli` package obtains effective and contextual
findings through the shared project analyzer.

Filesystem discovery integration, command execution,
discovery status reconciliation, summary counts and report
serialization remain CLI responsibilities.

The shared findings model does not replace the CLI's
project analysis result contract.

## Website integration

The interactive playground uses the same shared findings
operation against its in-memory document analysis index.

Virtual workspace management, editor interactions,
source navigation and result presentation remain
website responsibilities.

The website may apply additional context-specific analysis
and filtering without duplicating shared findings collection.

The playground also projects shared findings into an interactive
dependency graph.

Graph identities, relationship presentation, viewport behavior, and
source navigation remain consumer responsibilities.

The projection preserves available source locations and analysis
evidence without introducing graph-specific contracts into the core.

Class relationships are represented through shared symbol nodes in
the visualization. This avoids materializing pairwise class edges
in the graph but does not change shared findings collection.

See [Website architecture](./website.md) for the playground graph
projection and presentation boundaries.

## Relationship to stylesheet resolution

Shared findings describe information available across the
indexed source documents.

They do not establish which stylesheets participate in
a particular cascade.

Stylesheet participation and source order are separate
responsibilities described in
[stylesheet resolution](./stylesheet-resolution.md).

Element-specific declaration priority is described in
[static cascade analysis](./cascade-analysis.md).

## Related architecture

- [Project analysis](./project-analysis.md)
- [Adapter architecture](./adapters.md)
- [Incremental document indexing](./incremental-document-indexing.md)
- [Class discovery](./class-discovery.md)
- [Custom property dependencies](./custom-property-dependencies.md)
- [Potential style conflicts](./style-conflicts.md)
- [CLI architecture](./cli.md)
- [Website architecture](./website.md)

## Design principles

- Share analysis behavior across consumers.
- Keep document lifecycle management separate.
- Preserve source information.
- Avoid stale findings.
- Keep presentation concerns outside the core.
- Distinguish source discovery from cascade participation.
- Preserve distinct contextual interpretations.
- Keep component ownership independent of styling applicability.
- Preserve uncertainty and inferred relationship evidence.
- Preserve the limitations of static analysis.
