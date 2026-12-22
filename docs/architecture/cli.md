# Command-line interface

## Overview

The `@deansu/cli` package provides a Node.js command-line interface
for the Deansu analysis engine.

The CLI is responsible for command-line interaction, filesystem-based
project discovery, and coordinating analysis operations while keeping
environment-specific concerns separate from the analysis core.

## Package structure

| File                          | Responsibility                                  |
| ----------------------------- | ----------------------------------------------- |
| `src/bin.ts`                  | Executable entry point and process integration. |
| `src/cli.ts`                  | Command handling and analysis initialization.   |
| `src/discovery.ts`            | Project traversal and document discovery.       |
| `src/discovery-diagnostic.ts` | Filesystem diagnostic contracts.                |
| `src/exclusions.ts`           | Default and configurable path exclusions.       |
| `src/source-loader.ts`        | Supported languages and bounded file loading.   |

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

## Project discovery

The internal `discoverProject()` function discovers source documents
within a local project directory.

Relative project paths are resolved against the current working
directory.

Discovery returns the project root URI, discovered source documents,
and filesystem diagnostics.

Supported file extensions are:

| Extension | Language identifier |
| --------- | ------------------- |
| `.css`    | `css`               |
| `.html`   | `html`              |

Extension matching is case-insensitive.

Documents are loaded as UTF-8 text and represented using the shared
`SourceDocument` contract. File URIs are constructed using Node.js
URL utilities.

Directory entries are processed sequentially in deterministic,
depth-first filename order.

### Configuration

Discovery supports two optional settings:

| Setting        | Default         | Description                         |
| -------------- | --------------- | ----------------------------------- |
| `exclusions`   | Empty array     | Additional path exclusion patterns. |
| `maxFileBytes` | 1,048,576 bytes | Maximum size of an individual file. |

The maximum file size must be a positive safe integer.

These settings are currently available through the internal discovery
API and are not yet exposed as command-line options.

### Default exclusions

The following directory names are excluded at any depth:

- `node_modules`
- `.git`
- `.hg`
- `.svn`
- `dist`
- `build`
- `out`
- `coverage`
- `.turbo`
- `.cache`
- `.next`
- `.nuxt`
- `.output`
- `storybook-static`

Additional exclusion patterns are evaluated against project-relative
paths using forward slashes and native Node.js glob matching.

For example:

```typescript
{
  exclusions: ['**/*.test.css', 'examples/**', '**/generated/**'],
  maxFileBytes: 2 * 1024 * 1024,
}
```

Custom exclusions extend the default exclusions rather than replacing
them.

Patterns ending in `/**` also match their corresponding directory
roots, allowing excluded subtrees to be skipped before traversal.

Non-excluded hidden directories remain eligible for discovery.
Wildcard matching follows the native Node.js glob behavior.

Gitignore-style negation and re-inclusion are not supported.

### File loading

Only regular files with supported extensions are loaded.

Symbolic links and other non-regular filesystem entries are skipped.
Symbolic links are also rejected as project roots.

Before reading a file, the loader checks its filesystem metadata.
It validates the opened file handle against the original file identity
and checks its size.

Content is read in bounded chunks, enforcing the configured byte
limit even if the file grows after its size has been checked.

File handles are closed after loading, including when reading fails.

### Discovery diagnostics

Filesystem problems are represented as analysis diagnostics with an
additional URI identifying the affected file or directory.

| Code                       | Meaning                                   |
| -------------------------- | ----------------------------------------- |
| `cli-not-directory`        | The path is not a regular directory.      |
| `cli-unreadable-directory` | The directory could not be read.          |
| `cli-not-regular-file`     | The source path is not a regular file.    |
| `cli-file-changed`         | The opened file identity or type changed. |
| `cli-file-too-large`       | The file exceeds the configured limit.    |
| `cli-unreadable-file`      | The source file could not be read.        |

Invalid or unreadable project roots produce error diagnostics.

Recoverable problems affecting individual files or subdirectories
produce warning diagnostics and do not prevent discovery from
continuing.

Unsupported file types and excluded paths are skipped without
diagnostics.

## Analysis engine integration

Each CLI instance owns an independent document analysis index created
through `createDocumentAnalysisIndex()` from `@deansu/core`.

Filesystem discovery is implemented entirely within the CLI package.

The analysis core remains independent of Node.js and the filesystem.
Discovered source documents can be supplied to the analysis engine
without exposing filesystem implementation details.

The CLI does not implement parsing, class discovery, custom property
dependency tracing, or style conflict detection itself.

These capabilities remain the responsibility of the analysis core
and its adapters.

## Current limitations

The CLI does not yet provide:

- Project analysis commands.
- Automatic document analysis or adapter selection.
- Analysis result formatting or reporting.
- Configuration file loading.
- Gitignore integration.
- A project-wide memory or document count limit.

Discovery is intended for ordinary local projects. Filesystem metadata
checks reduce file-replacement risks but do not constitute a security
sandbox against concurrent malicious modification of the filesystem.

These capabilities and safeguards can be extended incrementally.
