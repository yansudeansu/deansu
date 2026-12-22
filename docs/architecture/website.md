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
│   ├── layouts/
│   │   └── DefaultLayout.vue
│   ├── pages/
│   │   ├── HomePage.vue
│   │   └── NotFoundPage.vue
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

The application entry point creates the Vue application, installs
the router, and mounts the application to its HTML container.

Layouts provide shared document structure and navigation.
Pages provide route-specific content.

Reusable interface components will be introduced through the
dedicated UI package.

## Routing

The website uses Vue Router with browser history.

The router factory accepts an explicit history implementation,
allowing routing behavior to be tested independently of browser history.

| Route           | Page           |
| --------------- | -------------- |
| `/`             | Home page      |
| Unmatched paths | Not-found page |

Both pages are rendered within the default layout.

Production hosting must support single-page application fallback
routing so that direct navigation and page refreshes remain functional.

The not-found page currently represents an application-level route,
rather than a server-generated HTTP 404 response.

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

The initial test suite verifies:

- Named and unmatched routes.
- Independent router instances.
- Shared application layouts.
- Rendered page content and navigation.
- Navigation between pages.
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

HTML validation and component tests establish an initial
accessibility baseline.

Comprehensive keyboard interaction, focus management, contrast,
and browser-based accessibility testing will be introduced as the
design system and interactive tools develop.

## Current limitations

The website scaffold does not yet include:

- Visual identity or design tokens.
- Shared UI components.
- Storybook.
- Interactive analysis tools.
- Analysis engine integration.
- Production hosting configuration.

These capabilities belong to subsequent implementation work.
