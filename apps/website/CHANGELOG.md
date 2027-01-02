# @deansu/website

## Unreleased

### Tests

- Verify incremental stylesheet priority after import reordering,
  stylesheet renaming, reference repair, deletion and restoration.
  Preserve previous analysis snapshots and unresolved equal-priority
  ties when only stylesheet inclusion is established (#159).

- Verify independent application contexts with a shared re-exported
  component, nested stylesheet imports, private stylesheet isolation
  and explicit missing and dynamic dependency limitations (#158).

### Added

- Discover authored Angular and Svelte application entries in ordinary script documents without relying on filenames.

### Minor Changes

- Preserve contextual cascade uncertainty for compilation-dependent and dynamic stylesheet dependencies, including independent application contexts and recovery after source edits.

- Discover authored React and Vue application entries in ordinary Playground workspaces independently of example metadata and stylesheet ordering profiles.
- Use shared script analysis for framework interpretation across
  JavaScript, TypeScript, JSX and TSX playground documents.
- Supply retained static import assumptions independently of
  authored application discovery and example metadata.
- Explain assumed stylesheet ordering and distinguish it from
  actual runtime cascade behavior.
- Preserve framework-specific contextual findings and analysis-aware Angular language presentation.

- Discover authored standalone HTML application entries in user-created workspaces.
- Establish application context through deliberate source inspection while preserving it during editor navigation.
- Reconcile deliberate application entry selection during pending analysis and release discovered selections that lose authored entry evidence.
- Keep application context, inspector scope and explicit stylesheet profiles independent.
- Discover distinct HTML-hosted applications and multiple authored bootstrap operations within the same script.
- Disambiguate application identities through deliberate source inspection without selecting ambiguous applications automatically.
- Preserve application identity selection across valid document and folder renames, and release selections that lose current authored evidence.
- Reuse unchanged document analyses when switching application identities while updating contextual stylesheet associations independently.
- Disambiguate hosted applications through supporting authored HTML script references while preserving genuine ambiguity.
- Reject obsolete application selections when different authored operations occupy previously selected source coordinates.

- Use shared contextual cascade analysis for supported playground workspaces.
- Support active-file inspection and source-position-aware element selection.
- Present declaration priority, supported value substitutions and original definition navigation.
- Extend the HTML, React, Vue, Angular and Svelte playground examples.

- Present authored Angular component references in the playground
  Explorer and Graph through shared project findings.
- Support navigation to original inline and external template
  component reference locations.
- Document Angular component reference discovery, contextual
  ownership and shared analysis contract semantics.

- Rebuild the playground around reusable developer workspace components.
- Support local HTML, CSS, Vue, React, Angular and Svelte source analysis.
- Introduce framework-specific Card examples, editable virtual files
  and workspace state retained during application navigation.
- Present Explorer, Cascade, Diagnostics and Graph inspector views
  with cross-file source navigation.
- Replace the HTML-only preview with a shared placeholder for future
  multi-framework rendering.
- Reuse the playground analysis and cascade presentation on the homepage.
- Support lazy, theme-aware Mermaid diagrams in Markdown content.
- Extend changelog headings with accessible, release-specific permalinks.
- Focus public documentation on CLI and programmatic integration
  capabilities.
- Document authored application discovery, composed framework
  interpretation and independent contextual stylesheet assumptions.
- Distinguish framework script source recognition from standalone
  JavaScript and TypeScript styling intelligence.
- Support reviewed supplemental license notices in production builds.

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
