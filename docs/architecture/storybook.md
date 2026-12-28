# Storybook architecture

## Overview

Storybook provides independent development, documentation, and browser-based
testing of the Deansu design system.

It is implemented as the private `@deansu/storybook` workspace application
under `apps/storybook`, using Storybook, Vue, and Vite.

Storybook consumes the shared UI components and design foundations from
`@deansu/ui`. It does not own application-specific business logic or
introduce a separate design system.

## Application structure

```text
apps/storybook/
├── .storybook/
│   ├── main.ts
│   ├── manager.ts
│   ├── preview.ts
│   ├── preview.css
│   └── ThemedDocsContainer.ts
├── stories/
│   ├── welcome/
│   ├── foundations/
│   ├── atoms/
│   ├── molecules/
│   ├── organisms/
│   └── templates/
├── package.json
├── tsconfig.json
├── vite.config.ts
└── vitest.config.ts
```

Storybook resolves the UI package directly from its source files for
component development.

The website continues to consume the built UI package through its public
exports.

React is used by Storybook's documentation infrastructure. Deansu's reusable
components and website remain Vue applications.

## Development

Start Storybook from the repository root:

```sh
pnpm --filter @deansu/storybook dev
```

The development server is available at:

http://localhost:6006/

Storybook loads changes to stories, components, and design tokens during
development.

## Navigation and documentation

The story catalog follows the design system's Atomic Design structure:

- Welcome
- Foundations
  - Colors
  - Typography
  - Dimensions
  - Surfaces
  - Motion
- Atoms
- Molecules
- Organisms
- Templates

The welcome story introduces the design system and provides links to
the Deansu website and GitHub repository.

Foundation stories provide visual representations of the shared design
tokens rather than duplicating their values in documentation.

Motion samples can be activated and reset to compare transition durations
and easing functions. Reduced motion preferences remain respected.

The addon panel is hidden for welcome and foundation stories to provide
more space for documentation and visual examples.

Component stories retain the addon panel for controls, actions,
interaction testing, source inspection, and accessibility results.

## Theme integration

Storybook imports the shared Deansu stylesheet.

The theme toolbar supports three preferences:

- Light
- System
- Dark

The selected preference is applied to the preview document through the
`data-theme` attribute.

System mode follows the operating system preference through the shared
CSS theme definitions.

Primitive color tokens remain consistent across themes, while semantic
colors adapt to the selected color scheme.

The custom themed documentation container synchronizes Storybook Docs
with the selected preview theme and responds to system preference changes.

Component previews and documentation surfaces therefore use the same
resolved color scheme.

The Storybook manager interface retains its own appearance settings
independently of the component preview.

## Component stories

Stories use typed Component Story Format definitions in
`*.stories.ts` files.

Component documentation is generated from component metadata and story
configuration.

Stories should demonstrate applicable properties, variants, states,
slot content, and interaction patterns.

Use the actual shared components and semantic design tokens rather than
reimplementing component behavior within stories.

Story-specific properties may provide example content or control slot
rendering without expanding the public component API.

Interactive examples should preserve model updates and emitted events.

Avoid inline styles. Story-specific presentation belongs in scoped
stylesheets.

## Browser-based testing

Storybook uses Vitest, the Storybook Vitest addon, Playwright, and
headless Chromium.

Install the browser locally:

```sh
pnpm --filter @deansu/storybook exec playwright install chromium
```

Run the story tests:

```sh
pnpm --filter @deansu/storybook test
```

Run selected component tests:

```sh
pnpm --filter @deansu/storybook test UiSearch UiSegmentedControl
```

Watch for changes:

```sh
pnpm --filter @deansu/storybook test:watch
```

The browser test configuration defines two projects:

| Project           | Theme |
| ----------------- | ----- |
| `storybook-light` | Light |
| `storybook-dark`  | Dark  |

Both projects execute the story catalog in a real browser environment.

Automated accessibility violations fail the tests. The Storybook
accessibility addon remains available for manual inspection.

Selected interaction stories use play functions to verify behavior such as:

- Search dialog keyboard interaction and focus restoration.
- Segmented control selection and arrow-key navigation.
- Tooltip pointer and keyboard interaction.
- Dismissal of supplementary UI using Escape.

Browser tests complement the existing jsdom component and website tests.

They do not replace manual visual verification, responsive testing,
assistive technology testing, or full application interaction tests.

Passing automated accessibility checks does not establish complete
WCAG conformance.

## Builds and Turborepo

Build Storybook through Turborepo:

```sh
pnpm exec turbo run build --filter=@deansu/storybook
```

The static distribution is generated in:

```text
apps/storybook/storybook-static/
```

Storybook participates in the shared build, lint, type-checking, and
testing tasks.

Turborepo caches the static distribution and tracks shared licensing
inputs alongside the project configuration.

The production build generates bundled dependency license metadata
through the Storybook Vite configuration. A shared repository script
collects the corresponding license notices.

See [Licensing](./licensing.md).

## Continuous integration and deployment

The CI workflow builds Storybook alongside the other workspace projects.

Storybook CI uses independent jobs for Chromium, Firefox, and WebKit.
Each job installs its assigned browser and runs the configured test
projects for that browser.

Local test execution uses all configured browsers by default.
The `STORYBOOK_BROWSER` environment variable selects an individual
browser when needed.

The Storybook check is required for pull requests targeting
`master` and `develop`.

The GitHub Pages deployment depends on successful repository quality
checks and Storybook browser tests.

The publication workflow reuses static distributions produced by CI
rather than rebuilding Storybook for deployment.

### Deployment environments

| Environment | Source                 | Publication path                          |
| ----------- | ---------------------- | ----------------------------------------- |
| Stable      | `master`               | `/deansu/storybook/`                      |
| Development | `develop`              | `/deansu/storybook-develop/`              |
| Preview     | Affected pull requests | `/deansu/storybook-previews/pr-<number>/` |

All environments are hosted at https://yansudeansu.github.io.

The stable distribution represents the released design system.
Development represents integrated but potentially unreleased changes.

Pull request previews are published for relevant changes to Storybook
or its workspace dependencies. Existing CI validation remains unchanged
when a preview is unnecessary.

Development and pull request distributions include an environment-specific
document title and a `noindex, nofollow` robots directive.

GitHub Pages is public. Robots directives discourage indexing but do
not restrict access. Unreleased distributions must not contain secrets
or confidential content.

### Publication lifecycle

The `Publish Storybook` workflow reconciles distributions on the
generated `gh-pages` branch and deploys them together through GitHub Pages.

The publication workflow runs from the default `develop` branch,
while the stable distribution continues to originate from `master`.

The generated branch is not a development or release branch and must
not be merged into source branches.

Each distribution retains its project license, third-party notices,
and bundled dependency license metadata.

Publication metadata identifies the source revision of each distribution.
Identical distribution content does not require another Pages deployment.

Pull request previews are reconciled after successful CI runs and
removed when the pull request closes or no longer affects Storybook.

If a replacement distribution is unavailable or invalid, the previous
valid distribution is retained.

### Public destinations

- [Stable Storybook](https://yansudeansu.github.io/deansu/storybook/)
- [Development Storybook](https://yansudeansu.github.io/deansu/storybook-develop/)

The root Pages document provides links to the persistent environments
and their license notices.

Storybook welcome content links to the distributed license notices.

The deployment is independent of the public website at `deansu.jp`.

See [Continuous integration](../development/continuous-integration.md)
and the [development and release workflow](../development/release-workflow.md).

## Known limitations

Some Vue component metadata extraction can produce resolution warnings
for TypeScript ESM imports using `.js` specifiers.

These warnings originate from the legacy Vue docgen resolver.
The project retains its existing ESM import conventions rather than
changing component source imports to satisfy the documentation tooling.

Generated documentation should be reviewed when these warnings occur.

The browser test configuration filters a specific Vue compiler warning
related to the `decodeEntities` option. Other warnings and test failures
remain visible.

This workaround should be removed when the upstream issue is resolved:

https://github.com/vitest-dev/vitest/issues/11177

The static build may report large bundle warnings for Storybook
documentation and accessibility tooling.

Storybook does not currently establish automated screenshot comparison
or cross-browser visual regression testing.

## Related architecture

- [Deansu design system](./design-system.md)
- [UI component architecture](./ui.md)
- [Website architecture](./website.md)
- [Licensing](./licensing.md)
