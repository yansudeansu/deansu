# @deansu/website

## Unreleased

### Minor Changes

- Introduce dependency-aware preview build selection to avoid
  unnecessary Vercel deployments.

- Document selective workspace and dependency resource acquisition,
  configuration policies and package provenance.
- Document JSON report schema version 3 and indexed style conflict
  candidate references.
- Update programmatic project analysis examples and resource
  resolution documentation.
- Document Angular module-level stylesheet imports.

- Introduce a project configuration guide in Getting started.
- Document Gitignore integration, configurable source discovery,
  programmatic configuration precedence and excluded resource
  diagnostics across the CLI and package documentation.

- Document implicit CSS nesting support and descendant selector
  discovery within Svelte global styling blocks.

- Extend Vue documentation with dynamic attributes, class binding
  certainty, component declarations and potential component references.
- Document component ownership across Vue markup, stylesheets
  and contextual external template findings.

- Extend Angular documentation with view encapsulation, component
  styling scopes, selector boundaries and boundary analysis usage.
- Document contextual Angular stylesheet interpretation across
  shared resources and stylesheet imports.
- Extend shared styling and finding documentation with combinator
  evidence and additional selector boundary kinds.

- Introduce Angular documentation covering the programmatic API,
  template elements and class references, component metadata,
  stylesheet analysis and external resources.
- Extend shared documentation with Angular project integration,
  decoded source mapping and stylesheet component ownership.
- Clarify existing adapter capabilities, limitations and
  development runtime requirements.

- Introduce React JSX and TSX documentation covering the programmatic
  API, markup and class references, component analysis, inline styles
  and external stylesheet references.
- Extend shared programmatic analysis and contract documentation with
  component findings, dynamic attributes and inline style findings.
- Organize documentation source files by package and topic while
  preserving public article routes.

- Extend Vue documentation with styling boundaries, component
  ownership, scope attribute candidates and potential cross-component
  styling relationships.
- Standardize public documentation headings, terminology and
  editorial conventions.
- Improve Markdown table presentation with semantic design tokens,
  responsive cell wrapping and consistent inline code formatting.

- Introduce framework documentation with a Vue single-file component
  analysis guide covering the programmatic API, supported capabilities
  and current limitations.
- Extend documentation syntax highlighting with JavaScript, TypeScript,
  SCSS and Vue markup support.

## 0.2.0

### Minor Changes

- Introduce the public Deansu website with responsive layouts,
  light and dark themes, searchable documentation and release notes.

- Introduce an interactive CSS analysis playground.

  - Edit HTML and multiple CSS files with syntax highlighting.
  - Explore example workspaces or create custom examples.
  - Preview markup and styles in an isolated browser preview.
  - Resolve supported local stylesheet imports.
  - Explore class definitions, references and custom property dependencies.
  - Inspect inferred declaration priorities and potential style conflicts.
  - Navigate analysis findings directly to their source locations.
  - Perform analysis locally without uploading source files.

- Introduce an interactive style dependency graph within the playground.

  - Visualize relationships between documents, classes, custom properties,
    definitions, references and potential conflicts.
  - Explore relationships through zooming, panning and selection.
  - Navigate graph findings directly to their source locations.
  - Use an accessible list alternative to graphical navigation.

- Launch the public website at [deansu.jp](https://deansu.jp).

  - Automatic production deployment from the master branch through Vercel.
  - Preview deployments for development branches.
  - HTTPS and canonical domain redirection.
  - Support for direct navigation to application routes.
  - Distribution of applicable third-party license notices.

### Patch Changes

- Updated dependencies
  - @deansu/adapter-css@0.2.0
  - @deansu/adapter-html@0.2.0
  - @deansu/contracts@0.2.0
  - @deansu/core@0.2.0
  - @deansu/ui@0.2.0
