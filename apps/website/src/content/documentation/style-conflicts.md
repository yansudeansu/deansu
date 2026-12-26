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

## Understand stylesheet order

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

## Understand declaration priority

The Deansu core analysis engine can rank supported declarations
for an element represented in source code.

For supported cascade contexts, declaration ranking considers:

- Declaration importance (`!important`).
- The specificity of matching selectors.
- Stylesheet and declaration order.

When multiple selectors in a selector list match an element,
the highest matching specificity is used.

The leading declaration represents an inferred result,
not a confirmed computed browser value.

## Understand conditional declarations

Declarations involving conditions such as media queries or
interactive states such as `:hover` may apply under different
circumstances.

Deansu distinguishes conditional candidates from unconditional
declarations rather than assuming their conditions are satisfied.

## Understand inheritance

The core engine can investigate color inheritance through
an element's ancestor hierarchy.

This helps identify where a color may originate when the element
does not establish its own color.

This analysis is currently limited to supported color inheritance
scenarios and does not resolve every inherited CSS property.

## Understand analysis limitations

Some declarations cannot be reliably ranked using the
currently supported static analysis model.

These include unsupported selector patterns, cascade layers,
nesting, scoped styles and certain shorthand declarations.

Unsupported candidates are kept separate rather than silently
treated as lower-priority declarations.

## Confirm the cause

Not every potential conflict is an unintended override.

Check whether the relevant stylesheets are loaded, whether both
selectors match the element, and whether their conditions and
cascade layers are applicable.

Browser developer tools can help you confirm which declaration
actually applies to the rendered element.

Deansu currently identifies potential conflicts and provides
supporting evidence. Complete cascade resolution and explanations
of confirmed runtime overrides are planned capabilities.
