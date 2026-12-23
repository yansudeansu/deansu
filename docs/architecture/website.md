# Website architecture

## Overview

The public Deansu website is a Vue 3 single-page application built
with Vite and strict TypeScript.

It is implemented as the private `@deansu/website` workspace package
under `apps/website`.

The website is responsible for presenting Deansu's developer tools
without introducing browser-specific concerns into the analysis core.

## Development

From the repository root, start the development server:

```sh
pnpm --filter @deansu/website dev
```

Build the production application:

```sh
pnpm --filter @deansu/website build
```

Preview the production build locally:

```sh
pnpm --filter @deansu/website preview
```

The production build is generated in `apps/website/dist`.

## Application structure

```text
apps/website/
├── src/
│   ├── composables/
│   │   └── use-theme-preference.ts
│   ├── layouts/
│   │   └── DefaultLayout.vue
│   ├── pages/
│   │   ├── DocumentationPage.vue
│   │   ├── HomePage.vue
│   │   ├── NotFoundPage.vue
│   │   └── SandboxPage.vue
│   ├── router/
│   │   └── index.ts
│   ├── App.vue
│   └── main.ts
├── tests/
├── index.html
├── package.json
├── tsconfig.json
├── tsconfig.node.json
├── tsconfig.test.json
└── vite.config.ts
```

The application entry point creates the Vue application, imports the
shared styling foundation, installs the router, and mounts the
application to its HTML container.

Layouts provide shared document structure and navigation.

Pages provide route-specific content.

Composables encapsulate application-specific reactive behavior.

Reusable interface components will be introduced through the dedicated
UI package.

## Routing

The website uses Vue Router with browser history.

The router factory accepts an explicit history implementation,
allowing routing behavior to be tested independently of browser history.

| Route           | Page           |
| --------------- | -------------- |
| `/`             | Home page      |
| `/docs`         | Documentation  |
| `/sandbox`      | Sandbox        |
| Unmatched paths | Not-found page |

All pages are rendered within the default layout.

The documentation and sandbox routes currently provide introductory
content and establish entry points for their future functionality.

Production hosting must support single-page application fallback
routing so that direct navigation and page refreshes remain functional.

The not-found page currently represents an application-level route,
rather than a server-generated HTTP 404 response.

## Design system

The website consumes shared design tokens and theme definitions from
the `@deansu/ui` workspace package.

The application entry point imports the shared styling foundation:

```ts
import '@deansu/ui/styles.css'
```

Document-level typography, foreground colors, background colors,
and focus indicators are established in `App.vue`.

Layout-specific and page-specific styling is contained within the
corresponding Vue single-file components using scoped styles.

The website favors semantic design tokens for shared interface roles
rather than referencing primitive color values directly.

The design system is documented in [Design system](./design-system.md).

## Theme preferences

The website supports three theme preferences:

- System
- Light
- Dark

Theme definitions belong to the shared UI package.

The website manages its own theme preference through
`use-theme-preference.ts`.

The composable restores the stored preference, applies the selected
theme to the document root, and persists preference changes using
browser local storage.

System mode follows the operating system through CSS.

The theme remains functional when browser storage is unavailable.

The current native theme selector is a temporary interface that will
be replaced by a reusable component during component library development.

## Project version

The shared application header displays the project version from the
root package manifest.

The version is resolved at build time and reflects the corresponding
repository version.

No separate hardcoded website version label is maintained.

## TypeScript

The website extends the shared strict TypeScript configuration.

Browser-facing source files include DOM type declarations.
Vite configuration files use a separate Node.js configuration.

Vue single-file components are checked using `vue-tsc`.

Production builds include type checking before Vite generates
the application bundle.

## Markup and component conventions

Components use PascalCase filenames and TypeScript identifiers.

Vue template component names and HTML attribute names use kebab-case.

HTML validation is configured centrally using HTML-validate and its
Vue plugin. The recommended validation presets are enabled.

DOCTYPE declarations use lowercase, and HTML void elements use
self-closing syntax for compatibility with Prettier.

ESLint enforces Vue development conventions, while Prettier handles
source formatting.

HTML validation is included in the repository-wide lint command
and therefore runs as part of continuous integration.

## Testing

The root Vitest configuration separates tests into two projects:

- `node` runs the analysis engine, adapter, CLI, and integration tests.
- `website` runs Vue application tests in a jsdom environment.

The website project uses the Vue Vite plugin to transform
single-file components.

Tests use Vue's native application mounting API and standard DOM
operations. Mounted applications are unmounted after use.

The website test suite verifies:

- Named and unmatched routes.
- Independent router instances.
- Shared application layouts.
- Rendered page content and navigation.
- Navigation between pages.
- Active navigation states.
- Project version information.
- Theme preference restoration and persistence.
- Theme selection through the rendered application.
- Behavior when browser storage is unavailable.
- Application initialization using browser history.

Coverage is collected alongside the existing analysis packages.

Consistent browser-like transformation environments prevent
coverage discrepancies caused by mixing server and client
compilation of Vue templates.

Static template content is verified through rendered DOM assertions,
even when it contains no measurable executable statements.

## Accessibility

The default application layout provides semantic header,
navigation, and main content landmarks.

Pages use an appropriate heading hierarchy.

Interactive controls provide accessible names and visible focus
indicators.

Active navigation states are communicated through semantic attributes
and visual styling.

The shared design system provides theme-aware colors and respects
reduced motion preferences.

HTML validation and component tests establish an initial
accessibility baseline.

Comprehensive keyboard interaction, focus management, contrast,
and browser-based accessibility testing will continue as the
component library and interactive tools develop.

## Current limitations

The website establishes the visual identity, shared design foundations,
theme preferences, and primary navigation.

It does not yet include:

- A reusable Atomic Design component library.
- Storybook.
- Complete public documentation.
- Interactive analysis tools.
- Analysis engine integration with the browser.
- Production hosting configuration.

The homepage dependency preview is a static illustration of existing
analysis capabilities rather than live analysis output.

These limitations will be addressed through subsequent implementation work.
