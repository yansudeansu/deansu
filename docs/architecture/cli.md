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
| `src/discovery.ts`               | Shared filesystem discovery integration.        |
| `src/discovery-diagnostic.ts`    | Filesystem diagnostic compatibility.            |
| `src/source-language.ts`         | CLI-specific source language selection.         |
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

A project analysis fails when the project root cannot be discovered,
project configuration is invalid, or all discovered documents fail analysis.

Discovery warnings, incomplete analyses and unresolved project
resources can produce partial project results unless the project
has failed.

An empty, successfully discovered project is considered complete.

Potential style conflicts, potentially unresolved references, and
potential dependency cycles do not independently cause a nonzero
exit code.

## Project discovery

The CLI delegates filesystem acquisition to `@deansu/node`.

Its internal discovery wrapper supplies the CLI-specific language
selector and preserves existing filesystem diagnostic codes.

Discovered file extensions are:

| Extension | Language identifier |
| --------- | ------------------- |
| `.css`    | `css`               |
| `.html`   | `html`              |
| `.jsx`    | `javascriptreact`   |
| `.tsx`    | `typescriptreact`   |
| `.ts`     | `typescript`        |
| `.vue`    | `vue`               |
| `.svelte` | `svelte`            |
| `.scss`   | `scss`              |
| `.sass`   | `sass`              |
| `.less`   | `less`              |

TypeScript documents are passed to the Angular adapter, which
identifies Angular components from their authored declarations.

SCSS, Sass and Less are discovered to preserve their language
identifiers and distinguish unsupported resources from missing
resources. These languages do not have registered styling adapters.

Extension matching is case-insensitive.

The CLI uses Core's shared extension detection with native filesystem
path semantics. JavaScript and TypeScript sources participate in
composed framework interpretation, authored application discovery
and supported module relationship analysis.

Source recognition does not establish standalone JavaScript or
TypeScript styling intelligence.

The CLI automatically loads `deansu.config.json` from the requested
project root and respects applicable `.gitignore` files by default.

Project configuration controls Gitignore handling, source inclusion
and exclusion patterns, language selection, individual file size
limits and selective workspace and dependency resource acquisition.

The Node.js integration loads the configuration using Core's shared
declarative parser. Filesystem configuration does not establish
application identities or contextual stylesheet assumptions.

These settings are configured through the project configuration file
rather than additional command-line options.

Filesystem diagnostics returned by the Node.js package are translated
from the `node-` code prefix to the existing `cli-` prefix.
Their diagnostic source is translated to `cli`.

See [Node.js filesystem integration](./node.md) for traversal,
exclusions, bounded file loading, and diagnostic behavior.

## Analysis engine integration

The CLI delegates project analysis to the
[shared project analyzer](./project-analysis.md) in `@deansu/core`.

The adapter registry contains the CSS, HTML, React, Vue, Angular
and Svelte adapters. Contextual styling adapter selection supplies
framework-specific CSS selector argument grammars for Vue and Svelte.

Project analysis:

1. Discovers source documents through `@deansu/node`.
2. Registers discovered documents in a source document index
   and preserves the discovery exclusion policy.
3. Creates a shared project analyzer with the adapter registry,
   document provider and local filesystem resource resolver.
4. Analyzes documents and supported embedded stylesheets,
   external templates, external stylesheets and stylesheet imports.
5. Collects effective findings, contextual findings, resource
   relationships, component styling boundaries and diagnostics.
6. Builds CLI document metadata and summary counts.
7. Formats the result for the selected output mode.

Each project analysis uses an independent document provider and
project analyzer. Findings from previous invocations are not retained.

Resource resolution operates on the discovered document snapshot.
The CLI does not acquire remote resources, execute application code
or load framework build configurations.

Unsupported document languages produce
`core-unsupported-project-language` diagnostics. Unsupported
stylesheet resources are distinguished from excluded, missing,
incompatible and unavailable resources.

Excluded resource references produce warning diagnostics and can
result in partial analysis. Excluded files that are not referenced
are skipped without diagnostics.

Failed analyses do not contribute findings.

The CLI does not implement parsing, class discovery, custom property
dependency tracing or style conflict detection itself.

These capabilities remain the responsibility of the analysis core
and its adapters.

Shared findings collection is described in
[shared analysis findings](./analysis-findings.md).

## Human-readable reporting

Text output summarizes:

- Project analysis status and document counts.
- Diagnostic counts by severity.
- Normalized style rules and embedded stylesheet blocks.
- Component declarations and references.
- Class definitions, static, possible and unresolved references,
  and relationships.
- Resource resolution outcomes and contextual template interpretations.
- Custom property definitions, references, dependencies and cycles.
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
currently set to `2`.

The report schema version is independent of the package version.

| Field                      | Description                                        |
| -------------------------- | -------------------------------------------------- |
| `schemaVersion`            | Version of the report structure.                   |
| `rootUri`                  | URI of the analyzed project root.                  |
| `status`                   | Complete, partial or failed analysis.              |
| `documents`                | Document metadata and effective analysis status.   |
| `diagnostics`              | Filesystem and analysis diagnostics.               |
| `findings`                 | Effective normalized project findings.             |
| `contextualFindings`       | Findings including contextual stylesheet analysis. |
| `componentStyleBoundaries` | Component styling boundary interpretations.        |
| `resourceRelationships`    | Discovered project resource relationships.         |
| `summary`                  | Counts derived from effective project findings.    |

The `findings` object contains normalized style rules, embedded
stylesheet blocks, class findings, component findings, inline
styles, custom property findings and potential style conflicts.

Contextual stylesheet interpretations preserve their component
associations without duplicating authored stylesheet declarations
in the effective project findings.

### Document metadata

Each discovered document includes its URI, language identifier,
effective analysis status, standalone analysis metadata and
contextual template interpretations.

The `standalone` field contains the adapter identifier, adapter
kind, analysis status and an `effective` flag. It is `null` when
no standalone analysis is available.

The `contextualTemplates` array contains the adapter identifier,
importing document URI, authored template reference and analysis
status for each contextual interpretation.

Successful or partial contextual template interpretations replace
the standalone framework interpretation in effective findings.
Failed contextual interpretations remain visible in document
metadata.

Document status reflects the effective standalone analysis and
contextual template outcomes. Project status additionally accounts
for stylesheet analysis, resource resolution and discovery.

### Source locations

Source positions retain the zero-based line and column numbering
and UTF-16 offsets defined by the shared source contracts.

Diagnostics preserve their original source locations and explicit
document attribution. Diagnostics without either receive an
associated document URI when available.

Original source documents are not duplicated in the report.
Normalized findings still contain source-derived text, including
selectors, declarations and fallback values, as well as file URIs.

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

- SCSS, Sass or Less preprocessing.
- Complete CSS Modules resolution or framework build configuration resolution.
- Remote resource acquisition or application execution.
- Runtime selector matching or complete cascade resolution.
- Executable project configuration.
- Discovery configuration through command-line arguments.
- A project-wide memory, document count, or finding count limit.

Discovery is intended for ordinary local projects. Filesystem metadata
checks reduce file-replacement risks but do not constitute a security
sandbox against concurrent malicious modification of the filesystem.

These capabilities and safeguards can be extended incrementally.
