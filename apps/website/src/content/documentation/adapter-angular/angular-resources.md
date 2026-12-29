---
title: 'Angular external resources'
label: 'External resources'
description: 'Discover external Angular templates and stylesheets and analyze them in their referencing component context.'
keywords:
  - 'Angular'
  - 'external templates'
  - 'external stylesheets'
  - 'stylesheet imports'
  - 'package stylesheets'
  - 'templateUrl'
  - 'styleUrl'
  - 'styleUrls'
  - 'externalTemplates'
  - 'externalTemplateReferences'
  - 'externalStyleReferences'
  - 'resource resolution'
  - 'contextual analysis'
---

Angular components can reference templates and stylesheets
stored in separate source documents.

Resource discovery and resource acquisition are separate
responsibilities.

## External templates

Angular components can reference external templates through
the `templateUrl` metadata property:

```typescript
import { Component } from '@angular/core'

@Component({
  templateUrl: './templates/card.html',
})
class StatusCard {}
```

The adapter discovers the resource specifier, source locations,
language identifier and owning component.

These references are available through
`result.externalTemplateReferences`.

The adapter exposes contextual external template analysis through
its `externalTemplates` capability.

Currently, external template analysis supports the `html` language
identifier and uses Angular template parsing rather than standalone
HTML document interpretation.

When analyzed through the shared project analyzer, class references
and potential component references retain their original external
document locations and the referencing Angular component as their
owner.

Contextual template results expose available component references
through `result.componentReferences`. Shared project findings
collect these alongside inline template component references
through `findings.components.references`.

Multiple components can reference the same external template.
Each contextual analysis preserves its corresponding component
ownership independently, including component references at the
same authored source location.

Dynamic or ambiguous template metadata can produce diagnostics.
When both `template` and `templateUrl` are declared, the adapter
does not select either template source.

## External stylesheets

Angular components can reference a single external stylesheet:

```typescript
import { Component } from '@angular/core'

@Component({
  template: '<article class="card">Available</article>',
  styleUrl: './card.css',
})
class StatusCard {}
```

Multiple external stylesheets can be declared through `styleUrls`:

```typescript
import { Component } from '@angular/core'

@Component({
  template: '<article class="card">Available</article>',
  styleUrls: ['./card.css', './theme.scss'],
})
class StatusCard {}
```

External stylesheet references are available through
`result.externalStyleReferences`.

They preserve authored resource specifiers, source locations,
available styling language identifiers, component ownership
and associated styling scopes.

Styling languages are identified from recognized stylesheet
filename extensions.

File extensions are recognized without case sensitivity.

Query strings and fragments are ignored when identifying the
stylesheet language but remain part of the authored resource
specifier.

Dynamic or unsupported stylesheet specifiers can produce
diagnostics while preserving other available references.

When both `styleUrl` and `styleUrls` are declared, the adapter
does not select either external stylesheet source.

The Angular adapter does not read the referenced files.

See [Angular style analysis](/docs/frameworks/angular/styles)
for stylesheet language and scope information.

## Module-level stylesheet imports

Angular TypeScript documents can also reference stylesheets
through static module imports:

```typescript
import './global.css'
import '@example/theme/styles.css'
```

These references are available through
`result.externalStyleReferences`, independently of component
stylesheet metadata.

Ordinary stylesheet imports have global styling scope.
CSS Module references retain unknown styling scope.

Type-only imports are ignored. The adapter does not resolve
package specifiers or interpret CSS Module bindings.

During CLI project analysis, supported workspace and dependency
stylesheet references can be acquired automatically.

See [project configuration](/docs/configuration) for resource
acquisition settings.

## Project analysis

The programmatic project analysis API connects Angular components
with their templates and stylesheets across source documents.

When the appropriate language adapters and source documents
are available, Deansu can:

- Analyze embedded stylesheets.
- Resolve supported local external templates and stylesheets.
- Acquire referenced package resources when resource acquisition
  is configured.
- Analyze external templates in their referencing component context.
- Follow supported stylesheet imports.
- Preserve component styling scopes across embedded, external
  and imported stylesheets.
- Preserve original source locations and component ownership.
- Collect class relationships, custom property dependencies,
  and potential style conflicts across documents.

For example, an Angular component can reference an external HTML
template and a CSS stylesheet. Deansu can analyze these resources
while preserving their referencing component ownership.

When multiple components reference the same stylesheet, their
contextual analyses retain the associated encapsulation scopes.
Equivalent styling findings can be deduplicated without merging
distinct styling contexts.

Standalone stylesheet analysis remains available independently
of these component-specific interpretations.

Component resource queries can identify the templates and
stylesheets explicitly associated with each Angular component,
including components declared within the same source document.

Component class relationship queries distinguish potential,
restricted and uncertain relationships using available
styling scope information.

Shared stylesheet findings retain their original source
locations across independent component contexts.

See [analysis results and diagnostics](/docs/programmatic/results)
for component relationship queries.

Available contextual template analysis takes precedence over
standalone HTML interpretation in the aggregated project findings.

Missing resources and unsupported languages can produce partial
project analysis results without discarding other available
framework and styling findings.

Project analysis does not execute component scripts, compile
preprocessors, transform Angular stylesheets or render the application.

See [programmatic project analysis](/docs/programmatic/projects)
for adapter registration, document providers, resource resolution
and resource acquisition.
