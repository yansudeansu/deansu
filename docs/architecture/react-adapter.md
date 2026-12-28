# React adapter

## Overview

The `@deansu/adapter-react` package provides static analysis of React
JSX and TSX source documents through the shared framework adapter
contracts.

The adapter discovers authored markup, class references, component
declarations, component references, inline styles, and external
stylesheet references without executing application code.

See the [adapter architecture](./adapters.md) for shared contracts
and analysis responsibilities.

## Parser selection

The adapter uses `@babel/parser` and `@babel/types` to support:

- JavaScript with JSX syntax.
- TypeScript with JSX syntax.
- Original source offsets.
- Recoverable parser diagnostics.
- Typed syntax tree traversal.
- Environment-independent analysis.

JavaScript and TypeScript parsing modes are selected using the
document language identifier.

The adapter parses source without transforming JSX, transpiling
TypeScript, resolving imports, or executing component implementations.

Parser-specific data structures remain internal to the adapter.

## Public API

The package exports:

- `createReactAdapter`: creates a React framework adapter.
- `reactAdapter`: provides a reusable React framework adapter instance.

The adapter identifier is `react`.

Supported language identifiers are:

| Language identifier | Source language     |
| ------------------- | ------------------- |
| `javascriptreact`   | JavaScript with JSX |
| `typescriptreact`   | TypeScript with JSX |

The adapter can be invoked directly or registered with the shared
project analyzer.

```typescript
import { reactAdapter } from '@deansu/adapter-react'

const result = await reactAdapter.analyze({
  uri: 'file:///project/Card.tsx',
  languageId: 'typescriptreact',
  content: `
    export function Card() {
      return <article className="card">Available</article>
    }
  `,
})

console.log(result.elements)
console.log(result.classReferences)
console.log(result.componentDeclarations)
```

## Architecture

The implementation separates parser integration, framework discovery,
source mapping, and normalized result construction.

| Module group                   | Responsibility                                   |
| ------------------------------ | ------------------------------------------------ |
| `adapter.ts`                   | Adapter orchestration and analysis results.      |
| `parser.ts`                    | JSX and TSX parsing and parser diagnostics.      |
| `source.ts`, `node-source.ts`  | Original source text and location resolution.    |
| `markup.ts`, `element*.ts`     | Authored markup discovery and relationships.     |
| `attribute.ts`                 | Static and dynamic attribute normalization.      |
| `component*.ts`                | Component discovery, evidence, and ownership.    |
| `class-component-candidate.ts` | Class component candidate discovery.             |
| `class-*.ts`                   | Class expression and reference discovery.        |
| String mapping modules         | Decoded value mapping to original source ranges. |
| `inline-style*.ts`             | Authored inline style discovery.                 |
| `style-import.ts`              | External stylesheet reference discovery.         |
| `index.ts`                     | Public package exports.                          |

React-specific syntax interpretation remains within the adapter.
The core engine consumes normalized findings independently of Babel.

## Markup analysis

The adapter discovers authored JSX elements and attributes.

Normalized markup preserves:

- Authored tag names.
- Static attribute names and supported values.
- Dynamic attribute information.
- Original element and tag locations.
- Supported authored parent and child relationships.
- Component ownership where available.

Component tags participate in the authored markup structure without
requiring their imported implementations to be resolved.

JSX fragments do not introduce synthetic elements into the normalized
markup structure.

Parent and child relationships are conservative. Expression and
function boundaries can prevent elements from being represented
as direct children of another authored element.

The markup structure represents source-level relationships rather
than a rendered React element tree or browser DOM.

## Class references

Class references are discovered from unqualified JSX `className`
attributes.

The adapter distinguishes three kinds of class reference:

| Kind         | Meaning                                               |
| ------------ | ----------------------------------------------------- |
| `static`     | A class name is directly discoverable from source.    |
| `possible`   | A class name occurs in a supported expression branch. |
| `unresolved` | An expression cannot be interpreted reliably.         |

Supported class expression patterns include:

- JSX string attributes.
- JavaScript string literals.
- Template literals, including supported string substitutions.
- String concatenation with statically recognizable string operands.
- Conditional expression branches.
- Logical expressions.
- Supported TypeScript expression wrappers.

String composition preserves independently identifiable class tokens
within partially unresolved expressions. Unknown fragments do not
establish class token boundaries.

Composed tokens retain original authored source ranges, including
intervening expression syntax where necessary.

Class composition helper calls remain unresolved.

See [Class discovery](./class-discovery.md#dynamic-class-expressions)
for shared composition semantics and framework support.

For example:

```tsx
<div className="card" />
<div className={'card active'} />
<div className={active ? 'active' : 'inactive'} />
<div className={active && 'selected'} />
<div className={styles.card} />
```

The first two attributes produce static class references.

The conditional expression produces possible references for
`active` and `inactive`.

The logical expression produces a possible reference for `selected`
and retains the unresolved left operand.

The member expression `styles.card` remains unresolved.

Unsupported expressions are preserved without executing JavaScript
or guessing their resulting class names.

Class names are separated using HTML ASCII whitespace rather than
general Unicode whitespace.

Repeated class occurrences retain their individual source locations.

Static and possible references do not establish that a class is
present on a rendered element at runtime.

## Component declarations

React documents can contain multiple independent component
implementations.

The adapter discovers recognizable component declarations using
supported declaration patterns and authored JSX return evidence.

Supported patterns include named function declarations, function
expressions, arrow functions, and recognizable class components.

Named default exports can also provide component declarations.

For example:

```tsx
export function Card() {
  return <article className="card" />
}

export const CardFooter = () => <footer className="card-footer" />
```

These implementations produce separate component declarations
within the same source document.

Each declaration preserves its original location, available name
location, and inferred analysis evidence.

Component inference does not establish that an implementation is
registered, imported, mounted, or rendered by React.

## Component ownership

Authored markup, class references, component references, and inline
style findings can retain the location of their inferred source
component.

Ownership is associated with an individual implementation rather
than automatically assigned to the complete document.

Nested function and class boundaries are respected to avoid assigning
findings to an enclosing component without sufficient evidence.

Findings without a reliably identifiable owner remain available
without component ownership.

Ownership identifies where a finding was authored. It does not
establish runtime element ownership, component hierarchy, prop
forwarding, or class forwarding behavior.

## Component references

Recognizable authored component tags produce normalized
`ComponentReference` findings.

For example:

```tsx
export function Dashboard() {
  return <StatusCard />
}
```

The `StatusCard` occurrence identifies an authored component
reference associated with the `Dashboard` implementation.

Component references preserve their authored names, original
locations, available ownership, and source evidence.

The adapter does not resolve component imports or establish
relationships with specific runtime component instances.

## Inline styles

Authored JSX `style` attributes are represented through
`InlineStyleFinding`.

Each finding preserves:

- The original style attribute location.
- The associated element location.
- Component ownership where available.
- Authored style entries in source order.

Supported object properties retain their original property names
and source locations.

Supported static values include string, numeric, boolean, and null
literals, signed numeric literals, and template literals without
substitutions.

For example:

```tsx
<div
  style={{
    color: 'var(--text-color)',
    marginTop: 8,
    opacity: active ? 1 : 0.5,
    '--card-accent': '#2563eb',
  }}
/>
```

The `color`, `marginTop`, and `--card-accent` properties produce
static findings.

The `opacity` property retains its unresolved value expression.

Unsupported object members and style expressions are preserved
as unresolved findings where source information is available.

Property names and values are not converted into generated CSS.
Numeric values are not assigned inferred units.

Inline style findings do not establish CSS property validity,
React runtime style behavior, computed styles, or cascade priority.

## External stylesheet references

Recognizable static stylesheet import declarations are represented
through `ExternalStyleReference`.

Each reference preserves:

- The stylesheet specifier.
- The styling language identifier.
- The complete import declaration location.
- The original specifier location, excluding quotation marks.
- Additional styling scopes.

Supported stylesheet extensions include:

| Extension          | Language identifier |
| ------------------ | ------------------- |
| `.css`             | `css`               |
| `.scss`            | `scss`              |
| `.sass`            | `sass`              |
| `.less`            | `less`              |
| `.styl`, `.stylus` | `stylus`            |

Extension recognition is case-insensitive.

Query strings and fragments are retained in the discovered
specifier but excluded from extension recognition.

For example:

```typescript
import './theme.css'
import './tokens.scss'
import styles from './Card.module.css'
```

Stylesheet references remain unresolved within the framework adapter.

The adapter does not load referenced files, access network resources,
compile preprocessors, or evaluate bundler configuration.

### TypeScript import semantics

Declaration-level type-only imports are excluded from stylesheet
discovery.

Specifier-level type modifiers do not exclude an otherwise
supported import declaration.

For example:

```typescript
import type { Theme } from './theme.css'
import { type Palette } from './palette.css'
```

The first declaration is excluded.

The second declaration remains discoverable because specifier-level
type modifiers do not necessarily eliminate the module dependency
under all TypeScript compiler configurations.

The adapter does not evaluate compiler options or predict
TypeScript and bundler import elision.

### Styling scopes

Ordinary stylesheet imports are represented with global scope.

Stylesheet filenames matching the CSS Modules naming convention
are represented with unknown scope.

Stylesheet imports retain document-level resource relationships
without automatically acquiring individual component ownership
or component-specific styling scope.

CSS Modules bindings, generated class names, and runtime stylesheet
participation are not resolved.

The adapter does not discover embedded stylesheets from JSX style
elements or CSS-in-JS expressions.

## Source locations

Source locations follow Deansu's shared conventions:

- Zero-based lines and columns.
- UTF-16 offsets.
- Inclusive range starts.
- Exclusive range ends.
- Original document URIs.

JSX character references, JavaScript string escapes, and template
literal line endings can change the relationship between decoded
values and their original source text.

The adapter maps decoded UTF-16 code units back to their original
source ranges.

Mapped values are checked against parser-provided values before
class references are produced.

Unsupported or inconsistent mappings do not produce fabricated
class token locations.

Component declarations, references, inline style entries, and
stylesheet imports retain locations in their original documents.

## Diagnostics

Analysis results use the shared analysis status contract:

- `complete`: analysis completed without reported diagnostics.
- `partial`: findings are available alongside recoverable parser diagnostics.
- `failed`: analysis could not be completed.

Recoverable parser errors do not automatically discard valid
findings.

Parser exceptions and unexpected analysis failures are converted
into normalized diagnostics.

A complete result indicates that analysis completed within the
adapter's supported capabilities. It does not imply that dynamic
expressions or runtime styling behavior have been resolved.

Parser diagnostics are not equivalent to comprehensive JavaScript
or TypeScript validation.

## Core integration

The React adapter implements the shared framework adapter contract
without introducing React-specific parser dependencies into the
core engine.

Consumers can register the adapter explicitly alongside supported
styling and other framework adapters.

The [project analyzer](./project-analysis.md) coordinates document
analysis, resource resolution, external stylesheet analysis, and
project-wide findings.

Authored component declarations, component references, class
references, and inline styles are retained through shared analysis
snapshots and aggregated findings.

Unsupported stylesheet languages retain their original language
identifiers rather than being interpreted as CSS.

Component consumption queries expose authored class references,
component references, and inline styles associated with an
individual component.

Component styling queries do not infer stylesheet ownership from
document-level imports.

Class relationship queries can connect component-owned class
references with discovered global stylesheet definitions without
assigning ownership of those definitions to the component.

Unknown stylesheet scopes retain uncertainty during scope
compatibility evaluation.

See [shared analysis findings](./analysis-findings.md) for component
relationship semantics and scope compatibility.

Resource acquisition remains a consumer responsibility.

## Validation

Adapter tests cover supported JSX and TSX syntax, markup normalization,
class expression discovery, component inference and ownership,
inline styles, stylesheet imports, original source locations,
malformed input, and failure handling.

Core tests cover shared component and inline style findings,
immutable analysis snapshots, and conservative markup interpretation.

The [React project fixture](../../tests/fixtures/projects/react/README.md)
provides cross-document integration coverage using JSX, TSX, CSS,
CSS Modules, and unsupported SCSS resources.

Integration tests exercise adapter registration, external stylesheet
analysis, component findings, class references, inline styles,
resource relationships, and original source locations.

Component relationship integration tests verify authored
component consumption, global class relationships without inferred
stylesheet ownership, and incremental relationship updates.

The fixture is analyzed as source code and is not executed.

The compiled adapter and shared in-memory project analysis APIs
have also been verified in Chromium, Firefox, and WebKit using
a production browser bundle.

## Current limitations

The current adapter does not provide:

- Arbitrary JavaScript expression evaluation.
- Binding-aware class composition helper recognition.
- Component import or runtime component resolution.
- Runtime component hierarchy or DOM inspection.
- CSS Modules binding resolution.
- CSS-in-JS or utility framework interpretation.
- Stylesheet preprocessor compilation.
- Bundler configuration or compiler import-elision analysis.
- Runtime inline style normalization or computed style analysis.
- Complete selector matching or cascade resolution.

The adapter is currently available through the programmatic API
within the source workspace.

React project analysis is not yet integrated into the CLI or
interactive playground.
