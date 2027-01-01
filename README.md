# Deansu

**Understand your styles. Know their origins. Change with confidence.**

Deansu is an open-source, cross-framework CSS intelligence toolkit designed to help developers understand, navigate, and maintain complex styling systems.

## Vision

Modern applications use increasingly complex styling systems. Styles are distributed across components, stylesheets, preprocessors, utility classes, and design tokens, making it difficult to understand how they interact.

Deansu aims to make these relationships visible, traceable, and understandable.

## Planned capabilities

- **Style tracing** - Understand where styles originate.
- **Reference discovery** - Find where selectors, classes, and variables are used.
- **Conflict detection** - Identify potential overrides and styling conflicts.
- **Style leakage detection** - Discover potentially unintended styling effects.
- **Dependency visualization** - Explore relationships between styles and components.
- **Impact analysis** - Understand what might be affected by a style change.
- **Cross-framework support** - Work across different frameworks and styling technologies.

## Architecture

Deansu is designed around a framework-independent analysis core, with extensible adapters for different frameworks and styling technologies.

Static analysis distinguishes inferred relationships from confirmed runtime behavior.

The shared design system is documented through
[Storybook](https://yansudeansu.github.io/deansu/storybook/).

Further architecture documentation:

- [Shared contracts](docs/architecture/contracts.md)
- [Unified style analysis model](docs/architecture/style-model.md)
- [Adapter architecture](docs/architecture/adapters.md)
- [Adapter utilities](docs/architecture/adapter-utils.md)
- [Project analysis](docs/architecture/project-analysis.md)
- [Node.js filesystem integration](docs/architecture/node.md)
- [React adapter](docs/architecture/react-adapter.md)
- [Vue adapter](docs/architecture/vue-adapter.md)
- [Svelte adapter](docs/architecture/svelte-adapter.md)
- [Angular adapter](docs/architecture/angular-adapter.md)
- [Static cascade analysis](docs/architecture/cascade-analysis.md)
- [Stylesheet resolution](docs/architecture/stylesheet-resolution.md)
- [Shared analysis findings](docs/architecture/analysis-findings.md)
- [Design system](docs/architecture/design-system.md)
- [UI component architecture](docs/architecture/ui.md)
- [Website architecture](docs/architecture/website.md)
- [Storybook](docs/architecture/storybook.md)
- [Licensing](docs/architecture/licensing.md)

## Packages

| Package                                                       | Responsibility                           |
| ------------------------------------------------------------- | ---------------------------------------- |
| [@deansu/contracts](packages/contracts/README.md)             | Shared analysis contracts.               |
| [@deansu/core](packages/core/README.md)                       | Framework-independent analysis engine.   |
| [@deansu/node](packages/node/README.md)                       | Node.js filesystem integration.          |
| [@deansu/adapter-utils](packages/adapter-utils/README.md)     | Shared adapter utilities.                |
| [@deansu/adapter-css](packages/adapter-css/README.md)         | CSS analysis.                            |
| [@deansu/adapter-html](packages/adapter-html/README.md)       | HTML analysis.                           |
| [@deansu/adapter-vue](packages/adapter-vue/README.md)         | Vue component analysis.                  |
| [@deansu/adapter-react](packages/adapter-react/README.md)     | React JSX and TSX analysis.              |
| [@deansu/adapter-svelte](packages/adapter-svelte/README.md)   | Svelte component analysis.               |
| [@deansu/adapter-angular](packages/adapter-angular/README.md) | Angular component and template analysis. |
| [@deansu/cli](packages/cli/README.md)                         | Command-line interface.                  |
| [@deansu/ui](packages/ui/README.md)                           | Shared design system and components.     |

## Development

The `develop` branch contains ongoing development and is the default
branch for contributions. The `master` branch contains stable releases.

- [Stable website](https://deansu.jp)
- [Development website](https://dev.deansu.jp) (protected)
- [Stable Storybook](https://yansudeansu.github.io/deansu/storybook/)
- [Development Storybook](https://yansudeansu.github.io/deansu/storybook-develop/)
- [Development and release workflow](docs/development/release-workflow.md)
- [Continuous integration](docs/development/continuous-integration.md)
- [Documentation style](docs/development/documentation-style.md)

### Prerequisites

- Node.js 24.15.0 or later within the 24.x release series.
- pnpm 12.30.1.

### Getting started

```sh
git clone https://github.com/yansudeansu/deansu.git
cd deansu
pnpm install
```

### Design system development

Start the interactive component catalog:

```sh
pnpm --filter @deansu/storybook dev
```

Install Chromium and run the browser-based component tests:

```sh
pnpm --filter @deansu/storybook exec playwright install chromium
pnpm --filter @deansu/storybook test
```

### Technology stack

- TypeScript
- pnpm workspaces
- Turborepo
- Vue
- Vite
- Storybook
- Vitest
- Playwright
- ESLint
- Prettier
- Changesets

## Project status

Deansu is in active development.

The analysis engine supports authored HTML, CSS, React, Vue,
Angular and Svelte source analysis through framework and styling
adapters.

The interactive playground provides source editing, contextual
cascade inspection, diagnostics and relationship exploration.

Supported analysis is static. Runtime component hierarchy,
stylesheet participation and computed styles may require
additional evidence.

## License

[MIT](LICENSE) © 2026 yansudeansu

Third-party license notices are generated for bundled distributions.
See [Licensing](docs/architecture/licensing.md) for the licensing
policy and distribution requirements.
