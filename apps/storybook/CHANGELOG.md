# @deansu/storybook

## Unreleased

### Minor Changes

- Extend cascade inspector fixtures and stories with substituted values and source navigation evidence.

- Document reusable developer workspace components through individual
  component stories and composed workspace examples.
- Extend source editor, cascade inspector and dependency graph
  interaction coverage.
- Document diagram presentation states without introducing a diagram
  rendering dependency.

- Introduce persistent development Storybook and affected pull request
  previews.

  - Reuse CI distributions for publication.
  - Automatically reconcile and remove obsolete previews.
  - Distinguish unreleased distributions through environment-specific
    titles and robots directives.

## 0.2.0

### Minor Changes

- Introduce Storybook as the development and documentation environment
  for the Deansu design system.

  - Interactive documentation of design foundations and UI components.
  - Light and dark theme previews.
  - Component examples and interaction tests.
  - Automated browser testing across Chromium, Firefox and WebKit.
  - Automated publication of Storybook through GitHub Pages.

### Patch Changes

- Updated dependencies
  - @deansu/ui@0.2.0
