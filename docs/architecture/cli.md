# Command-line interface

## Overview

The `@deansu/cli` package provides a Node.js command-line interface
for the Deansu analysis engine.

The CLI is responsible for command-line interaction and coordinating
analysis operations while keeping environment-specific concerns separate
from the analysis core.

## Package structure

| File         | Responsibility                                      |
| ------------ | --------------------------------------------------- |
| `src/bin.ts` | Executable entry point and process integration.     |
| `src/cli.ts` | Command handling and analysis index initialization. |

## Usage

Build the workspace:

```shell
pnpm build
```

Display help:

```shell
node packages/cli/dist/bin.js --help
```

Display the current version:

```shell
node packages/cli/dist/bin.js --version
```

The package exposes the `deansu` executable when installed.

## Command handling

The CLI currently supports:

| Command                             | Description           |
| ----------------------------------- | --------------------- |
| `deansu`                            | Displays help.        |
| `deansu help`, `-h`, `--help`       | Displays help.        |
| `deansu version`, `-v`, `--version` | Displays the version. |

The version is read directly from the package manifest.

Unknown commands, unknown options, and unexpected arguments produce
an error message and a usage suggestion.

Invalid arguments are escaped before being included in error messages.

## Process integration

The executable entry point connects command handling to Node.js through:

- Command-line arguments.
- Standard output.
- Standard error.
- Process exit codes.

Command handling receives output functions and version information
through explicit dependency injection.

This allows command behavior to be tested independently of the
Node.js process.

## Exit codes

| Code | Meaning                         |
| ---- | ------------------------------- |
| `0`  | Successful command execution.   |
| `1`  | Invalid command-line arguments. |

The executable sets the process exit code without forcing immediate
process termination.

## Analysis engine integration

Each CLI instance owns an independent document analysis index created
through `createDocumentAnalysisIndex()` from `@deansu/core`.

The CLI does not implement parsing, class discovery, custom property
dependency tracing, or style conflict detection itself.

These capabilities remain the responsibility of the analysis core
and its adapters.

## Current limitations

The CLI does not yet provide:

- Filesystem-based project discovery.
- Automatic document loading or adapter selection.
- Project analysis commands.
- Analysis result formatting or reporting.
- Configuration file loading.

These capabilities will be introduced incrementally.
