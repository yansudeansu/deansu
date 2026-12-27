---
title: 'Vue external resources'
label: 'External resources'
description: 'Discover external Vue templates and stylesheets and analyze them in their referencing component context.'
keywords:
  - 'Vue'
  - 'external templates'
  - 'external stylesheets'
  - 'externalTemplates'
  - 'externalTemplateReferences'
  - 'externalStyleReferences'
  - 'resource resolution'
  - 'contextual analysis'
---

Vue single-file components can reference templates and
stylesheets stored in separate source documents.

Resource discovery and resource acquisition are separate
responsibilities.

## External templates

Vue components can reference external templates:

```vue
<template src="./templates/card.html"></template>
```

The adapter discovers the resource specifier, source locations,
optional language identifier and owning component.

These references are available through
`result.externalTemplateReferences`.

The adapter exposes contextual external template analysis through
its `externalTemplates` capability.

Currently, external template analysis supports the `html` language
identifier and uses Vue template parsing rather than standalone
HTML document interpretation.

External template analysis supports the same normalized template
elements, dynamic attributes and class binding analysis as embedded
Vue templates.

When analyzed through the shared project analyzer, template elements
and class references retain their original external document
locations and the referencing Vue component as their owner.

Component reference findings are not currently exposed through
external template analysis.

## External stylesheets

For example:

```vue
<style src="./card.css" scoped></style>
```

External stylesheet references are available through
`result.externalStyleReferences`.

They preserve authored resource specifiers, source locations,
component ownership and associated styling scopes.

An explicit language identifier is preserved when supplied.
Otherwise, the consuming analysis engine selects the language.

The Vue adapter does not read the referenced file.

See [Vue style analysis](/docs/frameworks/vue/styles)
for stylesheet language and scope information.

## Project analysis

The programmatic project analysis API connects Vue components
with their templates and stylesheets across source documents.

When the appropriate language adapters and source documents
are available, Deansu can:

- Analyze embedded stylesheets.
- Resolve supported local external templates and stylesheets.
- Follow supported stylesheet imports.
- Preserve original source locations, component ownership
  and applicable stylesheet scopes.
- Collect class relationships, custom property dependencies,
  and potential style conflicts across documents.

For example, a Vue component can reference an external HTML
template and a scoped CSS stylesheet. Deansu can analyze these
resources in the context of the referencing component.

Project analysis does not execute component scripts, compile
preprocessors, or render the application.

See [programmatic project analysis](/docs/programmatic/projects)
for adapter registration, document providers and resource resolution.
