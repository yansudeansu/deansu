---
title: Analyzing a project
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

## Try a simple example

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

## Which files are analyzed?

Deansu currently discovers `.html` and `.css` files.

Common dependency and generated-output directories, including
`node_modules`, `dist`, `build` and `coverage`, are excluded by default.
Files exceeding the current 1 MiB individual file size limit are skipped
with a diagnostic.
