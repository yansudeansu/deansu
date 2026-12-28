# Class discovery

## Overview

Class discovery connects CSS class selector occurrences with
source-level class references across documents.

Styling adapters discover class definitions.
Framework adapters discover class references.
The core analysis engine indexes both and produces name-based
relationships between them.

Class discovery supports source navigation and provides a foundation
for subsequent styling impact analysis.

The implementation does not require a document object model,
filesystem access, or runtime inspection.

## Architecture

| Package                   | Responsibility                                                                                  |
| ------------------------- | ----------------------------------------------------------------------------------------------- |
| `@deansu/contracts`       | Defines class occurrences, relationships, and evidence.                                         |
| `@deansu/adapter-css`     | Extracts class definitions from CSS selectors.                                                  |
| `@deansu/adapter-html`    | Extracts class references from HTML attributes.                                                 |
| `@deansu/adapter-react`   | Extracts class references from JSX attributes and supported expressions.                        |
| `@deansu/adapter-vue`     | Extracts class references from Vue templates and supported bindings.                            |
| `@deansu/adapter-svelte`  | Extracts class references from Svelte attributes, directives and supported expressions.         |
| `@deansu/adapter-angular` | Extracts class references from Angular templates and supported bindings.                        |
| `@deansu/adapter-utils`   | Provides shared class token extraction, primitive truthiness, and string composition utilities. |
| `@deansu/core`            | Indexes findings and produces class relationships.                                              |

Concrete adapters remain independent of one another.

The class index operates on normalized findings rather than
parser-specific structures.

## Class definitions

A class definition represents an individual class selector occurrence
within an authored style rule.

For example:

```css
.button,
:is(.card, .link):not(.disabled) {
  color: red;
}
```

The class definitions are `button`, `card`, `link`, and `disabled`.

Class definitions retain:

- Decoded class name.
- Original class selector token location.
- Containing authored selector location.
- Styling scopes.
- Styling provenance.

The original location includes the leading dot of the class selector.
The normalized name does not include that dot.

Functional selector arguments contribute class definitions when
structured class selector nodes are available.

Repeated occurrences of the same class remain distinct findings.

Inherited declarations do not produce additional class definitions.

Attribute selectors and selectors appearing only in at-rule preludes
are not treated as explicit class definitions.

## Class references

Class references represent discovered class usages in source code.

The model distinguishes between static, possible, and unresolved
references.

The HTML adapter discovers static class references from supported
class attributes while preserving the original attribute token
locations.

CSS identifier escapes and HTML character references are decoded
before name-based comparison.

For example:

```css
.foo\:bar {
  color: red;
}
```

```html
<div class="foo&#58;bar"></div>
```

Both adapters normalize the class name to `foo:bar`.

Original source locations continue to identify the authored
representations rather than the decoded string.

See [HTML adapter](./html-adapter.md) for HTML reference extraction
and its source mapping behavior.

The React adapter discovers static class references from JSX
`className` attributes and supported literal expressions.

Supported conditional and logical expressions can produce
possible class references. Unsupported expressions remain
unresolved.

JavaScript string escapes, JSX character references, and supported
template literal line endings are mapped to their original source
ranges.

React class references can retain ownership of individual component
implementations within the same document.

See the [React adapter](./react-adapter.md) for supported expression
patterns and analysis limitations.

The [Vue adapter](./vue-adapter.md) discovers static, possible, and
unresolved class references from authored template attributes and
supported class binding expressions.

The [Svelte adapter](./svelte-adapter.md) discovers static, possible,
and unresolved class references from authored class attributes,
class directives, and supported class expressions.

Class discovery preserves original source locations through composed
HTML attribute and JavaScript string source mappings.

The Angular adapter discovers class references from inline and
external component templates.

Supported sources include static class attributes, class bindings,
individual class toggles, class attribute bindings, `ngClass`
bindings, and class interpolation.

Supported literal expressions can produce static references.
Conditional expressions and bindings with uncertain applicability
can produce possible references.

Unsupported expressions remain unresolved rather than producing
speculative class names.

Inline template string escapes and HTML character references
retain their original authored source ranges.

Angular class references can retain individual component owners,
including when multiple components share an external template.

See the [Angular adapter](./angular-adapter.md) for supported
expression patterns and analysis limitations.

## Dynamic class expressions

Framework adapters analyze supported class expressions without
executing application code.

The reference kind describes the certainty of the discovered
source-level class name:

- `static`: the class name is established by the supported expression.
- `possible`: the class name is known, but its applicability is uncertain.
- `unresolved`: the expression cannot be resolved into known class names.

Static references do not establish runtime class usage.

### Supported expression patterns

| Expression pattern                      | React          | Vue            | Angular    | Svelte     |
| --------------------------------------- | -------------- | -------------- | ---------- | ---------- |
| String literals                         | Supported      | Supported      | Supported  | Supported  |
| Template literals without substitutions | Supported      | Supported      | Supported  | Supported  |
| Template literals with substitutions    | Partial        | Partial        | Partial    | Partial    |
| String concatenation                    | Partial        | Partial        | Partial    | Partial    |
| Conditional expressions                 | Supported      | Supported      | Supported  | Supported  |
| Logical expressions                     | Supported      | Supported      | Supported  | Supported  |
| Array-based class composition           | Not applicable | Supported      | Supported  | Supported  |
| Object-based class composition          | Not applicable | Supported      | Supported  | Supported  |
| Individual class toggles                | Not applicable | Not applicable | Supported  | Supported  |
| Mixed attribute interpolation           | Not applicable | Not applicable | Partial    | Partial    |
| Class composition helper calls          | Unresolved     | Unresolved     | Unresolved | Unresolved |

Supported patterns are subject to the expression and binding rules
of the corresponding framework adapter.

Partial support means that statically recognizable portions can be
analyzed while indeterminate portions remain unresolved.

Not applicable indicates that the pattern is not a native class
composition mechanism in the analyzed binding context.

Angular array and object composition applies to class and
ngClass bindings rather than class attribute bindings.

### String composition

Framework adapters share class token extraction and mapped string
composition utilities provided by `@deansu/adapter-utils`.
Vue, Angular, and Svelte also share primitive truthiness classification.

Parser-specific expression traversal remains within each adapter.

For example, the following expressions establish the same static
class reference:

```javascript
const concatenated = 'card-' + 'active'
const interpolated = `card-${'active'}`
```

Both produce the class name `card-active`.

Partially unresolved expressions preserve independently identifiable
class tokens:

```javascript
const classes = `card ${variant} active`
```

This expression produces static references to `card` and `active`,
together with an unresolved reference to `variant`.

Unknown values do not establish class token boundaries:

```javascript
const classes = `card-${variant}`
```

The unresolved substitution is preserved without inventing a class
name or treating the incomplete prefix as an independent class.

Conditional and logical expression analysis preserves uncertainty
when discovering classes from alternative expression branches.

Composed class tokens retain original authored source ranges.
A range spanning multiple string fragments can include intervening
string delimiters, operators, or template substitution syntax.

HTML character references, JavaScript string escapes, and supported
template literal line endings are mapped before class token extraction.

### Composition helpers

Calls to class composition helpers such as clsx and classnames
currently remain unresolved.

Recognizing these helpers reliably requires identifying their
bindings and accounting for import aliases, shadowing, and
helper-specific argument semantics.

Function names alone are not sufficient evidence of helper identity.
Helper recognition has been evaluated but is deferred until reliable
binding-aware analysis can be introduced.

## Class index

The `createClassIndex` factory is exported by `@deansu/core`.

The class index stores immutable document findings together with
name-based definition and reference indexes.

Each registered document is represented by `ClassDocumentFindings`.

```typescript
interface ClassDocumentFindings {
  readonly documentUri: string
  readonly classDefinitions: readonly ClassDefinition[]
  readonly classReferences: readonly ClassReference[]
}
```

A document may contain definitions, references, both, or neither.

The document URI identifies the ownership of a registered snapshot.
Individual source locations are preserved exactly as supplied.

Registration creates immutable copies of definitions, references,
source locations, scopes, and provenance.

External mutations to the original findings cannot modify an
indexed snapshot.

The class index is independent of the source document index.
Consumers are responsible for coordinating source documents,
analysis results, and class findings.

## Document lifecycle

The class index supports the following document operations:

| Operation  | Responsibility                              |
| ---------- | ------------------------------------------- |
| `register` | Registers or replaces a document snapshot.  |
| `get`      | Retrieves findings for a document URI.      |
| `has`      | Checks whether a document is registered.    |
| `remove`   | Removes a document and its indexed names.   |
| `list`     | Returns registered document snapshots.      |
| `size`     | Reports the number of registered documents. |

Registering a document replaces its complete set of previous
class findings.

Findings from multiple analysis sources belonging to the same
document must be combined before registration.

Replacement updates affected name indexes and removes stale
occurrences without rebuilding the entire index.

Removing a document preserves findings owned by other documents.

Registered document snapshots remain independent of subsequent
registration and removal operations.

Analysis orchestration is responsible for deciding when complete,
partial, or failed analysis results should replace existing findings.

## Name-based lookup

The class index exposes two name-based lookup operations:

- `findDefinitions`: retrieves class definitions with the specified name.
- `findReferences`: retrieves static and possible references with the specified name.

Names are matched exactly, preserving case.

No additional case folding or Unicode normalization is performed.

Unresolved references remain available through their document
snapshots but do not participate in named lookup operations.

Distinct occurrences remain distinct results.

Lookups return independent arrays of indexed findings.

Document listing follows registration order. Name-based lookup
preserves the registration order within each name bucket and the
occurrence order within each document.

Replacing a document preserves its position for names that remain
indexed. A newly indexed name is added to its corresponding bucket.

Removing and re-registering a document appends it to the relevant
registration order.

## Relationship queries

The class index supports two relationship query operations:

- `findRelationshipsForDefinition`: retrieves relationships from a definition to matching references.
- `findRelationshipsForReference`: retrieves relationships from a reference to matching definitions.

Both operations return `ClassReferenceRelationship` values.

Relationships are calculated on demand from the current name indexes.

The index does not eagerly construct or maintain every possible
definition-to-reference combination.

The query argument serves as an explicit relationship anchor and
does not need to be registered in the index.

Counterpart findings are retrieved from the current indexed
document snapshots.

Querying an older anchor does not imply that the anchor is still
present in the indexed documents.

Previously returned relationships are not automatically updated
when documents are replaced or removed.

An unresolved reference produces no named relationship.

## Relationship evidence

Class relationships distinguish between directly established
source information and inferred relationships.

| Definition provenance | Reference kind     | Evidence   |
| --------------------- | ------------------ | ---------- |
| Authored              | Static             | `source`   |
| Authored              | Possible           | `inferred` |
| Generated or unknown  | Static or possible | `inferred` |
| Any                   | Unresolved         | None       |

Relationship evidence preserves both the class definition
location and the class reference location.

Source evidence establishes shared class names between authored
definitions and static references.

It does not establish selector matching.

Inferred evidence indicates that the relationship relies on
potential class usages or non-authored styling information.

The class index does not produce runtime evidence.

## Source navigation

Consider the following stylesheet:

```css
.button.disabled {
  color: red;
}
```

And the following HTML:

```html
<button class="button">Continue</button>
```

Class discovery connects the `button` reference to the `button`
class definition within `.button.disabled`.

The containing selector location remains available to consumers.

The relationship does not establish that the complete selector
matches the HTML element.

A consumer must not interpret a name-based relationship as
confirmation of:

- Selector matching.
- Stylesheet inclusion.
- Styling scope applicability.
- Conditional rule applicability.
- Cascading declaration precedence.
- Runtime behavior.

Styling scopes and provenance are preserved for later analysis,
but the current index does not filter name-based relationships
according to these properties.

## Usage

```typescript
import { cssAdapter } from '@deansu/adapter-css'
import { htmlAdapter } from '@deansu/adapter-html'
import { createClassIndex } from '@deansu/core'

const css = await cssAdapter.analyze({
  uri: 'file:///styles.css',
  languageId: 'css',
  content: '.button { color: red; }',
})

const html = await htmlAdapter.analyze({
  uri: 'file:///index.html',
  languageId: 'html',
  content:
    '<!doctype html><html><head><title>Example</title></head><body><button class="button">Continue</button></body></html>',
})

const index = createClassIndex()

index.register({
  documentUri: css.documentUri,
  classDefinitions: css.classDefinitions,
  classReferences: [],
})

index.register({
  documentUri: html.documentUri,
  classDefinitions: [],
  classReferences: html.classReferences,
})

const definitions = index.findDefinitions('button')
const references = index.findReferences('button')

const relationships = references.flatMap((reference) =>
  index.findRelationshipsForReference(reference),
)
```

The index can be populated independently of parser implementations.

## Validation

Class discovery includes tests covering:

- CSS class definition extraction.
- HTML class reference discovery.
- Vue template class reference discovery.
- React JSX and TSX class reference discovery.
- Svelte template class reference discovery.
- Angular inline and external template class reference discovery.
- Angular class bindings, toggles, and interpolation.
- Component ownership across shared external templates.
- Supported conditional and logical class expressions.
- Shared class token extraction and primitive truthiness classification.
- String concatenation and template literal composition.
- Known class tokens within partially unresolved expressions.
- Cross-framework class relationship and incremental indexing consistency.
- Escaped identifiers and decoded character references.
- Exact name comparison.
- Original source location preservation.
- Repeated class occurrences.
- Immutable document findings.
- Document registration, replacement, and removal.
- Deterministic lookup ordering.
- Bidirectional relationship queries.
- Source and inferred evidence.
- Unresolved references.

Cross-package integration tests are maintained under
`tests/integration`.

These tests exercise the public source entry points of the
styling and framework adapters together with the core class index
and document analysis index.

Equivalent dynamic class scenarios are verified across React, Vue,
Angular, and Svelte, including reference certainty, source locations,
component ownership, relationship evidence, document replacement,
and removal.

They are included in the repository's normal test, typecheck,
lint, and coverage commands.

The integration suite may also be run independently using
`pnpm test:integration` after building the workspace dependencies.

## Current limitations

Class discovery does not currently perform:

- Complete selector matching.
- Stylesheet dependency resolution.
- CSS Module name resolution.
- Component visibility or scope resolution.
- Binding-aware class composition helper recognition.
- Cross-file expression evaluation.
- Conditional style evaluation.
- Complete cascade resolution.
- Runtime class observation.

Class definitions and references depend on supported adapter
capabilities and available source information.

Absence of an indexed class definition does not establish that a
class has no corresponding style definition elsewhere.

Absence of a class reference does not establish that a class
is unused at runtime.

Name-based relationships provide a foundation for subsequent
analysis rather than a complete styling impact determination.
