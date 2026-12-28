---
title: Finding class usages
label: Class usages
description: Discover where CSS classes are defined and referenced before changing or removing them.
keywords:
  - CSS classes
  - class names
  - class references
  - class definitions
  - find usages
  - unused classes
  - unused CSS
  - rename class
  - remove class
  - refactoring
  - selectors
---

CSS classes are often defined in one file and referenced throughout
a project. Deansu helps you discover those relationships.

## Example

Consider a class defined in `button.css`:

```css
.button {
  padding: 8px 16px;
}
```

The class may be referenced in `index.html`:

```html
<button class="button">Save</button>
```

It may also appear in another document, such as `settings.html`:

```html
<button class="button">Update settings</button>
```

Analyze the directory containing these files:

```sh
deansu analyze .
```

## Investigate a class

Generate a detailed analysis report:

```sh
deansu analyze . --json
```

Look for the class definitions, references and relationships associated
with the class name you want to investigate.

These findings help you locate relevant stylesheets and source
documents before changing or renaming a class.

## Framework class references

The programmatic API also supports class discovery in
React JSX and TSX, Vue single-file components, Angular templates
and Svelte components.

For example, a React element can contain a conditional class
expression:

```jsx
<article className={available ? 'available' : 'unavailable'} />
```

The React adapter discovers `available` and `unavailable`
as possible class references.

An Angular template can contain a conditional class binding:

```html
<article [ngClass]="available ? 'available' : 'unavailable'"></article>
```

The Angular adapter also discovers `available` and `unavailable`
as possible class references.

Class references can represent different levels of available
source information:

| Kind         | Meaning                                                 |
| ------------ | ------------------------------------------------------- |
| `static`     | A statically known class name.                          |
| `possible`   | A class name that may occur depending on an expression. |
| `unresolved` | An expression whose class names are not established.    |

Static class references do not establish that an element
is rendered at runtime.

Unresolved expressions can remain relevant when investigating
whether a class is unused.

See [React elements and class references](/docs/frameworks/react/elements)
[Vue template analysis](/docs/frameworks/vue/templates),
[Angular elements and class references](/docs/frameworks/angular/elements),
and [Svelte template analysis](/docs/frameworks/svelte/templates)
for framework-specific discovery behavior.

React, Vue, Angular and Svelte analysis are available through the CLI
and programmatic API, but not yet through the interactive playground.

## Dynamic class expressions

Deansu can discover class names within supported string expressions,
including string concatenation and template literal substitutions.

For example:

```jsx
<div className={'card-' + 'active'} />
<div className={`card ${variant} active`} />
<div className={`card-${variant}`} />
```

| Expression                     | Available findings                                                             |
| ------------------------------ | ------------------------------------------------------------------------------ |
| `'card-' + 'active'`           | Static reference to `card-active`.                                             |
| `` `card ${variant} active` `` | Static references to `card` and `active`, and unresolved expression `variant`. |
| `` `card-${variant}` ``        | Unresolved expression `variant`, without an inferred class name.               |

Unknown values do not establish class token boundaries.
Deansu preserves known class names where they can be identified
independently of unresolved values.

### Framework support

| Expression pattern             | React          | Vue            | Angular    | Svelte     |
| ------------------------------ | -------------- | -------------- | ---------- | ---------- |
| String literals                | Supported      | Supported      | Supported  | Supported  |
| Static template literals       | Supported      | Supported      | Supported  | Supported  |
| Template literal substitutions | Partial        | Partial        | Partial    | Partial    |
| String concatenation           | Partial        | Partial        | Partial    | Partial    |
| Conditional expressions        | Supported      | Supported      | Supported  | Supported  |
| Logical expressions            | Supported      | Supported      | Supported  | Supported  |
| Class arrays                   | Not applicable | Supported      | Supported  | Supported  |
| Class objects                  | Not applicable | Supported      | Supported  | Supported  |
| Individual class toggles       | Not applicable | Not applicable | Supported  | Supported  |
| Composition helper calls       | Unresolved     | Unresolved     | Unresolved | Unresolved |

Partial support preserves recognizable class names and unresolved
expressions where possible.

Not applicable indicates that the expression is not a native class
composition mechanism in the corresponding binding context.

Supported patterns remain subject to framework-specific binding rules.
For example, Angular collection expressions are supported in class
and ngClass bindings.

Calls to helpers such as clsx and classnames remain unresolved.
Deansu does not infer helper behavior from function names.

## Investigate classes across components

When investigating framework projects through the programmatic
API, you can examine which components contain authored class
references and which styling resources are associated with them.

A class definition can originate in an associated stylesheet,
a shared stylesheet or another component's styling resources.

Matching class names alone do not establish that a definition
can style a particular component.

Component class relationships include available styling scope
information and relevant selector boundary evidence.

Use this information to distinguish potential relationships
from restricted relationships and those whose compatibility
remains uncertain.

See [analysis results and diagnostics](/docs/programmatic/results)
for programmatic component relationship queries.

## Current limitations

An absence of discovered references does not necessarily mean a class
is unused.

Classes may be added dynamically, generated by a framework or referenced
in files outside the analyzed directory.

Treat class relationships as a starting point for investigating the
impact of a change.
