# UI component architecture

## Overview

The `@deansu/ui` package provides shared design foundations and reusable
Vue components for Deansu interfaces.

The component library is implemented using Vue 3, strict TypeScript,
Vue single-file components, and CSS custom properties.

It follows Atomic Design principles while remaining independent of
individual applications and their business logic.

The visual foundations are documented in
[Deansu design system](./design-system.md).

## Design principles

- Composition over duplication.
- Native HTML semantics where appropriate.
- Explicit and typed component APIs.
- Consistent styling through shared design tokens.
- Separation of presentation and application behavior.
- Keyboard accessibility and predictable focus management.
- Minimal external dependencies.

Components should solve established interface requirements rather than
anticipate speculative future use cases.

## Package structure

```text
packages/ui/
├── src/
│   ├── atoms/
│   ├── graph/
│   ├── molecules/
│   ├── organisms/
│   ├── templates/
│   ├── styles/
│   ├── index.ts
│   └── library.ts
├── tests/
├── package.json
├── tsconfig.json
├── tsconfig.build.json
├── tsconfig.node.json
├── tsconfig.test.json
└── vite.config.ts
```

The public component and type exports are defined in `src/index.ts`.

The library build entry point imports the shared styling foundation
and re-exports the public component API.

Vue is declared as a peer dependency so consuming applications can
provide their own compatible Vue installation.

## Public API

Consumers import components and their associated types through the
package's public entry point:

```ts
import { UiButton, UiHeading, type UiButtonProps } from '@deansu/ui'
import '@deansu/ui/styles.css'
```

The package exposes the following entry points:

| Entry point             | Responsibility                         |
| ----------------------- | -------------------------------------- |
| `@deansu/ui`            | Components and public TypeScript types |
| `@deansu/ui/editor`     | CodeMirror source editor and types     |
| `@deansu/ui/styles.css` | Shared tokens, themes, and styles      |
| `@deansu/ui/tokens.css` | Design token foundation                |

Consumers should not depend on internal component file paths.

Public component APIs should remain intentional and avoid exposing
implementation details unnecessarily.

The package is currently consumed within the Deansu workspace.

## Atomic Design

Components are organized according to their responsibilities.

### Atoms

Atoms provide foundational interface elements.

Examples include:

- `UiBadge`
- `UiButton`
- `UiHeading`
- `UiIcon`
- `UiIconButton`
- `UiInput`
- `UiLink`
- `UiText`
- `UiTooltip`

Atoms establish consistent semantics, appearance, and foundational
interaction behavior.

### Molecules

Molecules combine related interface elements for a specific purpose.

Examples include:

- `UiCodeBlock`
- `UiCodeEditor`
- `UiDetails`
- `UiDialog`
- `UiFileTabs`
- `UiGraphCanvas`
- `UiGraphControls`
- `UiGraphEdgeLabel`
- `UiGraphList`
- `UiGraphNode`
- `UiLogo`
- `UiSegmentedControl`
- `UiThemeSwitcher`

Molecules may contain their own interaction behavior while remaining
independent of application-specific state.

### Organisms

Organisms provide independently meaningful interface sections.

Examples include:

- `UiDependencyGraph`
- `UiFileExplorer`
- `UiSourceEditor`
- `UiInspectorPanel`
- `UiFindingsExplorer`
- `UiCascadeInspector`
- `UiDiagnosticsPanel`
- `UiFeatureGrid`
- `UiFooter`
- `UiHeader`
- `UiHero`
- `UiSearch`
- `UiSidebar`

Organisms combine foundational components into larger, reusable
interface structures.

### Templates

Templates establish reusable page structures.

Examples include:

- `UiPageLayout`
- `UiSidebarLayout`
- `UiWorkspaceLayout`

Templates are responsible for layout and composition rather than
application-specific content or routing.

### Developer tool composition

The workspace components provide reusable file navigation, source
editing, inspection, diagnostics and relationship visualization.

Applications own workspace state, analysis orchestration and the
translation of analysis findings into presentation contracts.

The source editor is available through the dedicated
`@deansu/ui/editor` entry point, keeping editor dependencies
separate from ordinary UI consumers.

`UiCascadeInspector` supports read-only presentation independently
of an editable workspace.

`UiDiagram` presents rendered diagram images, loading and unavailable
states, and accessible source content. Diagram parsing and rendering
remain the responsibility of the consuming application.

### Dependency direction

Components should depend on components at the same or lower levels
where appropriate.

Higher-level components compose lower-level components.

Foundational components must not depend on application pages or
higher-level application structures.

```text
Application pages and layouts
             │
          Templates
             │
          Organisms
             │
          Molecules
             │
            Atoms
             │
        Design tokens
```

These categories describe responsibilities rather than requiring
every component to pass through every architectural level.

### Source editing

`UiCodeEditor` is exposed through the separate editor entry point so
consumers of the main component library do not need CodeMirror.

`UiFileTabs` manages tab interaction and emits selection, add, rename,
and remove events. Its consumer owns the virtual files, validation, and
destructive action policy.

`UiDialog` provides a reusable native modal dialog for confirmation
and other modal interactions, with keyboard dismissal and focus restoration.

`UiDetails` provides an accessible disclosure pattern for expandable
content.

### Dependency visualization

`UiDependencyGraph` provides a reusable graph organism through the
main component library entry point.

Its consumer supplies typed nodes, edges, and a controlled selection.
The component remains independent of CSS analysis, source documents,
and application-specific navigation.

The graph organism composes:

- `UiGraphCanvas` for spatial navigation and graph interaction.
- `UiGraphControls` for zoom controls.
- `UiGraphNode` for interactive node presentation.
- `UiGraphEdgeLabel` for relationship labels.
- `UiGraphList` for an alternative relationship navigation interface.

The internal `src/graph` modules provide framework-independent layout,
edge routing, viewport transformations, navigation, visibility,
label placement, and relationship indexing.

Graph layout is deterministic and groups nodes into columns.
SVG renders edge geometry, while native HTML controls provide node
interaction and relationship labels within the same coordinate system.

The viewport supports pointer panning, keyboard panning, zoom controls,
and modifier-assisted wheel zooming.

Large graphs use viewport-based rendering to limit the number of
rendered nodes and edges. Selected and keyboard-focused nodes remain
available during viewport changes.

Relationship labels are positioned to avoid overlapping nodes and
other placed labels. Labels that cannot be placed are omitted from
the canvas without removing their underlying relationships.

The list presentation provides paginated node and relationship
navigation without requiring spatial interaction.

Graph and list presentations share selection through the controlled
component model.

## Component conventions

Components use PascalCase filenames and TypeScript identifiers.

Vue template component names and HTML attribute names use kebab-case.

Public properties, variants, and related component types are defined
in associated TypeScript modules and exported where appropriate.

Component APIs use typed properties, events, slots, and model bindings.

Components should expose semantic variants rather than requiring
consumers to reproduce internal styling.

Application-specific composition should remain within the consuming
application.

## Styling

Component styles are defined within Vue single-file components using
scoped CSS and the `deansu.components` cascade layer.

Shared design values are expressed through `--deansu-` CSS custom
properties.

Components favor semantic tokens for colors, typography, interaction
states, and accessibility indicators.

Component-specific custom properties may expose intentional styling
extension points.

Theme-dependent values are resolved through the shared theme definitions.

Components should not need separate implementations for light and
dark themes.

## Application boundaries

The component library does not own:

- Application routing.
- Documentation content.
- Theme preference persistence.
- Project analysis.
- Search indexing or ranking.
- Application-wide state.

For example, `UiSearch` provides the search interface and result
selection behavior.

The consuming application supplies the search results and determines
how a selected result is handled.

Similarly, `UiThemeSwitcher` provides theme selection without directly
modifying document-level theme state or browser storage.

## Accessibility

Accessibility is part of component design rather than a separate
presentation variant.

Components should preserve appropriate native semantics and expose
accessible names, interaction states, and keyboard behavior.

Visible focus indicators must remain available for interactive
elements.

Application-level focus management is responsible for moving focus
to meaningful content when navigation requires it.

### Segmented controls

Segmented controls use native radio inputs within a labelled fieldset.

Native radio behavior provides keyboard navigation and selection
semantics.

Icon-only options retain accessible text labels.

Selected options use a readable semantic foreground color against
their selected surface. Icons can retain the primary accent color
without reducing the contrast of visible labels.

Visual focus indicators are displayed on the corresponding visible
control when its radio input receives keyboard focus.

### Tooltips

Tooltips provide concise supplementary information without adding
an additional keyboard navigation stop.

They support pointer hover and keyboard focus and can be dismissed
using Escape.

Tooltip content must not contain interactive controls or information
required exclusively to operate an interface.

When a tooltip repeats an existing accessible name, it may be treated
as decorative to avoid redundant announcements.

### Search

The search component uses a native modal dialog containing an editable
combobox and a list of matching results.

The trigger derives its accessible name from its visible label.
Keyboard shortcut hints are supplementary and do not replace
the accessible name.

Search interaction supports:

- Opening through a trigger or an enabled keyboard shortcut.
- Keyboard navigation between available results.
- Selection using Enter or pointer interaction.
- Dismissal using Escape or the provided close control.
- Accessible result selection and status information.

Focus remains within the search interaction while the dialog is open.

Dismissal restores focus to the previous interaction target when
available.

Selection emits a result to the consuming application, which determines
the subsequent navigation or application behavior.

Custom interaction patterns should be introduced only when native
controls cannot provide the intended functionality.

### Dependency graphs

Graph nodes use native buttons with accessible names and selection
states. Keyboard navigation supports moving between nodes and
selecting the focused node.

Graph geometry is supplementary to the interactive HTML controls.

The alternative list presentation exposes node names, relationship
types, and relationship directions through native controls and lists.

Selection and relationship types are communicated through text and
semantic interaction states rather than color alone.

The list presentation remains available when spatial graph navigation
or densely connected edge geometry is unsuitable.

### Footer

The footer provides a native footer landmark and optional navigation
and actions slots.

When navigation is supplied, links are grouped within a labelled
navigation landmark. Unused optional regions are omitted.

Application-specific copyright information, links, and appearance
controls are supplied by the consuming application.

## Testing

Component tests are located under `packages/ui/tests`.

The root Vitest configuration provides a dedicated `ui` test project
using jsdom and the Vue Vite plugin.

Tests mount components using Vue's application mounting API and
interact with their rendered DOM.

Tests verify appropriate component behavior, including:

- Default properties and supported variants.
- Rendered semantic elements.
- Accessible names and interaction states.
- Model updates and emitted events.
- Disabled behavior.
- Keyboard interaction.
- Focus management.
- Conditional content and slot rendering.

Mounted applications are unmounted after use to avoid leaking state
between tests.

Run the component tests from the repository root:

```sh
pnpm --filter @deansu/ui test
```

The separate Storybook application complements these tests with
interactive documentation and Chromium-based verification.

Every story is tested in light and dark themes, including automated
accessibility checks. Selected stories exercise additional interactions.

See [Storybook architecture](./storybook.md).

Validate component types and markup:

```sh
pnpm --filter @deansu/ui typecheck
pnpm --filter @deansu/ui lint
```

Build the component library:

```sh
pnpm --filter @deansu/ui build
```

The production build generates the JavaScript library, shared
stylesheet, TypeScript declaration files, and distribution license
notices.

Vue remains external to the library bundle.

See [Licensing](./licensing.md) for distribution requirements.

## Current limitations

Dependency graph layout uses deterministic column placement rather
than force-directed layout. Edge routing is not obstacle-aware.
Edges may cross other edges or nodes.

Viewport culling limits rendered elements but does not eliminate the
cost of constructing and laying out the complete graph.

Minimum zoom limits may prevent particularly large graphs from
fitting entirely within the available viewport.

The component library provides the foundations required by the
current website.

It does not attempt to provide a comprehensive general-purpose
component library.

More specialized components will be introduced as application
requirements emerge.

Tooltip positioning currently does not provide general-purpose viewport
collision detection.

Component tests and HTML validation establish an accessibility baseline
but do not establish complete WCAG conformance.

Storybook provides component documentation and automated browser-based
accessibility verification. Manual visual verification, broader
browser compatibility checks, and assistive technology testing
remain complementary responsibilities.
