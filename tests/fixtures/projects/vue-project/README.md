# Vue project fixture

A synthetic Vue component with an external template and multiple
stylesheet dependency paths.

## Structure

- `Card.vue`: component with an external template, embedded scoped CSS
  and an external scoped stylesheet.
- `templates/card.html`: external Vue template with static classes,
  authored component markup and a conditional class binding.
- `styles/card.css`: external stylesheet with a local import.
- `styles/shared.css`: stylesheet imported from embedded CSS.
- `styles/tokens.css`: shared stylesheet containing custom properties.

## Analysis coverage

The fixture supports regression testing of:

- Project-level adapter selection.
- External template interpretation using framework semantics.
- Embedded and external stylesheet analysis.
- Transitive stylesheet imports and shared dependencies.
- Original source locations and component ownership.
- Component styling scopes.
- Static analysis without application code execution.

## Current limitations

The fixture does not establish runtime component relationships,
evaluate dynamic class expressions or verify browser cascade behavior.

The script intentionally throws if executed. Analysis must treat it
as source code without executing it.
