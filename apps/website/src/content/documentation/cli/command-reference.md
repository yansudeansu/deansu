---
title: Command reference
description: Explore available CLI commands, options and exit codes.
keywords:
  - CLI
  - commands
  - arguments
  - flags
  - options
  - help
  - version
  - '--help'
  - '--version'
  - '--json'
  - exit codes
  - automation
---

## Available commands

Run the CLI without arguments to display help:

```sh
deansu
```

### Help

```sh
deansu --help
deansu analyze --help
```

### Version

Display the current CLI version:

```sh
deansu --version
```

### Analyze

Analyze a local project directory:

```sh
deansu analyze <directory>
```

The directory is required. Use `.` to analyze your current directory.

```sh
deansu analyze .
```

## Options

### JSON output

The `--json` option produces a structured analysis report instead of
the default human-readable output.

```sh
deansu analyze . --json
```

### Directory names beginning with a hyphen

Use `--` before a directory name that would otherwise be interpreted
as a command-line option.

```sh
deansu analyze -- -project
```

## Project configuration

Discovery and resource acquisition settings are supplied through `deansu.config.json`
in the analyzed directory rather than command-line flags.

See [project configuration](/docs/configuration) for available settings and examples.

## Exit codes

- `0` - Successful command or complete analysis.
- `1` - Invalid command or failed analysis.
- `2` - Partial analysis with recoverable problems.

Potential style conflicts and unresolved custom property references
do not independently cause a nonzero exit code.
