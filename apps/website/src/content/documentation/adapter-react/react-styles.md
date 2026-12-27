---
title: 'React style analysis'
label: 'Style analysis'
description: 'Discover authored inline style properties, literal values and unresolved style expressions.'
keywords:
  - 'React'
  - 'inline styles'
  - 'inlineStyles'
  - 'style properties'
  - 'static values'
  - 'dynamic expressions'
  - 'component ownership'
  - 'source locations'
---

The React adapter discovers authored inline styles without
evaluating JavaScript expressions or computing runtime styles.

Inline style findings are available through `result.inlineStyles`.

## Inline styles

React elements can contain inline styles through the `style`
attribute.

For example:

```jsx
<article
  className="card"
  style={{
    color: 'green',
    padding: 16,
    opacity: available ? 1 : 0.5,
  }}
/>
```

Deansu discovers the authored properties `color`, `padding`
and `opacity`.

The values of `color` and `padding` are static, while the
conditional value of `opacity` remains unresolved.

Each inline style finding preserves its original source location,
associated element and available component ownership.

## Static and unresolved values

The adapter distinguishes supported literal property values
from expressions that require further evaluation.

| Property                              | Available analysis         |
| ------------------------------------- | -------------------------- |
| `color: 'green'`                      | Static string value.       |
| `padding: 16`                         | Static numeric value.      |
| `marginTop: -8`                       | Static numeric value.      |
| `display: visible ? 'block' : 'none'` | Unresolved property value. |
| `color: theme.primary`                | Unresolved property value. |
| `...baseStyles`                       | Unresolved object member.  |
| `[property]: value`                   | Unresolved object member.  |

Supported literal values include strings, finite numbers,
booleans and null.

Template literals without substitutions can also produce
static string values.

Property names and values retain their authored representation.
Numeric values are not converted into CSS units.

Static values describe authored source information rather than
validated CSS property values.

## Dynamic style expressions

An inline style can reference an expression instead of an
authored object:

```jsx
<article style={cardStyles} />
```

The adapter preserves `cardStyles` as an unresolved expression
with its original source location.

Object spreads and computed property names also remain
unresolved.

The adapter does not evaluate variables, function calls or
object composition to determine effective inline styles.

Entries retain their authored order without resolving
overrides or declaration priority.

## Source locations and component ownership

Inline style findings preserve the source location of the
style attribute and its associated JSX element.

Discovered properties retain separate property and value
locations where available.

Unresolved expressions preserve their authored expression text
and original source locations.

Inline style findings can retain the location of their
authored component owner.

See [React component analysis](/docs/frameworks/react/components)
for component ownership and
[analysis results and diagnostics](/docs/programmatic/results)
for source position conventions.

## Project analysis

The shared project analyzer collects inline style findings
alongside markup and stylesheet analysis results.

Inline style discovery does not establish computed styles,
CSS cascade results or runtime declaration priority.

External stylesheet discovery is documented separately in
[external resources](/docs/frameworks/react/resources).

See the [normalized styling model](/docs/packages/contracts/styling)
for shared styling contracts and
[programmatic project analysis](/docs/programmatic/projects)
for cross-document analysis.
