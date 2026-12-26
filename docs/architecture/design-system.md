# Deansu design system

## Purpose

The Deansu design system establishes a consistent visual language for the
website, documentation, interactive analysis tools, and future interface
integrations.

The design system prioritizes readability, accessibility, clarity, and
consistency across light and dark environments.

## Visual identity

Deansu uses a technical and understated visual direction based on cool
neutral colors, deep ink backgrounds, blue accents, and strong typography.

The wordmark uses a neutral foreground color accompanied by a layered
geometric symbol representing the relationship between styles.

The reusable `UiLogo` component provides the wordmark structure while
allowing the consuming application to supply its brand symbol.
The website favicon uses the same symbol in a standalone SVG.

Technology logos should remain distinct from the Deansu brand. They may be
used to identify supported technologies where appropriate.

## Package architecture

Shared design foundations and reusable components live in `@deansu/ui`.

```text
packages/ui/
└── src/
    └── styles/
        ├── index.css
        ├── tokens/
        │   ├── index.css
        │   ├── colors.css
        │   ├── typography.css
        │   ├── spacing.css
        │   ├── sizing.css
        │   ├── border.css
        │   ├── radius.css
        │   ├── elevation.css
        │   ├── motion.css
        │   └── semantic.css
        └── themes/
            ├── colors.css
            └── syntax.css
```

Consumers can import the complete shared stylesheet:

```ts
import '@deansu/ui/styles.css'
```

Consumers that only require the token foundation can import:

```ts
import '@deansu/ui/tokens.css'
```

The shared stylesheet provides design tokens, theme definitions,
and reusable component styles.

Document-level defaults belong to the consuming application.
Component-specific styling belongs within Vue single-file components.

The component library architecture is documented in
[UI component architecture](./ui.md).

## Design tokens

Design tokens are expressed using CSS custom properties with the
`--deansu-` prefix.

The design system distinguishes between primitive and semantic tokens.

### Primitive tokens

Primitive tokens represent foundational design values without assigning
them to a particular interface purpose.

Examples include:

```css
--deansu-color-blue-700
--deansu-space-16
--deansu-font-size-24
--deansu-radius-8
--deansu-duration-200
```

Numeric spacing, sizing, and typography suffixes describe nominal values
at a 16px root font size.

Relative units are preferred for dimensions and typography where
appropriate.

### Semantic tokens

Semantic tokens express the intended purpose of a design value.

Examples include:

```css
--deansu-color-primary
--deansu-color-primary-hover
--deansu-color-on-primary
--deansu-color-background
--deansu-font-size-h1
--deansu-layout-gutter
--deansu-control-height-md
```

Components should favor semantic tokens for shared interface roles,
particularly colors, typography, interaction states, and accessibility
indicators.

Primitive tokens may be used for component-specific dimensions and
spacing when a dedicated semantic role is unnecessary.

Avoid introducing semantic aliases that do not communicate an additional
purpose.

## Cascade layers

Shared styles establish the following cascade layer order:

```css
@layer deansu.tokens, deansu.theme, deansu.components;
```

- `deansu.tokens` contains primitive values and shared semantic aliases.
- `deansu.theme` contains theme-dependent color mappings.
- `deansu.components` contains shared component styling.

Application-specific styles remain under the control of the consuming
application.

Cascade layers should be used to establish predictable styling precedence
without introducing unnecessary selector specificity.

## Color system

The primitive color palette includes white, black, and the following color
families:

- Neutral
- Violet
- Indigo
- Blue
- Cyan
- Teal
- Green
- Lime
- Yellow
- Amber
- Orange
- Red
- Pink

Each color family provides shades ranging from 50 to 950.

The complete palette is available for future interface requirements,
syntax highlighting, diagrams, and data visualization.

### Semantic color roles

| Role        | Color family |
| ----------- | ------------ |
| Primary     | Blue         |
| Secondary   | Neutral      |
| Success     | Green        |
| Information | Cyan         |
| Warning     | Amber        |
| Error       | Red          |

Semantic colors define appropriate foreground, background, hover, active,
and subtle variants.

Application backgrounds, surfaces, text, borders, and focus indicators
have dedicated semantic roles.

Components should not select a primitive color based on its appearance when
an appropriate semantic role already exists.

Prefer existing semantic surface colors over introducing component-specific
colors that duplicate an established visual role.

### Theme direction

Light mode uses cool, near-white backgrounds, dark foregrounds, and blue
interactive accents.

Dark mode uses deep ink backgrounds, lighter foregrounds, and softer blue
interactive accents.

| Role               | Light     | Dark      |
| ------------------ | --------- | --------- |
| Background         | `#f7f9fc` | `#0f141c` |
| Surface            | `#ffffff` | `#181f29` |
| Primary            | `#195fa3` | `#a3cbf9` |
| Text               | `#0f141c` | `#f7f9fc` |
| Primary foreground | `#ffffff` | `#031931` |

Both themes should share the same visual hierarchy, component structure,
and information architecture.

Surface differences should communicate meaningful separation or elevation
rather than introduce unnecessary visual decoration.

## Theme preferences

The design system supports three theme preferences:

- System
- Light
- Dark

Theme-dependent colors use the CSS `light-dark()` function.

The document color scheme follows the operating system by default.
Explicit light and dark preferences override the document color scheme
through the `data-theme` attribute.

The website owns preference persistence and applies the selected theme
to the document root.

Theme selection remains functional when browser storage is unavailable.

Reusable UI components must not directly manage application-level theme
persistence.

The `UiThemeSwitcher` component presents the available theme preferences
through a reusable segmented control.

Icon-only theme options retain accessible text labels and provide
supplementary visual labels through tooltips.

## Typography

The design system uses a system sans-serif font stack for interface text
and headings, and a monospace font stack for source code and technical
values.

Typography uses relative font sizes and unitless line heights.

### Type scale

| Role      | Nominal size |
| --------- | -----------: |
| Display   |         64px |
| Heading 1 |         40px |
| Heading 2 |         32px |
| Heading 3 |         24px |
| Heading 4 |         20px |
| Heading 5 |         18px |
| Heading 6 |         16px |
| Lead      |         18px |
| Body      |         16px |
| Label     |         14px |
| Code      |         14px |
| Caption   |         12px |

Heading levels reflect document structure rather than desired visual size.

Display typography may be used for prominent landing page headings
without changing their semantic heading level.

Primary navigation uses body-sized typography. Labels and supporting
metadata may use smaller typography where readability is maintained.

### Syntax highlighting

Syntax colors are defined independently of the primary brand colors.

| Syntax category | Color family |
| --------------- | ------------ |
| Keyword         | Indigo       |
| Selector        | Violet       |
| Property        | Blue         |
| Function        | Teal         |
| Variable        | Pink         |
| String          | Green        |
| Number          | Amber        |

Plain text, comments, operators, and punctuation use semantic foreground
colors.

Syntax highlighting should preserve readable contrast against the code
background in both themes.

Color should enhance code readability without being the only mechanism
used to communicate meaning.

## Spacing and sizing

The design system uses a shared spacing scale for consistent alignment
and layout rhythm.

Common dimensions such as icon sizes, control heights, border widths,
and radii have semantic aliases.

Spacing should communicate relationships between elements:

- Related elements use smaller gaps.
- Distinct content groups use larger gaps.
- Page sections use consistent vertical separation.
- Interactive controls maintain sufficient clickable areas.

Avoid introducing arbitrary spacing values when a suitable existing token
is available.

## Layout principles

The default content container has a maximum width of 80rem.

Reading-oriented content uses a maximum width of approximately 70
characters.

Horizontal gutters adapt to the available viewport width.

Page layouts should:

- Preserve consistent alignment between navigation and content.
- Adapt naturally to narrow viewports.
- Avoid horizontal document overflow.
- Allow source code to scroll independently when necessary.
- Prioritize content and meaningful interaction over decoration.

The landing page uses a responsive two-column hero that becomes a
single-column layout on narrower screens.

Reusable page and sidebar layouts establish common structural behavior
without prescribing application-specific content.

## Motion

Motion should communicate interaction feedback and meaningful state
changes.

The design system provides shared duration and easing tokens.

Animations should:

- Be brief and purposeful.
- Avoid delaying access to content.
- Avoid distracting continuous movement.
- Respect reduced motion preferences.

Semantic transition durations are reduced to zero when
`prefers-reduced-motion: reduce` is active.

## Interaction feedback

Interactive elements should communicate their available states through
consistent visual treatment.

Relevant states include:

- Default.
- Hover.
- Focus.
- Active.
- Selected.
- Disabled.

Hover and selection treatments should remain visually distinct.

Keyboard focus indicators should remain visible independently of hover
or selection states.

Programmatically focused, non-interactive page headings may omit a
control-style focus outline when used as navigation destinations.

This must not remove focus indicators from interactive elements.

Icon-only controls should provide accessible names independently of
their visual tooltips.

## Accessibility

Accessibility is a foundational design requirement.

Interfaces should:

- Use appropriate native HTML elements and semantic document structure.
- Maintain a logical heading hierarchy.
- Provide accessible names for interactive controls.
- Support keyboard navigation and visible focus indicators.
- Communicate active navigation states through more than color alone.
- Maintain readable foreground and background contrast.
- Preserve usability when text is enlarged.
- Respect user theme and reduced motion preferences.
- Avoid conveying analysis findings through color alone.

Aim for WCAG 2.2 AA accessibility.

Use HTML validation, automated tests, contrast calculations, and manual
browser testing as complementary verification methods.

Passing automated checks alone does not establish full accessibility
conformance.

Component-specific accessibility behavior is documented in
[UI component architecture](./ui.md).

## Website navigation

The website establishes the following primary destinations:

| Route         | Purpose                    |
| ------------- | -------------------------- |
| `/`           | Project introduction       |
| `/docs`       | Documentation              |
| `/playground` | Interactive analysis tools |
| `/changelog`  | Project release notes      |

The shared header displays the Deansu wordmark, documentation search,
primary navigation, and current project version.

The project version is derived from the root package manifest.

The landing page presents a compact cascade report generated from the
Alerts playground example. It uses the same declaration presentation,
syntax colors, and inferred priority labels as the interactive playground.

The homepage report is static analysis, not a runtime observation.

### Documentation layout

Documentation uses a dedicated layout containing documentation
navigation and a readable content area.

The sidebar must only expose meaningful documentation destinations.
Avoid adding links to unavailable pages.

### Search

Documentation search is available through the shared application
header.

A compact search trigger opens a centered modal search interface.

Search presents matching documentation articles together with their
associated descriptions and groups.

Keyboard interaction hints communicate available navigation,
selection, and dismissal actions.

### Playground layout

The playground uses a wider, responsive workspace. The isolated preview
and static analysis panels sit above a unified tabbed source editor.

File tabs support keyboard navigation, inline renaming, and removal.
Destructive actions affecting authored source use a confirmation dialog.
Syntax highlighting and declaration priority treatments remain consistent
across the source editor and analysis panels.

The static analysis panel can expand across the workspace while
preserving the existing editor and preview state.

Dependency visualization uses semantic colors to distinguish graph
roles. Definitions use success colors, references use information
colors, and potential conflicts and cycles use warning colors.

Graph labels and relationship descriptions communicate these roles
independently of color.

Selected nodes and list entries use theme-aware surfaces and borders
without introducing separate light and dark component implementations.

### Changelog layout

Release notes use a version column and a reading-oriented content
column on larger viewports.

Affected packages are represented using reusable badges.

Release information should remain readable without requiring the user
to inspect individual package changelogs.

### Footer

The shared footer provides licensing information, project navigation,
and theme selection.

Copyright and license information, project links, and appearance
controls are presented as distinct groups. Each group maintains
consistent internal alignment and adapts to narrower viewports.

Theme selection remains in the footer to limit visual complexity in
the primary navigation.

Additional footer controls should only be introduced when they serve
an established application requirement.

The application structure is documented in
[Website architecture](./website.md).

## Atomic Design

The component library follows Atomic Design principles.

- Atoms provide foundational interface elements.
- Molecules combine related interface elements for a specific purpose.
- Organisms provide independently meaningful interface sections.
- Templates establish reusable page structures.

Shared components expose typed APIs and remain independent of
website-specific routing, storage, and application state.

Website layouts and pages compose shared components to fulfill
application-specific requirements.

Component boundaries, public APIs, interaction behavior, and testing
are documented in [UI component architecture](./ui.md).

## Storybook

Storybook provides independent development and documentation of the
design system through the private `@deansu/storybook` application.

Foundation stories demonstrate:

- Primitive color palettes and semantic color roles.
- Typography and heading hierarchy.
- Spacing and sizing scales.
- Border widths, radii, and elevation.
- Motion durations and easing functions.

Semantic color examples, component previews, and documentation respond
to the selected system, light, or dark theme.

Component stories document typed properties, variants, slots,
interaction states, and accessibility behavior.

Browser-based accessibility checks run in both explicit themes.
Selected interaction stories also verify keyboard and pointer behavior.

See [Storybook architecture](./storybook.md) for configuration,
development, testing, and deployment details.

## Related milestones

- Issue #17 establishes the visual identity and design foundations.
- Issue #18 establishes the Atomic Design component library.
- Issue #19 introduces Storybook and component testing.
- Issue #20 introduces interactive project analysis.
- Issue #21 introduces interactive style dependency visualization.
