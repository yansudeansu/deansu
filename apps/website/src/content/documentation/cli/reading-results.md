---
title: Reading analysis results
label: Reading results
description: Understand analysis findings, diagnostics, source locations and report limitations.
keywords:
  - results
  - report
  - diagnostics
  - findings
  - errors
  - warnings
  - partial analysis
  - failed analysis
  - source location
  - line numbers
  - column numbers
  - JSON report
  - limitations
---

Deansu provides a human-readable report to help you understand the
results of your project analysis.

## Check the analysis status

The analysis status indicates how successfully Deansu analyzed your
project:

- **Complete:** The analysis completed successfully.
- **Partial:** Some documents or resources could not be fully
  analyzed, or recoverable discovery or resource acquisition problems occurred.
- **Failed:** Deansu could not discover the project root, load valid
  project configuration or successfully analyze any of its discovered
  documents.

Check any reported diagnostics before interpreting the findings.

## Understand the findings

Deansu reports information about:

- Component declarations and references.
- CSS class definitions and their references.
- Embedded stylesheets and project resource relationships.
- Contextual template interpretations.
- Custom property dependencies.
- Potentially unresolved custom property references.
- Potential dependency cycles.
- Potential style conflicts.

Class references are classified as static, possible or unresolved.
Possible references represent inferred class names, while unresolved
references preserve expressions whose class names cannot be determined.

Resource diagnostics identify problems such as missing or excluded
resources, unsupported languages, incompatible resources and cyclic
dependencies.

Excluded files are normally skipped without diagnostics. When an
analyzed document references an excluded resource, Deansu reports
a warning and the project analysis can be partial.

Invalid project configuration produces a `cli-invalid-configuration`
error. Ignore file acquisition problems produce a `cli-invalid-gitignore`
warning.

A finding identifies something worth investigating. It does not
necessarily indicate an error that needs fixing.

## Inspect detailed results

For more detailed information, generate a JSON report:

```sh
deansu analyze . --json > deansu-report.json
```

The JSON report uses schema version 3 and contains document
information, diagnostics, analysis findings and summary counts.

The `findings` object contains the effective project findings.
The `contextualFindings` object also includes contextual stylesheet
interpretations. These interpretations can describe the same
authored stylesheet in different component contexts.

Component styling boundaries and resource relationships are
available through `componentStyleBoundaries` and
`resourceRelationships`.

### Resource provenance

Selectively acquired package documents include a `provenance`
object with the following properties:

| Property         | Purpose                            |
| ---------------- | ---------------------------------- |
| `origin`         | `workspace` or `dependency`.       |
| `packageName`    | Name of the referenced package.    |
| `packageRootUri` | URI of the package root directory. |

Ordinarily discovered documents do not include package
acquisition provenance.

### Style conflict references

Each potential style conflict contains `first` and `second`
candidate references rather than repeated copies of style rules.

For example, a candidate reference may contain:

```json
{
  "rule": 0,
  "selector": 0,
  "declaration": 1
}
```

All three indices are zero-based. The `rule` index identifies
an entry in the containing findings collection's `styleRules`
array. The `selector` and `declaration` indices identify
entries in that rule's `selectors` and `declarations` arrays.

Resolve references within their own findings collection,
either `findings` or `contextualFindings`.

This representation avoids duplicating style rules while
preserving conflict evidence and source information.

### Document interpretations

Document metadata distinguishes standalone analysis from
contextual template interpretations. A shared external template
can have multiple interpretations associated with different
components.

Document status reflects its effective interpretations, while
project status also accounts for resource and stylesheet analysis.

Use the source locations in the findings to locate the relevant
selectors, declarations and references in your project.

Human-readable diagnostic locations use one-based line and column
numbers. JSON source positions use zero-based numbering and
UTF-16 offsets.

Diagnostics without a precise source location identify the
associated document or resource when available.

## Current limitations

Deansu currently analyzes authored source code rather than observing
your application's rendered elements.

Use browser developer tools to confirm actual selector matching,
computed values and cascade behavior when investigating a finding.
