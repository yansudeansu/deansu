---
title: Investigating style conflicts
label: Style conflicts
description: Find competing CSS declarations and understand potential style overrides.
keywords:
  - CSS not working
  - styles not applying
  - overridden styles
  - cascade
  - specificity
  - selector priority
  - conflicting declarations
  - strikethrough
  - crossed out CSS
  - '!important'
  - DevTools
  - computed styles
  - cascade layers
---

Have you ever changed a CSS declaration only to discover that it has
no visible effect?

Deansu helps you investigate declarations that could compete with
one another across your stylesheets.

## Example

Consider the following element:

```html
<button class="button primary">Save</button>
```

A declaration in `button.css` sets the text color:

```css
.button {
  color: #64748b;
}
```

Another declaration in `theme.css` sets a different color:

```css
.button.primary {
  color: #195fa3;
}
```

Both selectors can match the button and affect the same property.

With equal cascade origin, importance and layer, `.button.primary`
wins because it has higher specificity.

## Find competing declarations

Analyze your project:

```sh
deansu analyze . --json
```

Potential style conflict findings can provide information about:

- The competing selectors and declarations.
- Their overlapping CSS properties.
- Their source locations.
- Comparisons of selector specificity and declaration importance.

Use this information to locate and investigate the declarations
rather than searching through every stylesheet manually.

## Investigate potential component style overrides

When a component has associated styling resources, declarations
from other stylesheets can potentially compete with its styles.

The programmatic API can identify potential conflicts between
associated component styling and external styling candidates.

External candidates are styles outside the component's
associated styling interpretations. They are not necessarily
located in a different source document.

The results retain the competing declarations, original
conflict evidence and available scope compatibility.

Shared themes and global styles can intentionally override
component styles. An external candidate does not necessarily
indicate an unintended override.

See [analysis results and diagnostics](/docs/programmatic/results)
for programmatic component relationship queries.

## Stylesheet order

Declarations may be distributed across multiple stylesheets.

Consider an entry stylesheet named `index.css`:

```css
@import './tokens.css';
@import './components.css';
@import './overrides.css';
```

The order of these imports determines the order in which the
imported declarations participate in the cascade.

The CSS adapter extracts stylesheet import targets, modifiers
and source locations without loading external resources.

The core engine can resolve supported local imports against
a supplied collection of source documents, starting from
an explicit entry stylesheet.

Import resolution preserves authored order and repeated imports.

It can also identify problems such as:

- Missing local stylesheets.
- Circular stylesheet imports.
- Unsupported import modifiers.
- Imports appearing after rules that prevent them from being valid.

The currently supported resolution model is limited to
unconditional, unlayered local imports.

External resources are not fetched. Conditional and layered
imports are not treated as unconditional stylesheet content.

A document may be available for source analysis without
participating in the resolved stylesheet order.

Discovering a declaration in a source document therefore
does not establish that the declaration applies to an element.

## Declaration priority

The Deansu core analysis engine can rank supported declarations
for an element represented in source code.

For supported cascade contexts, declaration ranking considers:

- Declaration importance (`!important`).
- Inline precedence where contextual inline styles are available.
- The specificity of matching selectors.
- Established stylesheet and declaration order.

When multiple selectors in a selector list match an element,
the highest matching specificity is used.

The leading declaration represents an inferred result,
not a confirmed computed browser value.

## Partial overrides

Consider an element matching the following rule.

```css
.notice {
  margin: 8px;
  margin-left: 12px;
}
```

The later declaration supplies the left margin. The original
shorthand continues to supply the top, right and bottom margins.

An override for a single longhand is insufficient evidence
to mark the entire shorthand as ineffective.

When investigating a potential conflict, check the affected
property and the remaining contributions of each declaration.

## Conditional declarations

Declarations involving conditions such as media queries or
interactive states such as `:hover` may apply under different
circumstances.

Deansu distinguishes conditional candidates from unconditional
declarations rather than assuming their conditions are satisfied.

## Inheritance

The core engine can investigate color inheritance through
an element's ancestor hierarchy.

This helps identify where a color may originate when the element
does not establish its own color.

This analysis is currently limited to supported color inheritance
scenarios and does not resolve every inherited CSS property.

## Current limitations

Some declarations cannot be reliably ranked using the
currently supported static analysis model.

These include unsupported selector patterns, unresolved cascade
layer order, unsupported nesting and styling boundaries, and
certain shorthand declarations.

Unsupported candidates are kept separate rather than silently
treated as lower-priority declarations.

## Confirm the cause

Not every potential conflict is an unintended override.

Check whether the relevant stylesheets are loaded, whether both
selectors match the element, and whether their conditions and
cascade layers are applicable.

Browser developer tools can help you confirm which declaration
actually applies to the rendered element.

Use the [interactive playground](/playground) to inspect
supported declaration priority, source locations and remaining
analysis limitations.

Verify runtime-dependent results against the rendered application
when the available source evidence is insufficient.
