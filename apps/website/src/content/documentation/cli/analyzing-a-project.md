---
title: Command-line interface
label: Overview
description: Run CSS analysis against a local project and generate an analysis report.
keywords:
  - CLI
  - analyze
  - scan project
  - scan directory
  - analyze CSS
  - project path
  - JSON output
  - '--json'
  - supported files
  - excluded directories
  - file size limit
  - deansu.config.json
  - project configuration
  - gitignore
  - workspace resources
  - dependency resources
---

Use the `analyze` command to discover CSS relationships and potential
style conflicts within a local project.

## Analyze a directory

Navigate to your project and run:

```sh
deansu analyze .
```

You can also analyze a specific directory:

```sh
deansu analyze ./src
```

If you are running Deansu from a local checkout rather than using an
installed executable, invoke the built CLI directly:

```sh
node /path/to/deansu/packages/cli/dist/bin.js analyze .
```

## Example

Create an HTML file:

```html
<button class="button">Save</button>
```

Then create a CSS file:

```css
:root {
  --brand: #195fa3;
}

.button {
  color: var(--brand);
}
```

Save both files in the same project directory and run an analysis.

Deansu can discover the relationship between the HTML class reference
and the CSS class definition, along with the custom property dependency.

## JSON output

Use the `--json` option to generate a structured report:

```sh
deansu analyze . --json
```

You can save the report to a file:

```sh
deansu analyze . --json > deansu-report.json
```

Analysis reports may contain project paths and source-derived information.
Review them before sharing them with others.

## Supported files

Deansu discovers source files for the following languages and frameworks:

| Language or framework | File extensions |
| --------------------- | --------------- |
| CSS                   | `.css`          |
| HTML                  | `.html`         |
| React                 | `.jsx`, `.tsx`  |
| Vue                   | `.vue`          |
| Angular               | `.ts`           |
| Svelte                | `.svelte`       |

File extensions are matched case-insensitively. Angular components
are identified from their declarations rather than their filenames.

Supported embedded stylesheets, external stylesheets, external
templates and stylesheet imports are analyzed automatically.

HTML stylesheet links are discovered in authored order and resolved
as supported local URLs, without package-name fallback.

Resource relationships retain repeated references, original source
locations, authored media conditions and applicability limitations.

Missing or unsupported stylesheet references appear in project
diagnostics. Authored resolution limitations prevent resource acquisition.

JSON output exposes this relationship evidence. Human-readable reports
summarize resource relationships and include source-located diagnostics.

These findings do not establish runtime stylesheet activity or
definitive contextual cascade winners.

SCSS, Sass and Less files are discovered so unsupported stylesheet
languages can be reported explicitly. Their contents are not
interpreted by a preprocessor.

Common dependency and generated-output directories, including
`node_modules`, `dist`, `build` and `coverage`, are excluded from initial discovery.
Applicable `.gitignore` files are also respected by default.

Files exceeding the default 1 MiB individual file size limit are
skipped with a diagnostic.

## Workspace and dependency resources

Deansu automatically resolves supported resource references
to workspace packages and installed dependencies.

For example, a stylesheet imported from a package can be
analyzed alongside your application's own stylesheets,
including stylesheets exported from generated-output directories.

Only referenced resources are acquired. Deansu does not
recursively scan installed dependencies, install packages
or execute application code.

Package resource acquisition is enabled by default and
can be controlled through project configuration.

## Configure project analysis

Deansu optionally loads `deansu.config.json` from the
directory passed to the analyze command.

Use [project configuration](/docs/configuration) to customize
source inclusion, exclusions, Gitignore filtering, language
selection, individual file size limits and package resource acquisition.

Configuration is optional. Invalid or unsupported configuration
produces an error and a failed analysis result.
