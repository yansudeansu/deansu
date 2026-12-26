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

Static analysis will distinguish inferred relationships from confirmed runtime behavior.

The shared design system is documented through
[Storybook](https://yansudeansu.github.io/deansu/storybook/).

Further architecture documentation:

- [Adapter architecture](docs/architecture/adapters.md)
- [Vue adapter](docs/architecture/vue-adapter.md)
- [Static cascade analysis](docs/architecture/cascade-analysis.md)
- [Stylesheet resolution](docs/architecture/stylesheet-resolution.md)
- [Shared analysis findings](docs/architecture/analysis-findings.md)
- [Design system](docs/architecture/design-system.md)
- [UI component architecture](docs/architecture/ui.md)
- [Website architecture](docs/architecture/website.md)
- [Storybook](docs/architecture/storybook.md)
- [Licensing](docs/architecture/licensing.md)

## Development

The `develop` branch contains ongoing development and is the default
branch for contributions. The `master` branch contains stable releases.

- [Stable website](https://deansu.jp)
- [Development website](https://dev.deansu.jp) (protected)
- [Development and release workflow](docs/development/release-workflow.md)
- [Documentation style](docs/development/documentation-style.md)

### Prerequisites

- Node.js 24 or later
- pnpm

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

Deansu is currently in early development. The foundational tooling is established, and the analysis engine is under development.

## License

[MIT](LICENSE) © 2026 yansudeansu

Third-party license notices are generated for bundled distributions.
See [Licensing](docs/architecture/licensing.md) for the licensing
policy and distribution requirements.
