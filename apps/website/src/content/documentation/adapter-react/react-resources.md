---
title: 'React external resources'
label: 'External resources'
description: 'Discover imported stylesheets, styling languages and CSS Modules references.'
keywords:
  - 'React'
  - 'external stylesheets'
  - 'stylesheet imports'
  - 'externalStyleReferences'
  - 'CSS Modules'
  - 'styling languages'
  - 'styling scopes'
  - 'resource resolution'
  - 'project analysis'
---

React source documents can reference stylesheets stored in
separate source documents.

Resource discovery and resource acquisition are separate
responsibilities.

## External stylesheets

React components can reference stylesheets through imports:

```tsx
import './theme.css'
import styles from './Card.module.css'

function StatusCard() {
  return <article className={styles.card}>Available</article>
}
```

External stylesheet references are available through
`result.externalStyleReferences`.

They preserve authored resource specifiers, source locations,
styling language identifiers and associated styling scopes.

The React adapter does not read the referenced files.

Supported import declarations include side-effect, default,
named and namespace imports.

Declaration-level TypeScript type-only imports are excluded
from stylesheet discovery.

Specifier-level type modifiers do not exclude an otherwise
supported import declaration.

Discovery describes authored imports without determining
whether a compiler or bundler retains them at runtime.

## Styling languages

The adapter identifies styling languages from supported
stylesheet file extensions.

| File extension     | Language identifier |
| ------------------ | ------------------- |
| `.css`             | `css`               |
| `.scss`            | `scss`              |
| `.sass`            | `sass`              |
| `.less`            | `less`              |
| `.styl`, `.stylus` | `stylus`            |

File extensions are recognized without case sensitivity.

Query strings and fragments are ignored when identifying the
stylesheet language but remain part of the authored resource
specifier.

Discovering an SCSS import does not mean that its declarations,
variables or nesting have been interpreted.

Framework analysis and styling language analysis are separate
responsibilities.

## Styling scopes

The adapter represents styling scopes as follows:

| Stylesheet reference   | Scope representation |
| ---------------------- | -------------------- |
| Ordinary stylesheet    | Global scope.        |
| CSS Modules stylesheet | Unknown scope.       |

CSS Modules references are identified through the
`.module` filename convention.

Module name mappings, generated class names and module-specific
selector semantics are not currently resolved.

For example, `className={styles.card}` remains an unresolved
class expression even when the corresponding stylesheet import
has been discovered.

Stylesheet imports are discovered at the source document level.
An imported stylesheet is not automatically associated with
an individual component implementation.

Component resource queries therefore do not assign these
imports to individual components solely because they appear
in the same source document.

Component class relationship queries can still identify
potential relationships between authored class references
and available global stylesheet definitions.

Unknown CSS Modules scopes retain their uncertainty rather
than being treated as global styling.

Styling scope information does not establish runtime stylesheet
participation or selector applicability.

## Project analysis

The programmatic project analysis API connects React source
documents with their imported stylesheets.

When the appropriate language adapters and source documents
are available, Deansu can:

- Resolve supported local stylesheet references.
- Analyze stylesheets using the corresponding styling adapter.
- Follow supported stylesheet imports.
- Preserve original source locations and applicable styling scopes.
- Collect class relationships, custom property dependencies,
  and potential style conflicts across documents.

Unsupported styling languages can produce partial project
analysis results without discarding available framework findings.

Project analysis does not execute component scripts, compile
preprocessors, resolve CSS Modules bindings or render the
application.

See [programmatic project analysis](/docs/programmatic/projects)
for adapter registration, document providers and resource resolution.

See [CSS analysis](/docs/styling/css) for supported CSS
capabilities and the
[normalized styling model](/docs/packages/contracts/styling)
for shared styling contracts.

Authored inline styles are documented separately in
[React style analysis](/docs/frameworks/react/styles).
