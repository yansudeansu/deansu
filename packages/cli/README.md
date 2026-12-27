# @deansu/cli

Command-line interface for the Deansu CSS intelligence toolkit.

## Overview

The CLI analyzes local HTML and CSS projects and reports class
relationships, custom property dependencies, potential style
conflicts, and analysis diagnostics.

## Usage

From a built Deansu source checkout:

```sh
node packages/cli/dist/bin.js analyze ./src
```

Generate structured JSON output:

```sh
node packages/cli/dist/bin.js analyze ./src --json
```

Display available commands:

```sh
node packages/cli/dist/bin.js --help
```

## Public interface

The package exposes the `deansu` command-line executable.

Its supported interface consists of command arguments, options,
analysis reports, diagnostics, and exit codes.

## Requirements

- Node.js 24 or later.
- A built Deansu workspace.

The CLI uses the CSS and HTML adapters, shared contracts,
the core engine, and Node.js filesystem utilities.

## Current limitations

The CLI currently analyzes HTML and CSS files.

Vue project analysis is available through the programmatic API
but is not yet integrated into the CLI.

Analysis reports may contain project paths and source-derived
information. Review reports before sharing them.

## Documentation

- [CLI architecture](https://github.com/yansudeansu/deansu/blob/master/docs/architecture/cli.md)
- [Node.js filesystem integration](https://github.com/yansudeansu/deansu/blob/master/docs/architecture/node.md)
- [Deansu website](https://deansu.jp)
