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

## Consumer responsibilities

Consuming applications remain responsible for:

- Discovering or supplying source documents.
- Selecting appropriate analysis adapters.
- Managing the document analysis lifecycle.
- Collecting and presenting diagnostics.
- Presenting findings and source locations.
- Applying context-specific filtering.
- Communicating analysis limitations.

The shared findings operation does not define a user interface,
command-line report format or browser-specific interaction model.

## CLI integration

The `@deansu/cli` package uses shared findings collection
as part of its project analysis workflow.

Project discovery, command execution, analysis status,
summary counts and report serialization remain CLI
responsibilities.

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
- Preserve the limitations of static analysis.
