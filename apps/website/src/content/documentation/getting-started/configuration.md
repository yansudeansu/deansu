---
title: Project configuration
description: Configure source discovery and resource acquisition for your project.
keywords:
  - project configuration
  - deansu.config.json
  - discovery
  - gitignore
  - include
  - exclude
  - languages
  - file size limit
  - workspace resources
  - dependency resources
  - package resolution
---

Deansu can analyze a project without any configuration.
Common dependency and generated-output directories are
excluded automatically, and applicable Gitignore rules
are respected by default.

Use project configuration when you need more control over
source discovery and the acquisition of referenced resources.

The supported filesystem configuration is used by the CLI and
Node.js integration. It provides two optional sections:

- `discovery`: Control initial source document discovery.
- `resources`: Control selective workspace and dependency resource acquisition.

These settings do not establish application entry points,
stylesheet applicability or runtime cascade ordering.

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

| Language                       | Identifier        |
| ------------------------------ | ----------------- |
| CSS                            | `css`             |
| HTML                           | `html`            |
| JavaScript (framework sources) | `javascript`      |
| React JSX                      | `javascriptreact` |
| React TSX                      | `typescriptreact` |
| Vue                            | `vue`             |
| Svelte                         | `svelte`          |
| TypeScript (framework sources) | `typescript`      |
| SCSS                           | `scss`            |
| Sass                           | `sass`            |
| Less                           | `less`            |

Language identifiers control source discovery, not the availability
of independent styling analysis capabilities. JavaScript and TypeScript
sources are discovered to support framework interpretation and authored
module relationships.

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

## Resource acquisition settings

Deansu can resolve supported resource references to files
in workspace packages and installed dependencies.

Resources are acquired when referenced rather than by
recursively scanning dependency or build-output directories.

| Setting        | Default | Purpose                                  |
| -------------- | ------- | ---------------------------------------- |
| `workspace`    | `true`  | Acquire referenced workspace resources.  |
| `dependencies` | `true`  | Acquire referenced dependency resources. |

### Control package resource acquisition

To analyze workspace resources without acquiring resources
from installed dependencies, use:

```json
{
  "resources": {
    "workspace": true,
    "dependencies": false
  }
}
```

Both settings can be disabled independently.

### Resource acquisition and exclusions

Dependency and generated-output directories remain excluded
from initial project discovery.

Referenced package resources, including exported stylesheets
in generated-output directories, can be acquired selectively.

Configured exclusions and individual file size limits
continue to apply to acquired resources.

Applicable Gitignore rules are respected for ordinary
workspace resources. Referenced generated package resources
can be acquired even when their output directories are ignored.

See [resource resolution](/docs/packages/node/resolution)
for supported package references and resolution limitations.

## Configuration diagnostics

Configuration must contain valid JSON with recognized
properties and valid values.

Unsupported configuration properties are rejected. Only the documented discovery
and resource acquisition settings are accepted.

Configuration files are limited to 1 MiB and are never
executed.

Invalid configuration causes project analysis to fail.
Unreadable or oversized Gitignore files produce warnings.

Excluded files are normally skipped without diagnostics.
References to excluded resources can produce warnings
and partial analysis results.

## Programmatic configuration

Applications using the Node.js filesystem integration can
also supply discovery and resource acquisition settings programmatically.

Explicit programmatic options override corresponding
configuration file properties.

See [project discovery](/docs/packages/node/discovery)
for the programmatic API.
