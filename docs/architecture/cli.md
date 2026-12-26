# Command-line interface

## Overview

The `@deansu/cli` package provides a Node.js command-line interface
for the Deansu analysis engine.

The CLI is responsible for command-line interaction, filesystem-based
project discovery, adapter selection, project analysis orchestration,
and reporting.

Environment-specific concerns remain separate from the analysis core.

## Package structure

| File                             | Responsibility                                  |
| -------------------------------- | ----------------------------------------------- |
| `src/bin.ts`                     | Executable entry point and process integration. |
| `src/cli.ts`                     | Command handling and analysis initialization.   |
| `src/analysis-arguments.ts`      | Analysis command argument parsing.              |
| `src/adapters.ts`                | Analysis adapter selection.                     |
| `src/discovery.ts`               | Project traversal and document discovery.       |
| `src/discovery-diagnostic.ts`    | Filesystem diagnostic contracts.                |
| `src/exclusions.ts`              | Default and configurable path exclusions.       |
| `src/source-loader.ts`           | Supported languages and bounded file loading.   |
| `src/project-analysis.ts`        | Project analysis orchestration.                 |
| `src/project-analysis-result.ts` | Project result contracts and summary counts.    |
| `src/project-report.ts`          | Human-readable and JSON report formatting.      |

## Usage

Build the workspace:

```shell
pnpm build
```

Display help and version information:

```shell
node packages/cli/dist/bin.js --help
node packages/cli/dist/bin.js --version
```

Analyze a representative project:

```shell
node packages/cli/dist/bin.js analyze tests/fixtures/projects/dashboard
```

Generate JSON output:

```shell
node packages/cli/dist/bin.js analyze tests/fixtures/projects/editorial --json
```

The package exposes the `deansu` executable when installed.

## Command handling

| Command                             | Description               |
| ----------------------------------- | ------------------------- |
| `deansu`                            | Displays help.            |
| `deansu help`, `-h`, `--help`       | Displays help.            |
| `deansu version`, `-v`, `--version` | Displays the version.     |
| `deansu analyze <directory>`        | Analyzes a local project. |

The version is read directly from the package manifest.

The analysis command requires an explicit project directory.

The `--json` option selects structured JSON output and can appear
before or after the project directory.

```shell
deansu analyze .
deansu analyze ./src --json
deansu analyze --json ./src
```

The `--` delimiter marks subsequent arguments as literal positional
arguments, allowing directory names beginning with a hyphen.

```shell
deansu analyze -- -project
deansu analyze --json -- -project
```

The `analyze --help` and `analyze -h` forms display usage information.

Unknown commands, unknown options, repeated JSON options, missing
directories, and unexpected arguments produce an error message
and a usage suggestion.

## Process integration

The executable entry point connects command handling to Node.js through:

- Command-line arguments.
- Standard output.
- Standard error.
- Process exit codes.

Command handling receives output functions and version information
through explicit dependency injection.

Command execution is asynchronous and the executable waits for its
result before setting the process exit code.

The executable does not force immediate process termination.

### Output streams

Standard output contains help, version information, or a completed
analysis report.

Partial and failed analysis reports are also written to standard
output, preserving structured output for automated consumers.

Invalid invocations and unexpected failures that prevent report
generation are written to standard error.

JSON mode does not produce additional progress messages or
human-readable summaries.

## Exit codes

| Code | Meaning                                               |
| ---- | ----------------------------------------------------- |
| `0`  | Complete analysis or successful help/version command. |
| `1`  | Invalid invocation or failed analysis.                |
| `2`  | Partial analysis with recoverable problems.           |

A project analysis fails when the project root cannot be discovered
or all discovered documents fail analysis.

Discovery warnings and incomplete individual document analyses
produce partial project results unless the project has failed.

An empty, successfully discovered project is considered complete.

Potential style conflicts, potentially unresolved references, and
potential dependency cycles do not independently cause a nonzero
exit code.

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

Project analysis:

1. Discovers supported source documents.
2. Selects an adapter using each document's language identifier.
3. Registers and analyzes documents through the document analysis index.
4. Collects shared analysis findings through the core analysis engine.
5. Collects document and discovery diagnostics.
6. Builds a structured project result and summary.
7. Formats the result for the selected output mode.

The CLI clears previously indexed documents before starting a new
project analysis. This prevents findings from a previous project
from being included in the next report.

Commands using the same CLI instance are intended to execute
sequentially.

Unsupported document languages produce `cli-unsupported-language`
diagnostics. Adapter failures and partial results are preserved
through the existing core analysis contracts.

Failed document analyses do not contribute findings.

The CLI does not implement parsing, class discovery, custom property
dependency tracing, or style conflict detection itself.

These capabilities remain the responsibility of the analysis core
and its adapters.

Shared findings collection is described in
[shared analysis findings](./analysis-findings.md).

The CLI currently reports project-wide findings rather than
element-specific declaration priority or resolved stylesheet
participation.

## Human-readable reporting

Text output summarizes:

- Project analysis status and document counts.
- Diagnostic counts by severity.
- Normalized style rules and embedded stylesheet blocks.
- Class definitions, references, and relationships.
- Custom property definitions, references, dependencies, and cycles.
- Potential style conflicts.

Diagnostic details include source locations when available.

Line and column numbers are displayed using one-based numbering
for human-readable output.

Filesystem diagnostics without source ranges identify the affected
file or directory using its URI.

Control characters and bidirectional formatting controls are
escaped before untrusted values are written to the terminal.

## JSON reporting

The structured JSON report uses a top-level `schemaVersion` field,
currently set to `1`.

The report schema version is independent of the package version.

| Field           | Description                                |
| --------------- | ------------------------------------------ |
| `schemaVersion` | Version of the report structure.           |
| `rootUri`       | URI of the analyzed project root.          |
| `status`        | Complete, partial, or failed analysis.     |
| `documents`     | Per-document metadata and analysis status. |
| `diagnostics`   | Filesystem and analysis diagnostics.       |
| `findings`      | Detailed normalized analysis findings.     |
| `summary`       | Counts derived from the analysis findings. |

The `findings` object contains normalized style rules, embedded
stylesheet block locations, class findings, custom property findings,
and potential style conflicts.

Source positions retain the zero-based line and column numbering
and UTF-16 offsets defined by the shared source contracts.

Original source documents are not duplicated in the report.
Normalized findings still contain source-derived text, including
selectors, declarations, and fallback values, as well as file URIs.

Consumers should handle reports as potentially sensitive project data.

## Evidence and interpretation

Class relationships preserve the original source, inferred, or
runtime evidence reported by the analysis engine.

Source evidence establishes shared source-level class names, not
that a selector matches a particular element at runtime.

Custom property dependencies and potential style conflicts are
inferred findings.

Potentially unresolved references and dependency cycle witnesses
do not establish runtime resolution failures.

Potential style conflicts do not identify a cascade winner.

The CLI does not promote inferred findings into confirmed runtime
facts.

## Current limitations

The CLI does not yet provide:

- Framework adapters beyond CSS and HTML.
- Independent analysis of embedded stylesheets.
- Runtime selector matching or complete cascade resolution.
- Configuration file loading or configurable discovery options
  through command-line arguments.
- Gitignore integration.
- A project-wide memory, document count, or finding count limit.

Discovery is intended for ordinary local projects. Filesystem metadata
checks reduce file-replacement risks but do not constitute a security
sandbox against concurrent malicious modification of the filesystem.

These capabilities and safeguards can be extended incrementally.
