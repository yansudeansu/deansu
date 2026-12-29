# Angular adapter

## Overview

The `@deansu/adapter-angular` package provides static analysis of Angular
component source documents and templates through the shared framework
adapter contracts.

The adapter discovers authored markup, class references, component
declarations, potential component references, embedded stylesheets,
external template references, and external stylesheet references
without executing application code.

See the [adapter architecture](./adapters.md) for shared contracts
and analysis responsibilities.

## Parser selection

The adapter uses:

- `@babel/parser` for TypeScript syntax and component decorator parsing.
- `@babel/types` for typed TypeScript syntax tree interpretation.
- `@angular/compiler` for authored template and binding expression parsing.

TypeScript documents are parsed as modules with TypeScript syntax,
legacy decorator syntax, and recoverable parser diagnostics enabled.

The adapter uses two Angular template representations:

| Representation  | Responsibility                                       |
| --------------- | ---------------------------------------------------- |
| `HtmlParser`    | Authored elements, attributes, and source structure. |
| `parseTemplate` | Transformed template nodes and binding expressions.  |

The authored representation preserves source structure independently
of Angular's template transformations.

The transformed representation provides additional evidence for
interpreting authored bindings.

Binding evidence is correlated with authored attributes before it
is used for normalized markup or class reference discovery.

Parser-specific data structures remain internal to the adapter.

The adapter does not transpile TypeScript, execute decorators,
compile Angular components, or render templates.

## Public API

The package exports:

- `createAngularAdapter`: creates an Angular framework adapter.
- `angularAdapter`: provides a reusable Angular framework adapter instance.
- `analyzeAngularStyleBoundaries`: interprets Angular-specific selector
  boundaries from normalized stylesheet rules and styling scopes.

The adapter identifier is `angular`.

Supported language identifiers are:

| Language identifier | Analysis context                       |
| ------------------- | -------------------------------------- |
| `typescript`        | Standalone component source analysis.  |
| `html`              | Contextual external template analysis. |

HTML documents are supported through the external template analysis
contract rather than standalone Angular document analysis.

The adapter can be invoked directly or registered with the shared
project analyzer.

```typescript
import { angularAdapter } from '@deansu/adapter-angular'

const result = await angularAdapter.analyze({
  uri: 'file:///project/Card.ts',
  languageId: 'typescript',
  content: `
    import { Component } from '@angular/core'

    @Component({
      selector: 'status-card',
      template: '<article class="card">Available</article>',
      styles: '.card { padding: 1rem; }',
    })
    export class CardComponent {}
  `,
})

console.log(result.elements)
console.log(result.classReferences)
console.log(result.componentDeclarations)
console.log(result.componentReferences)
console.log(result.styleBlocks)
```

## Architecture

The implementation separates parser integration, component discovery,
metadata extraction, template interpretation, source mapping, and
normalized result construction.

| Module group                                                                                      | Responsibility                                               |
| ------------------------------------------------------------------------------------------------- | ------------------------------------------------------------ |
| `adapter.ts`, `analysis-diagnostic.ts`                                                            | Public adapter orchestration and failure handling.           |
| `parser.ts`, `source.ts`, `node-source.ts`                                                        | TypeScript parsing and original source locations.            |
| `component*.ts`, `module-bindings.ts`                                                             | Component discovery, metadata, and ownership.                |
| `metadata-*.ts`, `static-string.ts`                                                               | Static metadata property and string extraction.              |
| `inline-template.ts`, `external-template.ts`, `template-source.ts`                                | Component template source discovery.                         |
| `inline-styles.ts`, `external-style*.ts`, `stylesheet-language.ts`                                | Component stylesheet discovery.                              |
| `document-analysis.ts`, `external-template-analysis.ts`                                           | Standalone and contextual analysis orchestration.            |
| `template-parser.ts`, `template-diagnostic.ts`, `template-analysis.ts`                            | Template parsing, diagnostics, and analysis.                 |
| `binding-*.ts`, `attribute-resolution.ts`, `attribute-kind.ts`                                    | Authored attribute and transformed binding correlation.      |
| `markup.ts`, `authored-traversal.ts`, `element*.ts`, `attribute.ts`, `name.ts`, `non-bindable.ts` | Authored markup discovery and normalization.                 |
| Class reference and expression modules                                                            | Static, possible, and unresolved class reference discovery.  |
| Template and attribute source mapping modules                                                     | Decoded content mapping to original source locations.        |
| `encapsulation.ts`                                                                                | Static view encapsulation resolution and scope construction. |
| `style-boundary.ts`                                                                               | Angular-specific selector boundary interpretation.           |
| `index.ts`                                                                                        | Public package exports.                                      |

Angular-specific syntax interpretation remains within the adapter.

The core engine consumes normalized findings independently of Babel
and the Angular compiler.

## Component declarations

The adapter discovers module-level class declarations with recognizable
Angular component decorators.

Supported decorator patterns include:

- Named imports of `Component` from `@angular/core`.
- Aliased named imports of `Component`.
- Non-computed `Component` member access through namespace imports.

Type-only imports, conflicting module bindings, and unsupported
decorator expressions are excluded from component discovery.

For example:

```typescript
import { Component as AngularComponent } from '@angular/core'
import * as ng from '@angular/core'

@AngularComponent({
  template: '<article class="card"></article>',
})
export class CardComponent {}

@ng.Component({
  template: '<footer class="footer"></footer>',
})
export class FooterComponent {}
```

These classes produce separate component declarations within the
same source document.

Each declaration preserves its original location, available name
location, and source evidence connecting the decorator to its
authored import.

Component discovery does not require the metadata to be successfully
interpreted.

A recognized declaration remains available when unsupported or
ambiguous metadata prevents further component analysis.

Component discovery does not establish that a class is compiled,
registered, instantiated, or rendered by Angular.

## Component references

The adapter discovers potential component references from authored
hyphenated HTML element names through `component-reference.ts`.

Discovery uses the authored template representation rather than
transformed Angular template nodes. References retain their authored
order and repeated occurrences at distinct source locations.

Angular built-in template elements, non-HTML elements, and descendants
of elements marked with `ngNonBindable` are excluded.

The authored tag name is verified against the template source before
constructing a reference. Element and name locations are mapped back
to the original TypeScript or external HTML document.

Each reference preserves its name, original element and name
locations, available component ownership, and source evidence.

Inline and contextual external template analysis share the same
discovery implementation.

Hyphenated element names can also represent custom elements.
Discovery does not resolve component selectors, imported component
identities, attribute or class selectors, or runtime relationships.

## Component metadata

Metadata extraction requires a single recognized component decorator
with exactly one authored object literal argument.

Supported styling-related properties are:

| Property        | Supported value                            |
| --------------- | ------------------------------------------ |
| `template`      | Static string.                             |
| `templateUrl`   | Static string.                             |
| `styles`        | Static string or array literal.            |
| `styleUrl`      | Static string.                             |
| `styleUrls`     | Array literal.                             |
| `encapsulation` | Recognized enum member or numeric literal. |

Static strings include string literals and template literals without
substitutions.

Metadata properties are resolved independently.

Duplicate properties, unsupported property definitions, and unknown
assignments can prevent reliable property resolution.

Unknown assignments include spreads and property names that cannot
be statically determined.

An explicit property can establish its value after an earlier
unknown assignment. A subsequent unknown assignment can make the
property unresolved.

The adapter does not evaluate arbitrary metadata expressions or
resolve metadata objects through variables, imports, or function calls.

Unsupported metadata produces diagnostics without requiring
independent supported component findings to be discarded.

## Template sources

The adapter supports inline and external component templates.

### Inline templates

The `template` property provides an inline template when its value
can be extracted as a static string with reliable source locations.

The decoded template content is represented internally as an HTML
source fragment.

Template findings are mapped back to the original TypeScript document.

### External templates

The `templateUrl` property produces an `ExternalTemplateReference`.

Each reference preserves:

- The decoded template specifier.
- The HTML language identifier.
- The original metadata property location.
- The original specifier location, excluding string delimiters.
- Component ownership.

External template references remain unresolved within standalone
component analysis.

The shared project analyzer coordinates resource resolution and
contextual template analysis.

External template findings retain locations in the template document
and ownership associated with the referencing component declaration.

Multiple components can reference the same external template.
Each reference retains its independent component context.

### Ambiguous template sources

Simultaneous declarations of `template` and `templateUrl` are
reported as ambiguous.

An unresolved property can also prevent reliable selection of the
effective template source.

The adapter does not guess which template Angular would use.

## Markup analysis

The adapter discovers authored elements from the Angular HTML
parser representation.

Normalized markup preserves:

- Authored tag names and namespaces.
- Supported static attributes and their values.
- Supported dynamic attribute expressions.
- Original element, tag, and attribute locations.
- Authored parent and child relationships.
- Component ownership.

Angular control flow and template transformations do not introduce
synthetic elements into the normalized markup structure.

Authored HTML `template` and Angular `ng-template` elements retain
their contents through `templateContent` rather than ordinary
element children.

Normalized elements use authored origin and template structure.

Static and dynamic attribute normalization shares its resolution
evidence with class reference discovery.

Non-bindable template regions are respected when interpreting
authored attributes and class references.

The resulting markup represents authored template structure rather
than an instantiated Angular view or browser DOM.

## Class references

Class references are discovered from authored class attributes and
supported Angular class bindings.

Supported targets include:

- Static `class` attributes.
- Class attribute interpolation.
- Class value bindings such as `[class]`.
- Class attribute bindings such as `[attr.class]`.
- Individual class bindings such as `[class.active]`.
- `ngClass` bindings.

Dynamic class interpretation requires reliable correlation between
the authored attribute and its transformed binding representation.

Unsupported or ambiguously correlated class bindings remain unresolved
rather than producing speculative class names.

The adapter distinguishes three kinds of class reference:

| Kind         | Meaning                                                               |
| ------------ | --------------------------------------------------------------------- |
| `static`     | A class name is directly discoverable from supported source evidence. |
| `possible`   | A class name may be selected by a supported expression or binding.    |
| `unresolved` | An expression cannot be interpreted reliably.                         |

### Class expressions

Supported expression patterns include:

- String literals.
- Template literals, including supported string substitutions.
- String concatenation with statically recognizable string operands.
- Parenthesized expressions.
- Conditional expression branches.
- Supported logical expressions.
- Supported array and object literals in applicable binding contexts.

String composition preserves independently identifiable class tokens
within partially unresolved expressions. Unknown fragments do not
establish class token boundaries.

Composed tokens retain original authored source ranges, including
intervening expression syntax where necessary.

Class composition helper calls remain unresolved.

See [Class discovery](./class-discovery.md#dynamic-class-expressions)
for shared composition semantics and framework support.

For example:

```html
<div class="card"></div>
<div [class]="'card active'"></div>
<div [class]="available ? 'online' : 'offline'"></div>
<div [class]="available && 'active'"></div>
<div [ngClass]="['card', available ? 'online' : 'offline']"></div>
<div [ngClass]="{ card: true, active: available }"></div>
<div [class]="classes"></div>
```

The first two elements produce static class references.

Conditional expressions produce possible references from both
branches without evaluating the condition.

Logical AND expressions retain the unresolved left operand and
discover possible references from the right operand.

Logical OR and nullish coalescing expressions discover possible
references from their supported operands.

Supported arrays retain independently discoverable entries.
Nested collections are not recursively interpreted as class collections.

Supported object literals use statically recognizable property names
and conservative value truthiness classification.

Known truthy values can produce static references. Unknown values
produce possible references. Known falsy values do not produce
class references.

Duplicate object keys and unsupported object members can prevent
reliable interpretation of the complete object.

Collection interpretation is not applied to class attribute bindings
or interpolation expressions.

Unsupported expressions remain unresolved.

Expression traversal is bounded to avoid unbounded recursive analysis.

### Individual class bindings

Individual class bindings identify a class name from the authored
binding target.

For example:

```html
<div [class.card]="true"></div>
<div [class.active]="available"></div>
<div [class.hidden]="false"></div>
```

The first binding produces a static reference for `card`.

The second binding produces a possible reference for `active`.

The third binding does not produce a class reference.

Unsupported or malformed bindings retain unresolved evidence where
reliable source information is available.

### Interpolation

Class attribute interpolation is analyzed using independently
identifiable class tokens.

For example:

```html
<div class="card {{ status }}"></div>
<div class="card-{{ variant }}"></div>
```

The first attribute retains the static `card` reference and
unresolved `status` expression.

The second attribute retains an unresolved dynamically constructed
class token rather than inventing a class name.

Class names are separated using HTML ASCII whitespace rather than
general Unicode whitespace.

Repeated class occurrences retain their individual source locations.

Static and possible references do not establish that a class is
present on a rendered element at runtime.

## Component ownership

Component ownership is associated with an individual component
declaration rather than automatically assigned to the complete
TypeScript document.

Authored markup, class references, component references,
embedded stylesheet blocks, external template references, and
external stylesheet references retain the location of their
source component.

External template analysis receives ownership through the referencing
component's external template reference.

This allows findings from a shared external template to retain
independent component contexts.

Ownership identifies the authored component context of a finding.
It does not establish runtime element ownership, component hierarchy,
selector resolution, or style applicability.

## Embedded stylesheets

The `styles` metadata property produces `EmbeddedStyleBlock` findings.

Supported values include a static string or an authored array
containing static strings.

For example:

```typescript
@Component({
  template: '<article class="card"></article>',
  styles: ['.card { padding: 1rem; }', '.card { color: var(--text-color); }'],
})
export class CardComponent {}
```

Each supported entry produces an independent embedded stylesheet block.

Blocks preserve:

- The CSS language identifier.
- The original string content location.
- Decoded content mapping where required.
- Component ownership.
- Additional styling scopes.

Array entries retain their authored order and repeated occurrences.

Unsupported or missing entries produce diagnostics without discarding
other supported entries.

The framework adapter discovers embedded stylesheet content.
The shared project analyzer delegates stylesheet analysis to an
appropriate registered styling adapter.

Embedded stylesheets are distinct from authored template style
attributes, which do not currently produce inline style findings.

## External stylesheet references

The `styleUrl` and `styleUrls` metadata properties produce
`ExternalStyleReference` findings.

The singular property supports a static string. The plural property
supports an authored array literal containing static strings.

For example:

```typescript
@Component({
  templateUrl: './card.html',
  styleUrls: ['./card.css', './tokens.scss'],
})
export class CardComponent {}
```

Each supported reference preserves:

- The decoded stylesheet specifier.
- The styling language identifier where recognizable.
- The original metadata property or array entry location.
- The original specifier location, excluding string delimiters.
- Component ownership.
- Additional styling scopes.

Supported stylesheet extensions include:

| Extension      | Language identifier |
| -------------- | ------------------- |
| .css           | css                 |
| .scss          | scss                |
| .sass          | sass                |
| .less          | less                |
| .styl, .stylus | stylus              |

Extension recognition is case-insensitive.

Query strings and fragments are retained in the discovered specifier
but excluded from extension recognition.

Unrecognized extensions leave the language identifier unspecified.

Language recognition does not establish that a corresponding styling
adapter is available.

Unsupported array entries produce diagnostics while supported
references remain available.

Simultaneous declarations of `styleUrl` and `styleUrls` are reported
as ambiguous rather than combined or assigned an assumed precedence.

The adapter does not acquire referenced resources, compile
preprocessors, or evaluate Angular build configuration.

### Styling scopes

Embedded and external component stylesheets receive styling scopes
derived from the component's `encapsulation` metadata property.

Encapsulation resolution occurs during component analysis after
stylesheet discovery. Components without discovered stylesheet
resources do not require encapsulation resolution.

The resolver uses the existing metadata property resolution mechanism
and recognizes `ViewEncapsulation` imports from `@angular/core`,
including aliased named imports and namespace imports.

Supported enum members and their corresponding numeric literals
are interpreted as follows:

| Encapsulation                   | Numeric value | Styling scope |
| ------------------------------- | ------------: | ------------- |
| `Emulated`                      |             0 | `component`   |
| `None`                          |             2 | `global`      |
| `ShadowDom`                     |             3 | `shadow-root` |
| `ExperimentalIsolatedShadowDom` |             4 | `shadow-root` |

When the metadata property is known to be absent, the resolver uses
Angular's default emulated encapsulation.

Unsupported values, dynamic expressions and ambiguous metadata
retain an `unknown` scope rather than falling back to the default
or global styling.

Component and Shadow DOM scopes retain the original component
declaration location as their owner. Component ownership on
stylesheet blocks and references is preserved independently,
including for global and unknown scopes.

The scope representation describes configured encapsulation.
Compiler optimizations that can change effective encapsulation
are not simulated. Both Shadow DOM modes share the same scope
representation without modeling their isolation differences.

### Selector boundaries

The `analyzeAngularStyleBoundaries` helper interprets normalized
stylesheet rules within their associated styling scopes.

Supported syntax includes:

| Syntax                | Boundary kind  | Required scope               |
| --------------------- | -------------- | ---------------------------- |
| `:host`, `:host(...)` | `host`         | `component` or `shadow-root` |
| `:host-context(...)`  | `host-context` | `component` or `shadow-root` |
| `::ng-deep`           | `deep`         | `component`                  |
| `/deep/`, `>>>`       | `deep`         | `component`                  |

The helper requires an identifiable scope owner. Global and
unknown scopes do not establish Angular-specific boundaries.

Pseudo-selector interpretation uses normalized pseudo-selector
evidence. Legacy deep combinator interpretation uses shared
`SelectorCombinator` evidence with original source locations.

The `>>>` form requires exactly three adjacent greater-than
combinators. Whitespace-separated combinators, longer runs,
and syntax nested within pseudo-selector arguments are not
interpreted as top-level deep boundaries.

Inherited selector rules are excluded from boundary discovery
to avoid repeating evidence from their originating rules.

Boundary findings preserve:

- The original selector location.
- The authored boundary syntax location.
- The associated component owner.
- The argument location when supported and available.
- Inferred analysis evidence.

Deep combinator findings do not manufacture an argument location
from the remainder of the selector.

The helper returns `StyleBoundaryFindings` with an empty
scope attribute candidate collection.

Host and host-context findings are excluded from the core
cross-component boundary relationship inference. Their arguments
do not establish relationships with other component owners.

Boundary interpretation is separate from CSS specificity,
selector pattern extraction and selector matching. The CSS adapter
can retain legacy deep combinator evidence while reporting
unsupported specificity.

Angular-specific interpretation does not rewrite authored selectors
or generate compiler-specific scope attributes.

## Source locations

Source locations follow Deansu's shared conventions:

- Zero-based lines and columns.
- UTF-16 offsets.
- Inclusive range starts.
- Exclusive range ends.
- Original document URIs.

Angular analysis can involve multiple layers of decoded content:

1. TypeScript string literals containing inline templates or stylesheets.
2. Template attributes containing HTML character references.
3. Angular binding expressions containing string literals.

The adapter uses shared string mapping utilities and source location
mappers to preserve original authored locations across these layers.

Inline template analysis uses contiguous source mapping when decoded
content matches the original source and mapped source locations
when decoding changes that relationship.

Attribute value mapping is validated against the parser-provided
decoded value before expression locations are interpreted.

For example, the authored class attribute `class="c&#97;rd"`
produces a reference named `card` whose location covers the original
encoded class token.

Inline template findings are mapped back to their TypeScript
document rather than exposing internal fragment URIs.

External template findings retain locations in their original
template documents.

Embedded stylesheet blocks can provide decoded content and source
ranges for subsequent styling analysis by the core engine.

Unsupported or inconsistent mappings do not produce fabricated
class token locations.

## Diagnostics

Analysis results use the shared analysis status contract:

- `complete`: analysis completed without reported diagnostics.
- `partial`: analysis completed with recoverable diagnostics.
- `failed`: analysis could not be completed.

Recoverable TypeScript parser diagnostics do not automatically
discard component discovery.

Template parser diagnostics from the authored and transformed
representations are normalized and deduplicated.

When the transformed template representation is unavailable,
authored markup and component references can remain available
while unsupported binding interpretation remains unresolved.

When the authored template representation is unavailable, that
template analysis fails.

Public analysis results distinguish unavailable component reference
discovery from an available but empty reference collection through
the optional `componentReferences` property.

A failed inline template does not automatically discard component
declarations, stylesheet metadata, or findings from other components.

Unexpected exceptions at the public adapter boundary are converted
into normalized failed results. Such failures do not guarantee
preservation of previously accumulated findings.

A complete result indicates that analysis completed within the
adapter's supported capabilities. It does not imply that dynamic
expressions, runtime styling behavior, or Angular compilation
requirements have been resolved.

Unresolved encapsulation metadata produces a warning when discovered
stylesheet resources require a styling scope. Unsupported encapsulation
values use the `angular-unresolved-encapsulation` diagnostic code.
Ambiguous metadata retains the corresponding metadata property diagnostic.

CSS analysis of legacy deep combinators can produce
`css-unsupported-specificity` warnings. These warnings do not prevent
interpretation of available Angular boundary evidence.

Parser and metadata diagnostics are not equivalent to comprehensive
Angular or TypeScript validation.

## Core integration

The Angular adapter implements the shared framework adapter contract
without introducing Angular-specific parser dependencies into the
core engine.

Consumers can register the adapter explicitly alongside supported
styling and other framework adapters.

The [project analyzer](./project-analysis.md) coordinates:

- Standalone document analysis.
- External template resolution and contextual analysis.
- Embedded stylesheet analysis and source location projection.
- External stylesheet resolution and analysis.
- Stylesheet import traversal.
- Project-wide findings and resource relationships.

Successful and partially recovered contextual template interpretations
can supersede standalone interpretations of the same HTML document
in effective project findings.

Standalone document analysis results remain available independently.

Failed contextual template analysis does not automatically replace
available standalone findings.

Independent component resource relationships are preserved even
when multiple components reference the same resource.

Available contextual component references participate in shared
project findings alongside inline template references.

References from a shared external template retain independent
component ownership even when their source locations coincide.

The playground consumes these shared findings through the Explorer
and Graph without Angular-specific component reference discovery.

Embedded and external stylesheet analysis projects the component's
styling scopes onto normalized styling findings.

Supported stylesheet imports retain the originating stylesheet
context across the import chain.

Shared stylesheet sources can retain multiple contextual
interpretations without requiring duplicate standalone source analysis.

Equivalent aggregate styling findings can be deduplicated without
discarding distinct styling scopes or authored resource relationships.

The Angular adapter exposes its boundary analysis helper through
the optional `analyzeStyleBoundaries` framework adapter capability.

The shared project analyzer collects Angular boundary interpretations
from supported component-associated styling results without requiring
Angular-specific selector logic in the core.

Component relationship queries preserve independent component
identities and contextual styling scopes when multiple components
reference the same stylesheet.

Matching class names can produce potential or restricted relationships
depending on their contextual styling scopes.

Host and host-context findings, and deep combinator findings without
an explicit argument location, do not establish argument-based
cross-component relationships.

Consumers can supply known shadow-root context when evaluating
component class relationships and potential external overrides.
Component ownership alone does not establish that context.

See [shared analysis findings](./analysis-findings.md) for component
relationship semantics and scope compatibility.

Resource acquisition remains a consumer responsibility.

## Validation

Adapter tests cover TypeScript parsing, component discovery, metadata
extraction, authored markup normalization, class expression analysis,
template and stylesheet references, source mapping, malformed input,
and failure handling.

Encapsulation and boundary tests cover default and explicit modes,
recognized imports and numeric values, unresolved metadata,
supported selector syntax and unsupported boundary patterns.

Core tests cover shared source mapping, immutable analysis snapshots,
contextual template interpretation, and stylesheet resource analysis.

The [Angular project fixture](../../tests/fixtures/projects/angular/README.md)
provides cross-document integration coverage using TypeScript,
external HTML templates, embedded CSS, external CSS, stylesheet
imports, and unsupported SCSS resources.

Integration tests exercise component ownership, shared external
templates, stylesheet analysis, resource relationships, original
source locations, and filesystem and in-memory provider equivalence.

Additional integration tests cover shared stylesheets referenced
under different encapsulation modes, scope propagation across
imports, boundary interpretation, and original selector locations
across decoded TypeScript stylesheet content.

Component relationship integration tests also cover independent
component identities within one TypeScript document, shared stylesheet
source locations, contextual scope compatibility, incremental updates,
and component and resource removal.

The fixture is analyzed as source code and is not executed.

The compiled adapter has been included in a successful production
browser bundle with the shared analysis engine and styling adapters.

Complete cross-browser runtime verification remains outstanding.

## Current limitations

The current adapter does not provide:

- Arbitrary TypeScript or Angular expression evaluation.
- Binding-aware class composition helper recognition.
- General TypeScript semantic analysis or import resolution.
- Complete Angular component metadata validation.
- Component selector resolution or resolved component reference targets.
- Runtime component hierarchy or DOM inspection.
- Inline style attribute findings.
- Resolution of dynamic or unsupported encapsulation expressions.
- CSS specificity calculation for legacy deep combinators.
- Distinct scope representations for the two Shadow DOM modes.
- Angular compiler-generated selector or attribute transformations.
- Stylesheet preprocessor compilation.
- Angular build configuration interpretation.
- Complete selector matching or cascade resolution.

The adapter is available through the programmatic API and CLI
within the source workspace.

Angular project analysis is integrated into the interactive
playground, including authored component references and navigation
to their original TypeScript and HTML source locations.
