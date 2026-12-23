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
