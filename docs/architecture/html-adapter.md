# HTML adapter

## Overview

The HTML adapter provides environment-independent analysis of HTML documents
and fragments.

It is implemented in `@deansu/adapter-html` using the framework adapter
contracts defined in `@deansu/contracts`.

The adapter extracts normalized markup structures, attributes, class references,
embedded stylesheets, external stylesheet references, applicability evidence,
and parser diagnostics while preserving original source locations.

## Parser selection

The adapter uses parse5 because it provides:

- HTML-standard parsing and tree construction.
- Document and fragment parsing.
- Original source locations.
- Recoverable parser diagnostics.
- Built-in TypeScript declarations.
- Environment-independent operation.

Browser DOM APIs are not required.

The adapter also uses entities for mapping decoded attribute values to their
original source ranges.

Entities is already a dependency of parse5. Declaring it directly ensures that
the adapter does not depend on undeclared transitive imports.

## Public API

The default adapter analyzes complete HTML documents:

```ts
import { htmlAdapter } from '@deansu/adapter-html'

const result = await htmlAdapter.analyze({
  uri: 'file:///index.html',
  languageId: 'html',
  content: '<!doctype html><div class="card"></div>',
})
```

Fragment analysis is explicitly supported through the adapter factory:

```ts
import { createHtmlAdapter } from '@deansu/adapter-html'

const adapter = createHtmlAdapter({ mode: 'fragment' })

const result = await adapter.analyze({
  uri: 'file:///fragment.html',
  languageId: 'html',
  content: '<div class="card"></div>',
})
```

The adapter does not infer parsing modes from document content.

Both configurations implement the same framework adapter contract.

## Architecture

| Module                        | Responsibility                                                |
| ----------------------------- | ------------------------------------------------------------- |
| `adapter.ts`                  | Adapter orchestration and analysis results.                   |
| `parser.ts`                   | HTML parsing and parser diagnostics.                          |
| `source.ts`                   | Original source text and location resolution.                 |
| `attribute.ts`                | Attribute normalization and source ranges.                    |
| `attribute-value.ts`          | Entity-aware attribute value source mapping.                  |
| `element.ts`                  | Element normalization and tree traversal.                     |
| `reference.ts`                | Class reference extraction.                                   |
| `style-block.ts`              | Embedded stylesheet extraction.                               |
| `external-style.ts`           | External stylesheet reference discovery.                      |
| `script-reference.ts`         | Authored external script reference discovery.                 |
| `stylesheet-applicability.ts` | Authored stylesheet conditions and applicability limitations. |
| `stylesheet-resolution.ts`    | Authored resource resolution limitations.                     |
| `index.ts`                    | Public package exports.                                       |

Parser-specific data structures remain internal to the adapter.

## Markup model

The normalized markup structure uses `MarkupElement` and `MarkupAttribute`
from the shared contracts package.

Elements distinguish between:

- Authored elements represented directly in source markup.
- Implicit elements introduced during HTML parsing.

Implicit elements participate in the normalized tree without fabricated
source locations.

Parent-child relationships follow the reconstructed HTML tree rather than
assuming that source order always reflects the parsed hierarchy.

Template content is represented separately from ordinary element children.

Attributes retain normalized names, decoded values, namespaces, prefixes,
and available source locations.

Attribute value locations exclude surrounding quotation marks.

Boolean attributes and explicitly empty attribute values remain distinguishable
through their source locations.

## Source mapping

All source locations follow Deansu's shared source conventions:

- Zero-based lines and columns.
- UTF-16 offsets.
- Inclusive range starts.
- Exclusive range ends.
- Original document URIs.

HTML entity decoding and line-ending normalization may change the relationship
between normalized attribute values and their original source text.

The adapter maps decoded UTF-16 code units back to their original source ranges.

Decoded values are checked against the HTML parser's normalized values before
class references are produced.

Unavailable or inconsistent locations are not replaced with fabricated ranges.

## Class references

Class references are extracted from unqualified class attributes.

Class names are separated using HTML ASCII whitespace rather than general
Unicode whitespace.

Entity references are decoded while retaining their original source ranges.

Repeated class names at different source locations are preserved. Duplicate
references to the same source occurrence are deduplicated.

Class references are returned in original source order, even when HTML parsing
rearranges elements within the tree.

A static class reference does not establish that the class is active at runtime
or that a particular CSS selector matches an element.

## Embedded stylesheets

The adapter extracts CSS stylesheet blocks from HTML style elements with
explicit opening and closing tags.

Supported stylesheet types are:

- Missing type.
- Empty type.
- Case-insensitive text/css.

Embedded stylesheet locations identify the original CSS content without
the surrounding HTML tags.

Standalone HTML does not introduce additional component-specific styling scopes.

Stylesheet extraction does not establish that a stylesheet is active at runtime.

## External stylesheet references

The adapter discovers HTML link elements whose rel attribute contains the
case-insensitive stylesheet token.

References preserve the decoded href, original source locations and authored
order, including repeated references to the same stylesheet.

The adapter declares relative URL resolution semantics. Shared project analysis
resolves supported local references without falling back to package-name
resolution.

Missing href attributes and inconsistent source metadata produce diagnostics.

Unsupported URL forms, unsupported stylesheet types and document-level base
href declarations retain explicit resolution limitations. Discovery does not
authorize resource acquisition or network access.

## Authored application evidence

Document analysis establishes standalone HTML application entry
evidence from an authored document element. Implicit document
structure and fragment analysis do not establish standalone
application entries.

External classic and module script references are discovered
from authored HTML script elements. References preserve decoded
resource specifiers, original element and attribute value
locations, and supported script classifications.

Inline scripts, non-executable script types, foreign namespace
elements, and scripts inside inert template content do not
establish external script relationships.

Unsupported URL forms and document-level base URL limitations
remain explicit in the reference evidence.

The adapter exposes references through the shared
`HtmlScriptReference` contract and the optional
`htmlScriptReferences` result collection.

Reference discovery does not resolve, acquire, or execute scripts.
Project-level resolution belongs to the shared project analyzer.

## Stylesheet applicability

Embedded and external stylesheets retain authored media conditions and
applicability limitations, including disabled and alternate stylesheets,
inert template content and unsupported declarative shadow DOM contexts.

These findings describe static evidence rather than runtime stylesheet activity.
Shared project analysis preserves authored stylesheet occurrences and supported
import expansion order without establishing full contextual cascade priority.

## Diagnostics

Analysis results use the shared analysis status contract:

- `complete`: analysis completed without reported diagnostics.
- `partial`: findings are available alongside parser or source-mapping diagnostics.
- `failed`: analysis could not be completed.

Recoverable parser errors do not automatically discard valid findings.

Parser exceptions and unexpected analysis failures are converted into
normalized diagnostics.

Failed analysis omits the element structure. An empty element array instead
indicates that analysis completed without discovering elements.

HTML parser diagnostics are not equivalent to comprehensive HTML validation.

## Testing

The adapter includes runtime tests for:

- Document and fragment parsing.
- Authored and implicit elements.
- Parent-child relationships.
- Attribute normalization and namespaces.
- Template content.
- Malformed document recovery.
- UTF-16 source locations.
- HTML entity decoding and source mapping.
- Class references.
- Embedded stylesheets.
- External stylesheet references and authored occurrence order.
- Authored classic and module script references, source mapping, and resolution limitations.
- Document and fragment application evidence boundaries.
- Stylesheet applicability and resolution limitations.
- Missing and inconsistent source metadata.
- Parser and analysis failure handling.

Shared markup contracts are additionally validated through compile-time
TypeScript assertions.

## Current limitations

The adapter does not currently perform:

- CSS selector matching.
- CSS cascade resolution.
- Dynamic class expression analysis.
- Inline style attribute analysis.
- Independent resource resolution or acquisition.
- SVG stylesheet content normalization.
- Stylesheet media condition evaluation.
- Runtime DOM inspection.
- Comprehensive HTML validation.

Unterminated HTML style elements are not extracted as stylesheet blocks.

Text nodes, comments, and document type declarations are not included in the
normalized element structure.

The markup tree represents the parser's reconstructed structure. Malformed
source markup that is discarded or merged during parsing may not have
independently available source locations.

These responsibilities can be extended through future analysis modules
and adapters.
