# @deansu/ui

## Unreleased

### Minor Changes

- Distinguish user-initiated source selection from programmatic navigation and document updates.

- Extend cascade inspection with shared notices, declaration states, substituted values and educational references.
- Expose source selection changes for position-aware editor integrations.

- Introduce reusable developer workspace layouts, file explorers,
  source editors, inspector panels and workspace controls.
- Introduce findings, cascade and diagnostics presentation components
  independently of the analysis engine.
- Extend source editing with framework language support.
- Improve dependency graph layout, routing, navigation and
  relationship presentation.
- Introduce a reusable diagram presentation molecule with source
  fallback and accessible loading states.

- Introduce a reusable collapsible molecule and compose expandable
  details from it.
- Support collapsible sidebar navigation groups with active section
  expansion and preserved navigation state.
- Introduce accessible heading permalinks through a reusable
  heading anchor molecule.
- Support inherited typography through the text atom.

## 0.2.0

### Minor Changes

- Introduce the Deansu visual identity and shared design system.

  - Semantic design tokens for colors, typography, spacing, sizing,
    borders, elevation and motion.
  - Light and dark themes.
  - Reusable Vue components organized according to Atomic Design.
  - Shared navigation, search, typography and layout components.

- Introduce reusable source editing components for developer tools,
  including a syntax-highlighted code editor, file tabs, dialogs
  and expandable details.

- Introduce an interactive dependency graph component without adding
  an external graph library.

  - Deterministic node layout and relationship visualization.
  - Zooming, panning and node selection.
  - Keyboard navigation and an accessible paginated list alternative.
  - Viewport-based rendering for representative large graphs.
