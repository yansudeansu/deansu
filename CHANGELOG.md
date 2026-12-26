# Changelog

## v0.2.0 — Developer tools

Deansu evolves from a framework-independent analysis engine into an
interactive developer toolkit for exploring and understanding CSS.

This release introduces a command-line interface, a shared design system,
an interactive playground, style dependency visualization and the public
Deansu website.

### Command-line interface

Analyze local HTML and CSS projects directly from your terminal.

- Automatic discovery of supported source files.
- Filesystem exclusions and discovery diagnostics.
- Class, custom property and potential style conflict analysis.
- Human-readable and structured JSON reports.
- Exit codes distinguishing complete, partial and failed analysis.

Affected packages: `@deansu/cli`, `@deansu/core`

### Interactive CSS playground

Explore and understand CSS in an interactive workspace.

- Syntax-highlighted HTML and CSS editing.
- Multiple stylesheet files and reusable example workspaces.
- Isolated markup and style previews.
- Local stylesheet import resolution.
- Class and custom property exploration.
- Inferred declaration priorities and potential style conflicts.
- Navigation from analysis findings to source locations.
- Local analysis without uploading source files.

Affected packages: `@deansu/website`, `@deansu/ui`, `@deansu/core`,
`@deansu/adapter-css`

### Style dependency graph

Explore relationships between documents, classes, custom properties,
definitions, references and potential style conflicts.

- Interactive zooming, panning and node selection.
- Navigation from graph findings to source locations.
- Keyboard navigation and an accessible list alternative.
- Deterministic layouts and viewport-based rendering for larger graphs.

Affected packages: `@deansu/website`, `@deansu/ui`

### Analysis engine improvements

Extend the shared analysis engine to support richer developer tools.

- Selector pattern contracts and supported selector matching.
- Stylesheet import extraction and local dependency resolution.
- Inferred declaration ranking based on importance, specificity
  and source order.
- Color inheritance tracing.
- Shared analysis findings for consistent reporting across tools.

Analysis remains static and does not attempt to reproduce the complete
browser CSS cascade or computed style model.

Affected packages: `@deansu/contracts`, `@deansu/core`, `@deansu/adapter-css`

### Design system

Introduce a consistent visual identity and reusable component foundation
for Deansu applications.

- Semantic design tokens and light and dark themes.
- Vue components organized according to Atomic Design.
- Reusable navigation, layout, editing and visualization components.
- Interactive component documentation through Storybook.
- Automated browser testing across Chromium, Firefox and WebKit.

Affected packages: `@deansu/ui`, `@deansu/storybook`

### Public website

Deansu is now available at [deansu.jp](https://deansu.jp).

- Responsive layouts with light and dark themes.
- Searchable documentation and CLI reference.
- Interactive developer tools and release history.
- Automatic production deployment through Vercel.
- Public design system documentation through
  [Storybook](https://yansudeansu.github.io/deansu/storybook/).

Affected packages: `@deansu/website`, `@deansu/storybook`

## v0.1.0 — Analysis engine

Initial release of the framework-independent Deansu analysis engine.

Includes shared source and style contracts, HTML and CSS analysis,
selector specificity, class discovery, custom property dependency
tracing, potential style conflict detection, and incremental
document indexing.

### Analysis foundation

The initial release establishes the shared foundation for
framework-independent style analysis and future developer tools.

Affected packages: `@deansu/adapter-css`, `@deansu/adapter-html`,
`@deansu/contracts`, `@deansu/core`
