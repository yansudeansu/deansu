# Project analysis

## Overview

Deansu coordinates static analysis across source documents, framework
components, embedded stylesheets, external templates, and stylesheet
dependencies through a shared project analyzer.

The analyzer is implemented in `@deansu/core` and remains independent
of concrete parsers and resource acquisition environments.

## Design principles

- Environment-independent analysis orchestration.
- Explicit adapter registration and language selection.
- Separation of resource acquisition and resolution.
- Preservation of original source locations.
- Preservation of component ownership and styling scopes.
- Incremental reuse of document analysis results.
- Explicit representation of unsupported or unavailable resources.
- No execution of application code.

## Package architecture

```mermaid
flowchart LR
    Consumer[Consumer] --> Core["@deansu/core"]
    Consumer --> Adapters[Concrete adapters]
    Consumer --> Node["@deansu/node"]
    Node --> Core
    Node --> Contracts["@deansu/contracts"]
    Core --> Contracts
    Adapters --> Contracts
    Adapters --> Core
```

Arrows indicate package dependencies. The dashed arrow represents
adapters that use shared core utilities.

Node.js consumers can use the filesystem utilities in `@deansu/node`.
Browser consumers can supply virtual documents without importing
the Node.js package.

The core does not discover or instantiate concrete adapters.

## Document providers

The `DocumentProvider` contract exposes read-only access to
available source documents through `get()` and `list()`.

Providers can optionally implement `isExcluded(uri)` to identify
resources omitted by their acquisition policy. This does not
require filesystem access or establish that a resource exists.

Document identities are compared using their exact URIs.

Consumers remain responsible for acquiring, updating, and removing
source documents.

| Provider              | Responsibility                           |
| --------------------- | ---------------------------------------- |
| Source document index | Mutable in-memory document collection.   |
| Filesystem snapshot   | Read-only collection of acquired files.  |
| Custom provider       | Consumer-defined source document access. |

See [source document indexing](./source-document-index.md) for
in-memory document storage.

## Adapter registration

The `createAdapterRegistry` factory registers explicitly supplied
framework and styling adapters.

Adapters declare their supported language identifiers through
the shared adapter contracts.

The registry rejects duplicate adapter identifiers and conflicting
language registrations within the same adapter category.

When a language is supported by both adapter categories, selection
requires an explicit category to avoid ambiguity.

Project analysis selects standalone adapters by language identifier.
Contextual styling analysis can use consumer-supplied adapter
selectors for embedded, external, and imported stylesheets.

When a contextual selector does not provide an adapter, the analyzer
uses the registered styling adapter for the corresponding language.

React source documents use the language identifiers
`javascriptreact` and `typescriptreact`.

Consumers register the React adapter explicitly alongside
the required styling adapters.

Angular component source documents use the `typescript` language
identifier.

Consumers register the Angular adapter explicitly alongside
the required styling adapters.

Angular contextual external template analysis supports the `html`
language identifier without replacing the standalone HTML adapter
in the registry.

See [adapter architecture](./adapters.md) for adapter responsibilities.

## Analysis workflow

```mermaid
flowchart TD
    Provider[Document provider] --> Snapshot[Source document snapshot]
    Registry[Adapter registry] --> Selection[Adapter selection]
    Snapshot --> Selection
    Selection --> Index[Incremental document analysis]
    Index --> Embedded[Embedded stylesheet results]
    Index --> Resources[Resource discovery and resolution]
    Embedded --> Resources
    Resources --> Templates[Contextual external template analysis]
    Templates --> Interpretation[Effective document interpretation]
    Interpretation --> Relationships[Resource relationship selection]
    Relationships --> External[Contextual external stylesheet analysis]
    External --> Imports[Contextual stylesheet import analysis]
    Embedded --> Imports
    Imports --> Boundaries[Component style boundary analysis]
    Embedded --> Boundaries
    External --> Boundaries
    Imports --> Aggregate[Findings and diagnostics]
    Boundaries --> Result[Project analysis result]
    Aggregate --> Result
```

Each analysis run captures the available source documents and selects
their standalone adapters.

The incremental document analysis index coordinates standalone
analysis and embedded stylesheet analysis.

Resource relationships are discovered and resolved against the
captured documents and the provider's optional exclusion policy.

External templates are analyzed before selecting effective document
interpretations. Contextual external stylesheets and their imports
are then analyzed using those interpretations.

The analyzer collects findings, resource relationships, component
style boundary interpretations, and diagnostics into a project
analysis result.

## Embedded stylesheets

Framework adapters identify embedded stylesheet content, language
identifiers, source locations, surrounding styling scopes, and
available authored component ownership.

The analyzer extracts the original source fragment or uses the
decoded content supplied through `mappedContent`.

An appropriate styling adapter is selected for the stylesheet
language.

Styling findings are translated back to the original source document.
Additional component scopes are propagated to normalized rules,
class definitions, and custom property findings.

Synthetic fragment identities are used internally for adapter
execution and do not replace original source locations in the
project findings.

This translation supports unchanged, contiguous source fragments
and decoded content with explicit source ranges.

Decoded content mapping preserves original locations when string
escapes or line continuations change the analyzed stylesheet text.

The translation does not interpret arbitrary compiler-generated
source maps.

## Resource resolution

Resource discovery preserves authored references without acquiring
their targets.

The analyzer accepts a `ResourceSpecifierResolver` that translates
resource specifiers into document URIs.

Targets must already be available through the document provider.

External stylesheet references can declare a resource resolution mode:

- `relative-url`: resolve as a relative URL without package-name fallback.
- `module`: use the consumer's supported module resolution policy.

HTML stylesheet links declare relative URL semantics. Authored stylesheet
module imports discovered in React, Angular and Svelte declare module semantics.
References without a mode retain the existing consumer resolution policy.

Resolution and acquisition consumers receive this mode when available.
Acquisition session results distinguish references with different modes.

Authored resolution limitations prevent both resolution and acquisition.
The resulting unsupported relationships preserve the limitation reason and
its original source location.

The local resource resolver supports conservative project-relative
resolution through a consumer-supplied URI normalizer.

The filesystem resource resolver provides the corresponding
file URI normalization for Node.js consumers.

Resource relationships distinguish between:

| Target kind            | Meaning                                                       |
| ---------------------- | ------------------------------------------------------------- |
| `resolved`             | A compatible target is available.                             |
| `missing`              | The resolved URI is unavailable and not known to be excluded. |
| `excluded`             | The target is omitted by the provider's acquisition policy.   |
| `unsupported`          | The resource specifier cannot be resolved.                    |
| `incompatible`         | The target does not satisfy the reference.                    |
| `unsupported-language` | No styling adapter supports the target language.              |
| `unavailable`          | Required target analysis is unavailable.                      |

Unresolved relationships retain their authored reference information
and produce analysis diagnostics.

Excluded resource targets produce `core-resource-excluded`
warning diagnostics. Available documents take precedence over
exclusion policy results.

Providers without an exclusion policy retain ordinary missing
resource behavior.

Resolved relationships are inspected for dependency cycles.

Resource resolution does not fetch remote resources, load missing
files, execute application code, or evaluate project configuration.

## Authored application discovery

Project analysis collects authored application entry evidence
from effective document analyses. Contextually interpreted
component templates do not independently establish standalone
HTML application entries.

The shared contracts expose authored application entries and
HTML script references independently of concrete parsers.
Analysis snapshots preserve this evidence and its original
source locations.

Core resolves supported HTML script references using relative
URL semantics against available script documents in the
captured project snapshot. Unresolved references retain their
authored evidence and resolution limitations.

HTML script relationships remain separate from static module
import relationships. Module script references can contribute
potential transitive module reachability through the existing
module graph. Classic script references establish only a
potential relationship to their direct target.

Hosted bootstrap establishment requires a supported relationship
path. Core reuses the existing module graph implementation with
compilation-dependent type-specifier relationships excluded from
this determination. These relationships remain in the project
snapshot and continue to contribute potential reachability.
An independent supported path can establish the hosted association.

The project result exposes these relationships through
`htmlScriptRelationships` and distinct application identities
through `applications`.

Application identities distinguish:

- Standalone authored HTML document entries.
- Individual authored bootstrap operations.
- Bootstrap operations associated with individual HTML hosts.

Multiple operations within one script remain distinct.
Multiple HTML hosts referencing the same bootstrap also remain
distinct. Module graph roots alone do not establish applications.

Each application retains its authored entry evidence, optional
host evidence, relevant script relationships, and potentially
reachable document URIs.

For a hosted bootstrap, script relationship provenance contains
the individual authored references that support that bootstrap
association, including supported transitive module paths.
Repeated supporting references retain their original locations.
The complete HTML relationship inventory and host-wide potential
reachability remain available independently of this provenance.

The existing `applicationEntryUris` collection remains a
compatibility projection of authored entry document URIs rather
than a complete representation of application identity.

Application discovery is recomputed against the current project
snapshot. Changing the selected application does not invalidate
unchanged document analysis results.

Application identities include the exact authored source excerpts
alongside their source coordinates and framework provenance.
Matching coordinates alone cannot establish continuity when the
authored evidence has changed.

Consumers can use `remapApplicationEntryId` with established
document URI rename mappings. Remapping preserves authored
identity boundaries and source excerpts but does not establish
that the application still exists in the updated snapshot.

Identity validation does not attempt persistent operation matching
across arbitrary source edits. Unchanged evidence at unchanged
coordinates retains its identity. Changed coordinates can invalidate
an identity, and textually identical evidence at identical
coordinates cannot be distinguished.

Discovery does not acquire remote scripts, execute applications,
evaluate bundler configuration, establish runtime rendering,
or prove stylesheet inclusion or insertion order.

## Contextual resource analysis

A source document can participate in multiple analysis contexts.

For example, a Vue component can reference an external template,
contain an embedded stylesheet, and reference an external stylesheet.
Both stylesheets can import a shared stylesheet.

```mermaid
flowchart TD
    Component[Card.vue] -->|External template| Template[card.html]
    Component -->|Embedded scoped style| Embedded[Embedded CSS]
    Component -->|External scoped style| External[card.css]
    Embedded -->|Import| Shared[shared.css]
    External -->|Import| Tokens[tokens.css]
    Shared -->|Import| Tokens
```

Arrows represent authored resource relationships. The embedded
stylesheet remains part of its original component document.

The same stylesheet can participate in different component scopes
or import chains without acquiring a new source document identity.

### External templates

Framework adapters can optionally provide contextual external
template analysis.

The owning framework adapter interprets the referenced template
using its supported template languages.

Multiple component references to the same template can produce
independent contextual analyses with distinct component owners.

For Angular, this allows a shared HTML template to retain its
original source locations while its findings identify the
referencing TypeScript component declaration.

Contextual template results can expose optional authored
component references through `ExternalTemplateAnalysisResult`.

Available component references retain their original source
locations, evidence, and independent component ownership in
immutable analysis snapshots.

Complete and partial contextual template results take precedence
over standalone framework interpretations of the same target.

Failed contextual template analysis does not suppress the
standalone interpretation.

Standalone discovery results remain available in the project
result even when their findings are superseded.

External template relationships are retained as discovery evidence.
Stylesheet relationships originating from superseded standalone
interpretations are excluded from the effective relationship set.

### External and imported stylesheets

External stylesheets can be interpreted using the styling context
established by their originating framework reference.

Vue stylesheet references can establish component scopes, while
ordinary React stylesheet imports use global scope.

React CSS Modules references retain unknown scope without
resolving imported class bindings.

Angular embedded and external stylesheets retain their authored
component ownership and scopes derived from statically recognizable
view encapsulation.

Default and explicit emulated encapsulation use component scopes,
unencapsulated styling uses global scopes, and Shadow DOM modes
use shadow-root scopes. Unresolved encapsulation retains unknown
scopes.

These scopes are preserved across supported stylesheet imports.
Shared stylesheet sources can retain distinct contextual
interpretations for different referencing components.

Component ownership alone does not establish styling scope
or runtime applicability.

An external stylesheet reference does not automatically establish
component-specific styling applicability.

Stylesheet imports are traversed from embedded and external
stylesheet interpretations.

Each contextual import occurrence retains its origin, import chain,
target URI, adapter identity, and normalized styling result.

Contextual scopes are propagated without replacing original
source locations.

Traversal detects active import cycles and limits the number of
resolved, noncyclic contextual import occurrences.

Import traversal order does not establish CSS cascade precedence.

### Stylesheet ordering evidence

The public core function `getProjectStylesheetOrder(project, documentUri)`
provides an on-demand view of stylesheet occurrences within an effective
framework document interpretation.

The result includes:

- `roots`: embedded and external stylesheet occurrences in authored order.
- `orderedStyles`: supported import expansion followed by the importing
  stylesheet occurrence.
- `status`: complete, incomplete, or unavailable ordering evidence.

Repeated references and imports retain distinct occurrences. Contextual
analysis results, ownership, import chains and original source locations
remain available without reparsing or deduplicating stylesheet sources.

Ordering is independent of document provider registration order.
Unrelated indexed stylesheets are not included.

Incomplete evidence must not establish definitive contextual cascade priority.
Complete evidence describes the available ordering relationships, not runtime
stylesheet applicability, insertion order or cascade winners.

Consumers can reuse this query without introducing independent resource
discovery. Full contextual cascade analysis and isolated live rendering
remain separate responsibilities.

## Component resource associations

Component declarations are identified by their original source
document URI and source range.

The core resolves authored component ownership against the available
component declarations without assuming that a source document
contains exactly one component.

Component resource associations can include embedded stylesheets,
external templates, external stylesheets, and contextual stylesheet
imports originating from associated stylesheets.

Multiple components can reference the same resource. Resource
association does not establish exclusive ownership or runtime
stylesheet applicability.

The project result exposes standalone document analyses through
`documents` and the standalone analyses participating in the
effective project interpretation through `effectiveDocuments`.

Effective embedded stylesheet results are exposed through
`effectiveEmbeddedStyles`.

Component queries use these effective results rather than
reintroducing embedded styles from superseded interpretations.

Unavailable resources retain their discovery relationships.
Failed styling analyses do not contribute component styling findings.

## Component style boundary analysis

The project analyzer collects framework-specific styling boundary
interpretations through the optional `analyzeStyleBoundaries`
framework adapter capability.

Boundary interpretation operates on normalized styling rules and
their surrounding scopes after source location translation and
contextual scope propagation.

The originating framework adapter interprets supported boundaries
in embedded, external, and imported stylesheet results associated
with explicit component ownership information.

The project result exposes these interpretations through
`componentStyleBoundaries`.

Each interpretation preserves its component identity, styling
result, surrounding scopes, and boundary findings.

Equivalent interpretations are deduplicated while distinct
component identities and styling contexts remain available.

Boundary interpretations are preserved in immutable analysis
snapshots.

Unavailable boundary interpretation does not imply unrestricted
styling applicability.

## Project findings

The project result exposes two aggregate finding collections.

| Collection           | Interpretation                             |
| -------------------- | ------------------------------------------ |
| `findings`           | Source-level effective document findings.  |
| `contextualFindings` | Findings including contextual stylesheets. |

Both collections include effective framework findings, embedded
stylesheet findings, and available contextual template findings.

Contextual findings additionally include external and imported
stylesheet interpretations.

Both collections preserve discovered component declarations,
component references, and inline style findings with their
original source locations and available component ownership.

Component reference aggregation includes available references
from complete and partial contextual external template results
alongside effective standalone framework findings.

Failed contextual template results do not contribute component
references. Shared template occurrences retain distinct component
owners rather than being deduplicated by source location alone.

Equivalent contextual styling findings are deduplicated when their
normalized finding collections match.

Distinct styling contexts can retain separate findings at the same
original source location.

Contextual findings are inclusive analysis evidence. They do not
represent an exclusive set of styles applied at runtime.

Class relationships, custom property dependencies, and potential
style conflicts remain conservative static analysis findings.

Component relationship queries build on the effective framework
findings, contextual stylesheet interpretations, resource
relationships, and component style boundary findings.

These queries expose component resource associations, authored
consumption, associated styling findings, class relationships,
custom property dependencies, and potential external overrides.

They do not replace the underlying project finding collections.

See [shared analysis findings](./analysis-findings.md) for the
available aggregate finding categories and component relationship
semantics.

## Incremental analysis

A project analyzer retains its document analysis index between runs.

```mermaid
sequenceDiagram
    participant Consumer
    participant Analyzer as Project analyzer
    participant Provider as Document provider
    participant Index as Document analysis index

    Consumer->>Analyzer: Analyze
    Analyzer->>Provider: List documents
    Provider-->>Analyzer: Available source documents
    Analyzer->>Index: Remove absent documents
    loop Available supported documents
        Analyzer->>Index: Update document
        alt Unchanged analysis without failures
            Index-->>Analyzer: Existing analysis
        else New, modified, or failed analysis
            Index-->>Analyzer: New analysis
        end
    end
    Analyzer->>Analyzer: Resolve resources and collect findings
    Analyzer-->>Consumer: Project analysis result
```

Unchanged successful document analyses can be reused across runs.
Removed documents are removed from the retained analysis index.

Contextual resource relationships, component style boundary
interpretations, and aggregate project findings are recalculated
for each run.

Component relationship queries operate on the supplied project
result rather than maintaining a separate mutable relationship
index.

Updated project results reflect component and resource changes
without modifying previously returned analysis snapshots.

External and imported stylesheet analysis can share a contextual
analysis cache within the same run.

Newer analysis requests supersede older pending requests.
Superseded requests do not return a completed project result.

Superseding an analysis does not necessarily cancel underlying
adapter execution.

See [incremental document indexing](./incremental-document-indexing.md)
for document cache identity and invalidation behavior.

## Programmatic analysis

```typescript
import { cssAdapter } from '@deansu/adapter-css'
import { htmlAdapter } from '@deansu/adapter-html'
import { vueAdapter } from '@deansu/adapter-vue'
import {
  createAdapterRegistry,
  createProjectAnalyzer,
  createSourceDocumentIndex,
} from '@deansu/core'

const provider = createSourceDocumentIndex()

provider.register({
  uri: 'file:///project/Card.vue',
  languageId: 'vue',
  content: `
    <template>
      <article class="card">Service status</article>
    </template>

    <style scoped>
      .card { color: red; }
    </style>
  `,
})

const analyzer = createProjectAnalyzer({
  registry: createAdapterRegistry([cssAdapter, htmlAdapter, vueAdapter]),
  provider,
})

const update = await analyzer.analyze()

if (update.kind === 'updated') {
  const { findings, diagnostics } = update.result

  console.log(findings.classes)
  console.log(diagnostics)
}
```

The example analyzes a Vue component and its embedded stylesheet
without executing application code.

Consumers can register, replace, or remove documents and call
`analyze()` again using the same analyzer.

A resource specifier resolver can be supplied when the project
contains external resource references.

## Filesystem analysis

The `@deansu/node` package provides local filesystem discovery,
bounded source loading, exclusion matching, document snapshots,
and filesystem resource resolution.

```typescript
import { cssAdapter } from '@deansu/adapter-css'
import { htmlAdapter } from '@deansu/adapter-html'
import { vueAdapter } from '@deansu/adapter-vue'
import { createAdapterRegistry, createProjectAnalyzer } from '@deansu/core'
import { createFilesystemDocumentProvider, createFilesystemResourceResolver } from '@deansu/node'

const snapshot = await createFilesystemDocumentProvider('./project', {
  selectLanguageId: (relativePath) => {
    const extension = relativePath.split('.').at(-1)?.toLowerCase()

    switch (extension) {
      case 'css':
      case 'html':
      case 'vue':
        return extension
      default:
        return undefined
    }
  },
})

const analyzer = createProjectAnalyzer({
  registry: createAdapterRegistry([cssAdapter, htmlAdapter, vueAdapter]),
  provider: snapshot.provider,
  resolveSpecifier: createFilesystemResourceResolver(snapshot.rootUri),
})

const update = await analyzer.analyze()

console.log(snapshot.diagnostics)

if (update.kind === 'updated') {
  console.log(update.result.diagnostics)
  console.log(update.result.contextualFindings)
}
```

The consumer determines which source languages are acquired.

Core exposes shared source language detection and declarative
configuration parsing independently of filesystem access.

Recognizing JavaScript and TypeScript source documents enables
framework interpretation and authored module relationships without
establishing standalone styling intelligence for either language.

The project analyzer does not automatically load configuration files
or derive contextual stylesheet assumptions from discovery settings.
Consumers supply contextual analysis options independently of
filesystem configuration.

Filesystem discovery supports exclusions and configurable file size
limits. Symbolic links and nonregular directory entries are skipped
during traversal.

Filesystem snapshots do not automatically reflect subsequent changes.
Consumers must acquire a new snapshot to observe modified, added,
or removed files.

Filesystem acquisition diagnostics remain separate from project
analysis diagnostics. Consumers should inspect both collections.

Filesystem discovery is not an atomic filesystem transaction or a
security sandbox against concurrent filesystem changes.

## Analysis status

Project analysis status summarizes effective analysis results.

| Status     | Meaning                                    |
| ---------- | ------------------------------------------ |
| `complete` | Supported analysis completed successfully. |
| `partial`  | Available analysis is incomplete.          |
| `failed`   | All considered analysis results failed.    |

Unresolved resources and contextual import diagnostics can downgrade
an otherwise complete result to partial.

An empty document collection can produce a complete analysis result.
Consumers must also inspect acquisition diagnostics when using
filesystem snapshots.

A complete result does not establish complete runtime behavior.

## Validation

Unit tests cover adapter registration, resource resolution, embedded
source location translation, contextual scope propagation, resource
cycles, incremental updates, and aggregate findings.

Cross-package integration tests exercise real CSS, HTML, React,
Vue, Svelte, and Angular adapters using in-memory and
filesystem-backed document providers.

Integration fixtures verify original source locations, contextual
ownership, transitive stylesheet imports, and missing resources.

Angular integration coverage additionally verifies decoded inline
content, shared external templates, independent component resource
contexts, unsupported stylesheet languages, and recovered template
findings.

Provider equivalence tests compare project analysis results from
in-memory and filesystem-backed source documents.

Component relationship tests cover authored ownership, shared
resources, contextual identity, styling scope compatibility,
boundary interpretation, custom property dependencies, and
potential external overrides.

Cross-framework integration tests verify equivalent ownership
scenarios, multiple components within a source document, shared
stylesheet interpretations, incremental updates, and resource
removal.

Existing HTML and CSS analysis remains available without
requiring component ownership information.

## Current limitations

Project analysis does not currently provide:

- Automatic adapter discovery or project configuration loading and application.
- Filesystem watching or automatic snapshot refresh.
- Remote resource acquisition.
- Bundler aliases or package import resolution.
- Recursive contextual template resource discovery.
- Preprocessor compilation or arbitrary compiler-generated source mapping.
- Complete runtime component hierarchy or scope applicability.
- Full CSS Modules binding resolution or stylesheet transformation.
- Automatic reconstruction of consumer shadow-root context.
- Complete CSS cascade resolution.
- Application execution or runtime style inspection.

Contextual resource analysis and component relationship queries
are available through the programmatic API.

The CLI uses the shared project analyzer for filesystem-based
project analysis. The interactive playground uses the shared
project analyzer with virtual source documents.

## Related analysis architecture

- [Adapter architecture](./adapters.md)
- [React adapter](./react-adapter.md)
- [Vue adapter](./vue-adapter.md)
- [Svelte adapter](./svelte-adapter.md)
- [Angular adapter](./angular-adapter.md)
- [Source document index](./source-document-index.md)
- [Incremental document indexing](./incremental-document-indexing.md)
- [Stylesheet resolution](./stylesheet-resolution.md)
- [Shared analysis findings](./analysis-findings.md)

## Potential dynamic module dependencies

Supported literal dynamic imports preserve authored module or
stylesheet references with a dynamic dependency classification.
Computed requests preserve the original import expression and
argument locations without inventing a module specifier or
relationship.

Shared script analysis supplies this evidence to composed and
standalone React and Angular analysis. Native Vue and Svelte
component script analysis preserves equivalent evidence.

Core retains unresolved dynamic requests in immutable analysis
snapshots. Potential reachability remains distinct from independently
supported static reachability. Neither dynamic nor compilation-dependent
relationships alone establish an HTML-hosted bootstrap identity.

Application discovery remains independent of stylesheet ordering
profiles. Dependency limitations are evaluated against the relevant
application rather than applied indiscriminately to every application
in a project.
