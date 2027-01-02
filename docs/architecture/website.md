# Website architecture

## Overview

The public Deansu website is a Vue 3 single-page application built
with Vite and strict TypeScript.

It is implemented as the private `@deansu/website` workspace package
under `apps/website`.

The website is responsible for presenting Deansu's developer tools
without introducing browser-specific concerns into the analysis core.

Reusable interface components are provided by `@deansu/ui`.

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

The output includes the project license, bundled dependency license
metadata, and third-party notices.

See [Licensing](./licensing.md).

The website consumes the built UI package through its public exports.

When developing the packages independently, the UI package must be
built before the website can consume updated components and styles.

## Deployment environments

The public website is hosted on Vercel using the `deansu` project
connected to the `yansudeansu/deansu` GitHub repository.

### Build configuration

The Vercel project uses the repository root as its root directory.
This preserves access to the shared workspace configuration,
internal packages, lockfile, and license generation scripts.

| Setting                 | Value                                                |
| ----------------------- | ---------------------------------------------------- |
| Framework preset        | Vite                                                 |
| Root directory          | Repository root                                      |
| Node.js project setting | 24.x                                                 |
| Package manager         | pnpm, declared in the root package manifest          |
| Install command         | `pnpm install --frozen-lockfile`                     |
| Build command           | `pnpm exec turbo run build --filter=@deansu/website` |
| Output directory        | `apps/website/dist`                                  |
| Production branch       | `master`                                             |

The repository-level `vercel.json` defines the framework, installation
command, build command, output directory, and SPA rewrite.

Turborepo builds the website and its required workspace dependencies
without building the CLI or Storybook.

The website is a static client application and does not require
application-specific secrets or serverless functions.

Vercel provides deployment metadata through the system environment
variables `VERCEL_ENV` and `VERCEL_GIT_COMMIT_REF`.

The website build declares both variables as Turborepo environment
inputs so deployment-specific artifacts have independent cache keys.

Vite exposes only the derived deployment classification to the
browser, rather than the original environment variables.

The production build includes type checking, Vite compilation,
and generation of distribution license notices.

### Routing and static resources

The Vercel rewrite provides an `index.html` fallback for browser
history routes.

Direct navigation and page refreshes must work for documentation,
playground, and changelog routes.

Existing static resources must remain accessible with their original
content rather than being replaced by the application HTML.

### Git integration and quality checks

Vercel creates production deployments from `master` and maintains
the persistent development deployment from `develop`.

Other development branches are evaluated for relevant website changes
before starting a preview build.

The ignored build command in `vercel.json` invokes
`scripts/ignore-website-build.mjs`, which uses the shared
`scripts/affected-previews.mjs` detector.

The detector uses Turborepo's dependency-aware build graph and
explicit shared build inputs.

Preview changes are compared with the previous successful deployment
when available, or with the development branch merge base otherwise.

If affected-project detection cannot complete reliably, Vercel
proceeds with the build rather than incorrectly skipping it.

The generated `gh-pages` branch is excluded from Vercel deployment.

The standalone Turborepo version used before dependency installation
must remain aligned with the workspace toolchain.

The `develop` branch is the default integration branch and has a
dedicated development domain connected to its Vercel preview deployments.

Both protected branches require pull requests, successful Quality
and security and Storybook checks, an up-to-date branch, and resolved
review conversations before merging.

Vercel builds run independently of the GitHub Actions workflow.
Required checks are enforced before merging, but neither check acts
as a separate post-merge Vercel deployment gate.

Production deployment begins when a release pull request reaches
`master`, rather than when a version tag is created.

Storybook is deployed independently through GitHub Pages, with
persistent stable and development environments and affected pull
request previews.

See [Storybook architecture](./storybook.md).

See the [development and release workflow](../development/release-workflow.md).

### Deployment classification

The website distinguishes three deployment environments:

| Classification | Condition                                                                                              |
| -------------- | ------------------------------------------------------------------------------------------------------ |
| Production     | Vercel production environment from `master`                                                            |
| Development    | Vercel preview environment from `develop`, Vercel development environment, or local development server |
| Preview        | Other deployments and builds without recognized deployment metadata                                    |

Only confirmed production deployments are intended to be indexed.

Development and preview deployments display a deployment badge
alongside the project version using the shared UI badge component.

Vite injects a static `noindex, nofollow` robots directive into
non-production HTML.

Local builds without deployment metadata are classified as previews,
even when compiled using Vite's production build mode.

Deployment classification is independent of build optimization and
distribution license generation.

Robots directives are not access control. Vercel deployment
authentication remains enabled for development and preview deployments.

### Domains and DNS

The canonical production address is configured as:

https://deansu.jp

The `www.deansu.jp` domain is configured to redirect permanently
to `deansu.jp` using HTTP status 308.

The default `deansu.vercel.app` address remains available.

The development domain is:

https://dev.deansu.jp

It is connected to the Vercel Preview environment for the `develop`
branch and remains protected through deployment authentication.

Gandi remains responsible for authoritative DNS and email hosting.
Only website-related DNS records are required for Vercel.

The website DNS configuration is:

| Name  | Type  | Value                                  | TTL |
| ----- | ----- | -------------------------------------- | --- |
| `@`   | A     | `216.198.79.1`                         | 300 |
| `www` | CNAME | `d0935c7e3b8ee6e9.vercel-dns-017.com.` | 300 |
| `dev` | CNAME | `d0935c7e3b8ee6e9.vercel-dns-017.com.` | 300 |

These values are specific to the project's Vercel configuration.
Consult the project domain settings before changing DNS records.

Existing Gandi nameservers, MX records, SPF and DMARC policies,
DKIM aliases, mail service records, and webmail aliases must
remain unchanged.

Save a DNS zone backup before modifying website records.

Vercel manages HTTPS certificates for the connected website domains
after successful domain configuration.

### Deployment verification

Before activating the public domains, verify the production
deployment through the default Vercel address.

Verify the following after deployment:

- The expected repository commit is deployed.
- Direct navigation and page refreshes work.
- Documentation, changelog, and playground functionality work.
- Dependency graph selection and source navigation work.
- Static assets and distribution license files remain accessible.
- HTTPS works for production and development domains.
- The deployment indicator matches the deployed environment.
- Non-production HTML contains the expected robots directive.
- Production HTML does not contain the non-production robots directive.
- Unauthenticated access to protected deployments remains restricted.
- The www domain redirects to the canonical address.
- Existing email DNS records remain unchanged.
- Email sending and receiving remain functional.

Preview deployment protection should remain enabled when
performing authenticated preview verification.

### Recovery

If a production deployment introduces a regression, restore a
previous known-good deployment through Vercel when appropriate,
then correct the repository through the normal pull request workflow.

If DNS activation must be reversed, remove only the newly added
website records or restore their previous values.

The Gandi DNS backup provides an additional recovery point.
Avoid restoring the entire zone if unrelated records have changed
since the backup was created.

## Application structure

```text
apps/website/
├── public/
├── src/
│   ├── components/
│   ├── composables/
│   ├── content/
│   ├── layouts/
│   ├── pages/
│   ├── playground/
│   ├── router/
│   ├── App.vue
│   └── main.ts
├── tests/
├── index.html
├── package.json
├── tsconfig.json
├── tsconfig.node.json
├── tsconfig.test.json
├── turbo.json
└── vite.config.ts
```

The application entry point creates the Vue application, imports the
shared styling foundation, installs the router, and mounts the
application to its HTML container.

Application modules have the following responsibilities:

| Directory      | Responsibility                                |
| -------------- | --------------------------------------------- |
| `components/`  | Website-specific interface components         |
| `composables/` | Application-specific reactive behavior        |
| `content/`     | Documentation and release note content        |
| `layouts/`     | Route-specific structural composition         |
| `pages/`       | Route-specific content and presentation       |
| `playground/`  | Virtual workspaces and analysis orchestration |
| `router/`      | Route definitions and navigation behavior     |

Reusable generic interface components belong to `@deansu/ui`
rather than the website.

## Routing

The website uses Vue Router with browser history.

The router factory accepts an explicit history implementation,
allowing routing behavior to be tested independently of browser history.

| Route           | Page                  |
| --------------- | --------------------- |
| `/`             | Home page             |
| `/docs`         | Documentation         |
| `/docs/*`       | Documentation article |
| `/playground`   | Playground            |
| `/changelog`    | Changelog             |
| Unmatched paths | Not-found page        |

All pages are rendered within the default layout.

Documentation routes additionally use the documentation layout.

Documentation article routes are derived from the registered
documentation articles rather than maintaining an independent
route definition for every article.

Production hosting must support single-page application fallback
routing so that direct navigation and page refreshes remain functional.

The not-found page currently represents an application-level route,
rather than a server-generated HTTP 404 response.

### Scroll behavior

Navigation to a different page path resets the document scroll position.

Navigation within the same page path does not unnecessarily reset
the existing scroll position.

Saved scroll positions are respected when available during browser
history navigation.

### Navigation state

Primary navigation identifies the current page or containing
documentation section.

Exact destinations use `aria-current="page"`.

The documentation navigation link may use
`aria-current="location"` when a nested documentation article is active.

Current navigation states are represented through both semantic
attributes and visual styling.

### Focus management

Page navigation should establish a meaningful reading and keyboard
navigation position.

When navigating to a different page, focus moves to the destination
page heading when available, with the main content serving as a
fallback destination.

Programmatic focus destinations do not introduce additional sequential
keyboard navigation stops.

Static headings used as navigation destinations do not require the
same visual focus treatment as interactive controls.

Normal keyboard focus indicators remain available for links, buttons,
inputs, and other interactive elements.

Navigation focus management is distinct from dialog dismissal, which
restores the user's previous interaction context.

## Layouts

### Default layout

The default layout composes the shared page layout, header,
primary navigation, and footer.

It connects application-specific behavior to reusable UI components,
including route navigation, documentation search, and theme selection.

The footer groups copyright and license information, GitHub and
Storybook links, and appearance controls in separate regions.

Production builds link to the distributed project license and third-party
notices. During development, the project license links to the repository.

Storybook is published independently of the website.
See [Storybook architecture](./storybook.md).

### Documentation layout

The documentation layout composes the reusable sidebar layout with
documentation navigation.

The navigation is derived from the available documentation articles
and their associated groups.

The content area renders the selected documentation article.

The documentation layout remains independent of individual article
content.

## Design system

The website consumes shared design tokens, theme definitions, and
reusable components from `@deansu/ui`.

The application entry point imports the shared styling foundation:

```ts
import '@deansu/ui/styles.css'
```

Document-level typography, foreground colors, background colors,
and focus behavior are established at the application level.

Layout-specific and page-specific styling is contained within the
corresponding Vue single-file components using scoped styles.

The website favors semantic design tokens for shared interface roles
rather than referencing primitive color values directly.

The design foundations are documented in
[Deansu design system](./design-system.md).

The reusable component architecture is documented in
[UI component architecture](./ui.md).

## Interactive playground

The playground analyzes HTML, CSS, Vue, React, Angular and Svelte
source files locally in the browser.

It uses a virtual workspace with stable file identities independent
of filenames. Users can create, rename, edit and remove source files.
The workspace starts empty and provides framework-specific Card
examples using the same workspace model as user-created projects.

Workspace drafts remain in memory during application navigation.
Source files are not uploaded or persisted across page reloads.

### Workspace presentation

The playground composes reusable components from the shared UI library:

- `UiWorkspaceLayout` organizes the workspace panels.
- `UiFileExplorer` presents the virtual file tree.
- `UiSourceEditor` provides syntax-highlighted editing and file tabs.
- `UiInspectorPanel` organizes the available inspection views.
- `UiWorkspaceStatusBar` presents workspace and analysis information.

The UI library provides presentation and interaction contracts without
depending on the analysis engine.

Website presentation adapters translate workspace state and analysis
findings into these contracts.

### Analysis orchestration

The playground is an interactive demonstration of Deansu's analysis
capabilities for website visitors, presentations and development
verification. It is not a standalone consumer development environment
or a public integration API.

The playground uses the shared project analyzer with browser-compatible
language adapters loaded on demand.

Source language detection is shared with the CLI through
`@deansu/core`. Ordinary JavaScript and TypeScript documents participate
in framework interpretation and authored module relationship analysis.
This does not establish standalone JavaScript or TypeScript styling
intelligence.

The playground page explicitly supplies the `retained-static-imports`
profile when constructing its analyzer. The analyzer otherwise defaults
to conservative analysis without this assumption.

The independently supplied profile requires a resolved authored
application identity. Existing explicit workspace assumptions retain
their compatibility behavior.

Application discovery does not depend on the profile, selected example
framework or privileged example metadata. Core determines whether
the available relationships support the assumption.

The cascade inspector identifies assumed static import order and
explains that actual runtime order may differ.

Filesystem project configuration is not exposed as a playground
configuration mechanism. Public consumer documentation describes
the CLI and programmatic integration APIs rather than playground
operation.

Local resource resolution operates within the virtual workspace.
Renaming or removing a file does not rewrite authored resource
references. Remote resources are not acquired.

Analysis updates are debounced. Workspace changes immediately
invalidate previous analysis results and their source navigation.
Superseded asynchronous results cannot replace newer workspace state.

### Inspector views

The inspector provides five views:

| View        | Purpose                                                |
| ----------- | ------------------------------------------------------ |
| Preview     | Placeholder for future isolated application rendering  |
| Explorer    | Authored definitions, references and analysis findings |
| Cascade     | Potential declarations and inferred priorities         |
| Diagnostics | Analysis findings requiring attention                  |
| Graph       | Static source and styling relationships                |

Preview is the default view. Live application rendering is tracked
in [#142](https://github.com/yansudeansu/deansu/issues/142).

The playground does not execute authored application code.

Source navigation connects findings to their corresponding files and
authored ranges.

Cascade presentation distinguishes inferred priorities from uncertain
contextual relationships. Cross-document and unsupported relationships
must not be presented as confirmed runtime cascade winners.

Further contextual analysis is tracked in
[#135](https://github.com/yansudeansu/deansu/issues/135).

### Style dependency graph

The graph projection is implemented in
`playground/dependency-graph.ts`.

It represents documents, class and custom property symbols, authored
occurrences, and supported static analysis relationships.

Resolved local resource relationships connect workspace documents.
Class definitions and references connect through shared symbol nodes
rather than creating an edge for every definition-reference pair.

The presentation adapter in `playground/dependency-graph-presentation.ts`
maps analysis-specific nodes and edges to the generic graph contracts
provided by `@deansu/ui`.

`PlaygroundDependencyGraph` composes the reusable graph organism with
source navigation and selected-node relationship details.

Graph and list presentations share selection. Relationship details
are paginated, and selections remain available across analysis updates
while the corresponding node identity exists.

The graph can expand across the workspace without discarding editor
state. Expansion is reset when workspace changes invalidate analysis
or source navigation requires revealing the editor.

The graph represents static findings rather than confirmed runtime
relationships or computed styles.

### Homepage example

The homepage analyzes the HTML Card example through the same browser
analysis pipeline as the playground.

It presents the resulting cascade findings using the shared
`UiCascadeInspector` in read-only mode.

The homepage does not initialize the source editor or maintain a
separate hardcoded cascade report.

The browser analysis adapters are loaded on demand for the example.

### Application icon

The website favicon is a standalone SVG based on the geometric symbol
in `LogoIcon.vue`. Its accent colors adapt to the system color scheme.
It is served from the public directory and linked in the HTML entry point.

The favicon geometry should remain consistent with the brand symbol.

## Documentation content

Public documentation is authored using Markdown.

Markdown content remains separate from the Vue components responsible
for presenting documentation.

Documentation articles provide structured metadata through YAML
frontmatter.

Metadata supports article identification, descriptions, organization,
and search indexing.

Article keywords can describe alternative terminology that users may
search for without requiring the corresponding phrases to appear
in the visible article content.

The documentation content is bundled with the website rather than
retrieved from an external content management system.

### Markdown rendering

The shared website Markdown component renders documentation articles
and release note content.

Markdown rendering is responsible for presenting supported content
through the website's design foundations.

Raw HTML rendering is disabled.

Source code examples use syntax highlighting and dedicated code-block
markup styled through shared design tokens.

Code presentation remains separate from the underlying documentation
source.

### Documentation organization

Documentation is organized into meaningful groups containing available
articles.

Navigation should reflect the current documentation content rather
than expose unavailable or speculative destinations.

The repository architecture documents under `docs/architecture`
describe internal implementation decisions.

Public website documentation describes how developers use and
understand Deansu.

These documentation responsibilities remain separate.

## Documentation search

Documentation search operates locally against the available
documentation articles.

Search uses article metadata and indexed content to identify relevant
documentation destinations.

Keywords and descriptions help connect user terminology with the
corresponding documentation articles.

Search indexing and result ranking belong to the website content
architecture.

The reusable `UiSearch` component is responsible for presenting and
interacting with supplied search results.

The website-specific `DocumentationSearch` component connects these
responsibilities.

```text
Documentation Markdown
          │
    Article metadata
    and content index
          │
   Documentation search
          │
     UiSearch dialog
          │
   Article navigation
```

Search does not require an external search service.

### Search interaction

The search interface is available from the shared application header.

It opens through its trigger or the Control+K and Command+K
keyboard shortcuts.

The search dialog provides keyboard navigation between matching
results and supports selection through Enter or pointer interaction.

Dismissing the dialog restores the previous interaction context.

Selecting an article clears the search and navigates to the
corresponding documentation destination.

Page-level focus management establishes focus at the destination
when navigation occurs.

Search is not responsible for directly managing the destination
page's focus.

## Changelog

The website provides a curated project-level changelog derived from
the root `CHANGELOG.md` file.

The root changelog is the authoritative source of public release notes.
It describes releases in terms of user-facing features and improvements
rather than individual package version changes.

Each release contains:

- A version and descriptive release title.
- An optional introductory overview.
- Feature-oriented sections containing Markdown content.
- Optional affected-package metadata.

The website imports the Markdown as a build input, parses it during
module evaluation, and presents releases in descending version order
while preserving the authored feature order.

Affected-package metadata is presented using reusable design system
badges. Release anchors support direct navigation and accessible
keyboard focus management.

The root changelog is an explicit input to the website build and test
cache configuration.

### Release history

Technical changelogs remain alongside individual packages and
applications under `packages/` and `apps/`.

These changelogs document implementation changes and internal dependency
updates independently of the curated public release history.

GitHub release announcements are derived from the corresponding release
in the root changelog.

Before version 1.0.0, project, package, and application versions are
updated together according to planned release milestones.

From version 1.0.0 onward, releases should become smaller and more
frequent, with version increments determined by Conventional Commit
prefixes and breaking-change declarations.

See the [development and release workflow](../development/release-workflow.md)
for release preparation, publication, and recovery procedures.

Feature sections describe user-facing changes and identify
affected packages where applicable.

Release note content is presented through the shared Markdown
renderer.

Affected packages are represented using reusable badges.

The website should not require manually maintaining a second,
independent copy of package release notes.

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

The reusable `UiThemeSwitcher` component is presented within the
shared footer.

The component emits preference changes rather than directly managing
browser storage or document-level theme state.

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

HTML validation is included in the repository-wide lint workflow.

## Testing

The root Vitest configuration separates tests into three projects:

- `node` runs the analysis engine, adapter, CLI, and integration tests.
- `website` runs Vue application tests in a jsdom environment.
- `ui` runs reusable Vue component tests in a jsdom environment.

The website and UI projects use the Vue Vite plugin to transform
single-file components.

Website tests use Vue's native application mounting API and standard
DOM operations.

Mounted applications are unmounted after use.

The website test suite verifies:

- Named and unmatched routes.
- Independent router instances.
- Shared application layouts.
- Rendered page content and navigation.
- Footer project links and production license links.
- Navigation between pages.
- Active navigation states.
- Documentation article metadata.
- Documentation search and result navigation.
- Markdown content rendering.
- Public changelog parsing, rendering, and release navigation.
- Search dialog interaction and focus behavior.
- Project version information.
- Theme preference restoration and persistence.
- Theme selection through the rendered application.
- Behavior when browser storage is unavailable.
- Application initialization using browser history.
- Virtual workspace operations, local resource resolution, and framework analysis.
- Static cascade, definition, reference, and diagnostic findings.
- Cross-file source navigation and editor state.
- The homepage cascade report generated from the Card example.
- Dependency graph projection, source evidence, and stylesheet participation.
- Representative large dependency graphs and shared symbol relationships.
- Graph selection, relationship pagination, and cross-file source navigation.
- Selection updates and navigation protection during source edits.

Coverage is collected alongside the existing analysis packages.

Consistent browser-like transformation environments prevent
coverage discrepancies caused by mixing server and client
compilation of Vue templates.

Static template content is verified through rendered DOM assertions,
even when it contains no measurable executable statements.

Run website tests from the repository root:

```sh
pnpm --filter @deansu/website test
```

## Accessibility

The default application layout provides semantic header,
navigation, main content, and footer landmarks.

Pages use an appropriate heading hierarchy.

Interactive controls provide accessible names and visible focus
indicators.

Active navigation states are communicated through semantic attributes
and visual styling.

Documentation search supports keyboard interaction and dialog
focus management.

Icon-only theme controls retain accessible labels and provide
visual tooltips.

The shared design system provides theme-aware colors and respects
reduced motion preferences.

HTML validation and automated tests establish an accessibility
baseline.

The shared UI components receive browser-based accessibility checks
in Storybook under both light and dark themes.

Comprehensive website-level accessibility verification, including
complete application flows and assistive technology testing,
remains a separate responsibility.

## Current limitations

The playground supports HTML, CSS, Vue, React, Angular and Svelte
source analysis. Complete framework resource relationships, contextual
cascade analysis and browser computed styles remain future work.

Dependency visualization represents available static analysis findings.
It does not establish runtime dependency resolution, selector matching,
or computed style values.

Only unconditional, unlayered local stylesheet imports are resolved.
Conditional and unsupported selectors or declarations remain inferred
findings; they must not be presented as confirmed runtime behavior.

Live application preview is not yet implemented. Authored application
scripts are not executed, and remote resources are not acquired.

Public documentation will continue to evolve alongside the supported
analysis capabilities.

## Production loading strategy

The website uses route-level lazy loading to keep route-specific dependencies
out of the initial application bundle.

- The application shell and shared navigation are loaded eagerly.
- Page components and the documentation layout are loaded on demand.
- The playground loads its editor and analysis dependencies when visited.
- The homepage loads its analysis example asynchronously without loading the
  playground editor.
- Documentation routes do not require the playground analysis engine.
- Mermaid rendering is loaded on demand for supported Markdown diagrams.

The homepage and playground share the same analysis implementation. The
homepage does not maintain a separate or hardcoded cascade report.

Route-level loading boundaries should be preserved when introducing new
features. Shared application components should avoid eager imports of
route-specific dependencies.

Production builds and browser network inspection are used to verify these
loading boundaries.

## Dependency uncertainty in contextual cascade inspection

The Playground consumes shared Core dependency limitations rather
than deriving stylesheet retention or ordering from framework
identity.

Compilation-dependent stylesheet requests and relevant dynamic
dependencies can prevent established overall declaration priority.
Independently supported stylesheet inclusion and priority
comparisons remain available where justified by the evidence.

Editing, removing or restoring uncertain dependencies updates the
contextual analysis and inspector presentation. Switching between
independent applications does not transfer dependency limitations
between their styling contexts, including when they share components.

Independent regression coverage verifies two authored React application
roots that import a shared component through a local re-export. Nested
stylesheet imports remain available within both selected contexts, while
each application's private stylesheet rules remain excluded from the
other context. Missing static module references and stylesheet-dependent
dynamic module requests retain explicit, application-local limitations.
Selecting an application alone does not establish stylesheet insertion
order.

Independent incremental regression coverage verifies stylesheet ordering
across successive workspace snapshots using the same analyzer. Under the
retained static import assumption, reversing equal-priority stylesheet
imports changes the established declaration priority. Renaming or
removing a referenced stylesheet withdraws unsupported ordering
conclusions and excludes stale stylesheet evidence. Repairing the
reference or restoring the resource re-establishes supported priority
without modifying previously returned analysis snapshots.

Established stylesheet inclusion alone does not resolve equal-priority
declarations when their relative insertion order remains uncertain.
These findings describe static analysis assumptions rather than
runtime-confirmed stylesheet insertion order.
