# Vue adapter

## Overview

The `@deansu/adapter-vue` package provides static analysis of Vue
single-file components through the shared framework adapter contracts.

The adapter uses the Vue compiler packages to parse authored source
without executing component scripts, rendering components, or compiling
stylesheets.

See the [adapter architecture](./adapters.md) for shared contracts
and analysis responsibilities.

## Public API

The package exports:

- `createVueAdapter`: creates a Vue framework adapter.
- `vueAdapter`: provides a reusable Vue framework adapter instance.

The adapter identifier is `vue`, and its supported language identifier
is `vue`.

The adapter can be supplied explicitly to the core document analysis
index or invoked directly through its `analyze` method.

## Template analysis

The adapter discovers authored elements and static attributes within
supported Vue templates.

Normalized markup preserves:

- Authored tag names.
- Static attribute names and normalized values.
- Available element namespaces.
- Parent and child element relationships.
- Original source locations.

Component tags participate in the authored markup structure without
requiring component imports to be resolved.

Vue directives are not represented as ordinary static attributes.

External templates and unsupported template languages are reported
as analysis limitations.

## Class references

Static class attributes produce normalized class references.

Class references preserve their decoded class names and original
source locations, including references containing HTML character
references.

Repeated class occurrences retain their individual source locations.

Attribute value source mapping is shared with the HTML adapter
through the `@deansu/adapter-utils` package.

Dynamic class bindings are not evaluated.

## Embedded stylesheets

Embedded style blocks are represented through `EmbeddedStyleBlock`.

Each block preserves:

- Its styling language identifier.
- Its original content location, excluding surrounding style tags.
- Its additional styling scopes.

A style block without an explicit language defaults to CSS.

Explicit language identifiers are normalized without restricting
them to a predefined set of styling languages.

For example, an embedded SCSS block retains the `scss` language
identifier rather than being interpreted as CSS.

The framework adapter discovers stylesheet content but does not
invoke styling adapters or compile preprocessors.

## External stylesheet references

Style blocks with a `src` attribute are represented through
`ExternalStyleReference`.

Each reference preserves:

- The authored resource specifier.
- The explicit styling language identifier, when available.
- The complete reference location.
- The specifier location, excluding surrounding quotation marks.
- Additional styling scopes.

External references remain unresolved.

The adapter does not read referenced files, access network resources,
or infer a styling language from the resource extension.

## Styling scopes

The adapter represents basic styling scope metadata established
by the surrounding Vue component.

Ordinary style blocks are represented as global styles.

Scoped style blocks retain component scope metadata associated
with the original component document.

Style modules are represented with an unknown scope until their
styling semantics can be analyzed reliably.

Scope discovery does not implement Vue scoped selector rewriting,
deep selector matching, or CSS Modules resolution.

## Source locations

All reported source locations refer to the original Vue
single-file component.

Offsets follow the shared UTF-16 source location conventions.

Embedded stylesheet content and attribute values can be extracted
from their original source ranges without reconstructing the
component source.

Future stylesheet orchestration must translate styling adapter
findings back to these original component locations.

## Diagnostics

The adapter reports parser errors and unsupported analysis
conditions through shared analysis diagnostics.

Analysis results distinguish complete, partial, and failed analysis.

A complete result indicates that analysis completed within the
adapter's supported capabilities. It does not imply that dynamic
expressions or runtime styling behavior have been resolved.

## Core integration

The Vue adapter implements the shared framework adapter contract
without introducing Vue parser dependencies into the core engine.

Consumers can explicitly register analyzed Vue documents in the
core document analysis index.

External stylesheet references are retained in immutable analysis
snapshots alongside other framework findings.

Automatic project discovery, embedded stylesheet analysis, and
external stylesheet resolution remain separate responsibilities.

## Validation

Adapter tests cover supported source syntax, markup normalization,
class reference discovery, stylesheet metadata, original source
locations, diagnostics, and failure handling.

The [Vue project fixture](../../tests/fixtures/projects/vue/README.md)
provides cross-document integration coverage using nested components,
static classes, dynamic bindings, embedded CSS and SCSS, and external
stylesheet references.

The fixture is analyzed as source code and is not executed.

## Current limitations

The current adapter does not provide:

- Dynamic class expression analysis.
- Vue scoped selector or deep selector semantics.
- Component import resolution or ownership relationships.
- External template or stylesheet loading.
- Preprocessor compilation or CSS Modules resolution.
- Automatic embedded stylesheet analysis.
- Runtime component or styling inspection.

The adapter is currently available through the programmatic API
within the source workspace.

Vue project analysis is not yet integrated into the CLI or
interactive playground.
