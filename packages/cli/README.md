# @deansu/cli

Command-line interface for the Deansu CSS intelligence toolkit.

## Overview

The CLI analyzes local HTML, CSS, React, Vue, Angular and Svelte
projects. It reports component findings, class relationships,
custom property dependencies, resource relationships, potential
style conflicts, and analysis diagnostics.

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

- Node.js 24.15.0 or later within the 24.x release line, or Node.js 26 or later.
- A built Deansu workspace.

The CLI uses the CSS, HTML, React, Vue, Angular and Svelte
adapters, shared contracts, the core project analyzer, and
Node.js filesystem utilities.

## Current limitations

The CLI supports embedded and external stylesheets, external
templates and stylesheet imports where supported by the
corresponding adapters.

Analysis is static and does not execute application code.
Preprocessor languages, complete CSS Modules resolution and
runtime cascade evaluation are not supported.

Configuration files and configurable discovery exclusions
are not yet available through the CLI.

Analysis reports may contain project paths and source-derived
information. Review reports before sharing them.

## Documentation

- [CLI architecture](https://github.com/yansudeansu/deansu/blob/master/docs/architecture/cli.md)
- [Node.js filesystem integration](https://github.com/yansudeansu/deansu/blob/master/docs/architecture/node.md)
- [Deansu website](https://deansu.jp)
