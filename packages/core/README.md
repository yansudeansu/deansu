# @deansu/core

Framework-independent static analysis engine for Deansu.

## Overview

The core engine coordinates analysis adapters, source documents,
resource relationships, and normalized analysis findings.

Concrete language adapters are supplied by consumers.

## Usage

```typescript
import { createSourceDocumentIndex } from '@deansu/core'

const documents = createSourceDocumentIndex()

documents.register({
  uri: 'file:///project/styles.css',
  languageId: 'css',
  content: '.card { color: red; }',
})

console.log(documents.list())
```

## Public API

| Export                            | Purpose                                       |
| --------------------------------- | --------------------------------------------- |
| `createAdapterRegistry`           | Register and select analysis adapters.        |
| `createProjectAnalyzer`           | Coordinate project-wide analysis.             |
| `createDocumentAnalysisIndex`     | Maintain incremental document analysis.       |
| `createSourceDocumentIndex`       | Maintain available source documents.          |
| `createClassIndex`                | Index class definitions and references.       |
| `createCustomPropertyIndex`       | Index custom property occurrences.            |
| `collectAnalysisFindings`         | Collect normalized analysis findings.         |
| `traceCustomPropertyDependencies` | Trace potential custom property dependencies. |
| `detectPotentialStyleConflicts`   | Identify potentially competing declarations.  |
| `resolveStylesheetImports`        | Resolve entry-based stylesheet participation. |
| `createLocalResourceResolver`     | Create a local resource specifier resolver.   |

Additional public utilities support source mapping, selector
comparison, declaration priority, and styling boundaries.

### Contextual cascade analysis

Use `collectMarkupContexts` and `collectMarkupTargets` to identify
elements within their authored document and component contexts.

`collectContextualStylesheets` associates stylesheet occurrences
with those contexts. Consumers can supply an application entry
point and a supported module stylesheet profile when the relevant
project assumptions are known.

### Authored application discovery

Project analysis exposes distinct authored application identities
through `applications` and preserves resolved and unresolved HTML
script references through `htmlScriptRelationships`.

Application identities distinguish standalone document entries,
authored bootstrap operations, and bootstrap operations associated
with individual HTML hosts. Multiple operations in one script and
multiple hosts referencing the same script remain distinct.

HTML script relationships are resolved against supported script
documents available in the project snapshot. Module script
relationships can contribute potential transitive module
reachability. Classic script relationships do not establish
transitive module reachability.

Potential reachability is distinct from sufficient evidence for
establishing a hosted application identity. Compilation-dependent
type-specifier relationships remain available for potential
reachability but cannot independently establish a hosted bootstrap.

A hosted application retains the authored script references that
support its bootstrap association. Repeated supporting references
remain distinct. The complete HTML relationship inventory remains
available through `htmlScriptRelationships`, and host-wide potential
reachability is preserved independently.

Discovery does not acquire remote scripts, execute applications,
or infer application entries from module graph roots.

The `applicationEntryUris` collection remains available as a
compatibility projection of authored entry document URIs. It does
not distinguish individual application identities.

Consumers can select a discovered application through
`ContextualStylesheetOptions.applicationContextId`. Contextual
stylesheet collection restricts markup contexts to the selected
application's potentially reachable documents. Unknown identities
do not establish a contextual association.

The existing `applicationEntryUri` option remains available for
explicit document-root selection.

Application identities describe authored evidence within a project
snapshot, including source coordinates, framework provenance, and
the exact authored source excerpt. Different authored operations
occupying the same source range do not inherit an obsolete identity.

Consumers with established document rename mappings can use
`remapApplicationEntryId` to preserve selection continuity.
Remapped identities must still be validated against current
discovery results.

Identity validation is conservative rather than persistent across
arbitrary edits. Unchanged evidence at unchanged coordinates retains
its identity. Operations moved to different coordinates are not
automatically relocated, and textually identical evidence at identical
coordinates cannot be distinguished by this mechanism.

Application discovery and potential reachability do not establish
runtime rendering, stylesheet inclusion, or stylesheet insertion
order. Styles associated with an HTML host can remain uncertain
for framework markup.

A supported module stylesheet profile requires independent
evidence or explicit consumer configuration. Hosted application
discovery does not establish a module stylesheet ordering profile.

| Operation                                  | Purpose                                                                   |
| ------------------------------------------ | ------------------------------------------------------------------------- |
| `getProjectModuleStylesheetOrder`          | Inspect authored module stylesheet ordering.                              |
| `collectContextualInlineStyles`            | Collect inline declarations associated with a markup target.              |
| `rankContextualPropertyDeclarations`       | Compare declarations for a selected element and property.                 |
| `traceContextualColorInheritance`          | Trace supported color inheritance through authored ancestors.             |
| `traceContextualCustomPropertyDefinitions` | Investigate contextual custom property definitions.                       |
| `substituteContextualPropertyValue`        | Substitute supported custom property references in a leading declaration. |
| `explainContextualPriority`                | Produce structured declaration priority explanations.                     |
| `explainContextualInheritance`             | Produce structured inheritance explanations.                              |

Contextual analysis preserves original source locations and
distinguishes declaration priority from value resolution.

A declaration can have established priority while its value
still depends on unresolved custom properties or runtime information.

See [Static cascade analysis](https://github.com/yansudeansu/deansu/blob/master/docs/architecture/cascade-analysis.md)
for supported behavior and limitations.

### Component ownership and relationships

| Export                                    | Purpose                                                                     |
| ----------------------------------------- | --------------------------------------------------------------------------- |
| `createComponentLookup`                   | Index component declarations by authored source identity.                   |
| `resolveComponentOwner`                   | Resolve an explicitly supplied component owner.                             |
| `findComponentResources`                  | Collect component-associated resource analyses.                             |
| `findComponentStylingResults`             | Collect distinct contextual styling interpretations.                        |
| `findComponentStylingFindings`            | Collect associated rules, class definitions, and custom property findings.  |
| `findComponentConsumption`                | Collect authored class references, component references, and inline styles. |
| `findComponentClassRelationships`         | Evaluate contextual class relationships consumed by a component.            |
| `findComponentCustomPropertyDependencies` | Collect potential dependencies involving associated styles.                 |
| `findPotentialComponentStyleOverrides`    | Identify potentially competing associated and external styles.              |
| `evaluateClassScopeCompatibility`         | Evaluate styling scopes against available consumer context.                 |

Component queries identify declarations by their authored source
locations rather than component names or document membership.

Given a project analysis result, consumers can inspect component
resources, styling findings, consumption, and potential relationships:

```typescript
import {
  findComponentResources,
  findComponentStylingFindings,
  findComponentConsumption,
  findComponentClassRelationships,
  findComponentCustomPropertyDependencies,
  findPotentialComponentStyleOverrides,
  type ProjectAnalysisResult,
} from '@deansu/core'

function inspectComponents(project: ProjectAnalysisResult) {
  return project.findings.components.declarations.map(({ location }) => ({
    component: location,
    resources: findComponentResources(project, location),
    styling: findComponentStylingFindings(project, location),
    consumption: findComponentConsumption(project.contextualFindings, location),
    classes: findComponentClassRelationships(project, location),
    customProperties: findComponentCustomPropertyDependencies(project, location),
    overrides: findPotentialComponentStyleOverrides(project, location),
  }))
}
```

Resource associations preserve authored source locations and do not
establish exclusive ownership or styling scope applicability.

Equivalent normalized styling interpretations can be deduplicated
without discarding distinct contextual scopes or resource occurrences.

Class relationships and potential external overrides report scope
compatibility as `potential`, `restricted`, or `uncertain`.

Project analysis also collects contextual boundary findings when
the originating framework adapter provides boundary interpretation.

See the shared analysis findings and project analysis documentation
for detailed relationship semantics.

## Requirements

- Node.js 24 or later for package development.
- Appropriate analysis adapters for the source languages being analyzed.

The core depends on `@deansu/contracts` and remains independent
of filesystem APIs and concrete language parsers.

## Current limitations

Static analysis findings do not establish complete runtime
selector matching, stylesheet applicability, cascade resolution,
or computed styles.

Component ownership does not establish runtime component identity,
hierarchy, or shadow-root membership.

Consumers can supply known shadow-root context when querying class
relationships and potential external overrides.

Unknown styling scopes and unresolved CSS Modules relationships
retain uncertainty.

Potential custom property dependencies do not establish runtime
inheritance. Potential external overrides do not establish cascade
winners or indicate inherently incorrect styling.

The core does not acquire files, fetch remote resources, or
execute application code.

## Documentation

- [Project analysis](https://github.com/yansudeansu/deansu/blob/master/docs/architecture/project-analysis.md)
- [Incremental document indexing](https://github.com/yansudeansu/deansu/blob/master/docs/architecture/incremental-document-indexing.md)
- [Shared analysis findings](https://github.com/yansudeansu/deansu/blob/master/docs/architecture/analysis-findings.md)
- [Custom property dependencies](https://github.com/yansudeansu/deansu/blob/master/docs/architecture/custom-property-dependencies.md)
- [Static cascade analysis](https://github.com/yansudeansu/deansu/blob/master/docs/architecture/cascade-analysis.md)
