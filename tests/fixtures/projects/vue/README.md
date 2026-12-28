# Vue fixture

A synthetic service status dashboard composed of Vue single-file components.

## Structure

- `App.vue`: root component, global stylesheet reference, scoped CSS,
  functional styling boundaries and synthetic scope attribute selectors.
- `components/StatusCard.vue`: nested component, static classes, conditional
  class binding and scoped CSS.
- `components/StatusBadge.vue`: conditional class binding, embedded SCSS and
  an external SCSS reference.
- `styles/theme.css`: shared class definitions and custom properties.
- `styles/tokens.scss`: external preprocessor stylesheet.

## Analysis coverage

The fixture supports regression testing of:

- Vue single-file component parsing.
- Authored template structure and dynamic attribute bindings.
- Static and possible class references.
- Object-based and conditional class bindings.
- Authored component declarations and potential component references.
- Component ownership across markup, class findings and stylesheets.
- Original source locations.
- Embedded stylesheet content ranges and language identifiers.
- Unresolved external stylesheet references.
- Global and component scope metadata.
- Deep, global and slotted styling boundaries.
- Class definitions within supported selector arguments.
- Potential component and slot scope attribute candidates.
- Potential cross-component styling relationships.
- Contextual styling boundary collection through shared project analysis.
- Component class relationship queries with inferred boundary evidence.
- Embedded source location mapping.
- Shared framework adapter contracts and core indexing.

Boundary integration tests explicitly connect framework discovery,
CSS analysis, source location mapping, boundary interpretation and
class indexing.

Scope attribute selectors are synthetic examples rather than verified
compiler-generated identifiers.

Cross-component relationships are inferred from authored class
occurrences and known component owners. They do not establish
runtime selector matches, component hierarchy or slot relationships.

The fixture exercises recognizable class binding expressions
without resolving component state or executing expressions.

SCSS blocks and references preserve language and ownership metadata
without interpreting preprocessor semantics.

This fixture exercises framework discovery, standalone styling
boundary interpretation and contextual component class relationships
through shared project analysis.

The separate [Vue project fixture](../vue-project/README.md) exercises
shared project orchestration, contextual external templates,
embedded and external stylesheets, and transitive imports.

Stylesheet references do not imply automatic resource loading or compilation.
The fixture is analyzed as source code and is not executed as an application.
