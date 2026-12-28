---
title: Project configuration
description: Configure which source files Deansu discovers and analyzes in your project.
keywords:
  - project configuration
  - deansu.config.json
  - discovery
  - gitignore
  - include
  - exclude
  - languages
  - file size limit
---

Deansu can analyze a project without any configuration.
Common dependency and generated-output directories are
excluded automatically, and applicable Gitignore rules
are respected by default.

Use project configuration when you need more control over
which source files are analyzed.

## Configure your project

Create a `deansu.config.json` file in the directory you
want to analyze.

For example:

```json
{
  "discovery": {
    "include": ["src/**"],
    "exclude": ["**/*.test.ts", "**/*.test.tsx"]
  }
}
```

Run the analysis as usual:

```sh
deansu analyze .
```

Configuration is loaded from the directory being analyzed,
not from its parent directories or nested directories.

## Discovery settings

All configuration properties are optional.

| Setting            | Default      | Purpose                                       |
| ------------------ | ------------ | --------------------------------------------- |
| `respectGitignore` | `true`       | Respect applicable Gitignore rules.           |
| `include`          | Unrestricted | Include matching source files.                |
| `exclude`          | Empty array  | Exclude additional files and directories.     |
| `languages`        | Unrestricted | Restrict selected source languages.           |
| `maxFileBytes`     | 1048576      | Maximum individual source file size in bytes. |

### Include and exclude files

Use project-relative glob patterns to control which files
and directories are considered during discovery.

```json
{
  "discovery": {
    "include": ["src/**", "packages/**"],
    "exclude": ["**/*.test.css", "**/generated/**"]
  }
}
```

Inclusion patterns do not override exclusions.

Built-in exclusions, including dependency directories
and common build-output directories, remain active.

An empty inclusion array selects no source documents.

### Gitignore rules

Deansu respects applicable `.gitignore` files, including
nested ignore files and applicable ancestor rules.

To disable Gitignore filtering, use:

```json
{
  "discovery": {
    "respectGitignore": false
  }
}
```

Built-in and configured exclusions remain active.

Configured glob patterns and Gitignore rules use different
matching conventions.

See [path exclusions](/docs/packages/node/exclusions) for
matching behavior and Gitignore limitations.

### Select source languages

Use language identifiers to restrict discovery to specific
source languages.

```json
{
  "discovery": {
    "languages": ["css", "html", "vue"]
  }
}
```

The CLI recognizes the following language identifiers:

| Language   | Identifier        |
| ---------- | ----------------- |
| CSS        | `css`             |
| HTML       | `html`            |
| React JSX  | `javascriptreact` |
| React TSX  | `typescriptreact` |
| Vue        | `vue`             |
| Svelte     | `svelte`          |
| TypeScript | `typescript`      |
| SCSS       | `scss`            |
| Sass       | `sass`            |
| Less       | `less`            |

Selecting a language does not enable additional analysis
capabilities. SCSS, Sass and Less are currently discovered
but are not interpreted by a preprocessor.

An empty language array selects no source documents.

### Configure file size limits

The default maximum individual source file size is 1 MiB.

To increase the limit to 2 MiB:

```json
{
  "discovery": {
    "maxFileBytes": 2097152
  }
}
```

The value must be a positive safe integer.
Files exceeding the configured limit are skipped with
a diagnostic.

## Configuration diagnostics

Configuration must contain valid JSON with recognized
properties and valid values.

Configuration files are limited to 1 MiB and are never
executed.

Invalid configuration causes project analysis to fail.
Unreadable or oversized Gitignore files produce warnings.

Excluded files are normally skipped without diagnostics.
References to excluded resources can produce warnings
and partial analysis results.

## Programmatic configuration

Applications using the Node.js filesystem integration can
also supply discovery settings programmatically.

Explicit programmatic options override corresponding
configuration file properties.

See [project discovery](/docs/packages/node/discovery)
for the programmatic API.
