# Vue fixture

A synthetic service status dashboard composed of Vue single-file components.

## Structure

- `App.vue`: root component, global stylesheet reference and scoped CSS.
- `components/StatusCard.vue`: nested component, static classes, conditional
  class binding and scoped CSS.
- `components/StatusBadge.vue`: conditional class binding, embedded SCSS and
  an external SCSS reference.
- `styles/theme.css`: shared class definitions and custom properties.
- `styles/tokens.scss`: external preprocessor stylesheet.

## Analysis coverage

The fixture supports regression testing of:

- Vue single-file component parsing.
- Authored template structure and static class references.
- Original source locations.
- Embedded stylesheet content ranges and language identifiers.
- Unresolved external stylesheet references.
- Basic global and component scope metadata.
- Shared framework adapter contracts and core indexing.

Dynamic class expressions, scoped selector semantics, component relationship
analysis and SCSS interpretation are reserved for subsequent features.

Stylesheet references do not imply automatic resource loading or compilation.
The fixture is analyzed as source code and is not executed as an application.
