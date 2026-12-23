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
- **Partial:** Some files or directories could not be fully analyzed.
- **Failed:** Deansu could not discover the project root or successfully
  analyze any of its discovered documents.

Check any reported diagnostics before interpreting the findings.

## Understand the findings

Deansu reports information about:

- CSS class definitions and their references.
- Custom property dependencies.
- Potentially unresolved custom property references.
- Potential dependency cycles.
- Potential style conflicts.

A finding identifies something worth investigating. It does not
necessarily indicate an error that needs fixing.

## Inspect detailed results

For more detailed information, generate a JSON report:

```sh
deansu analyze . --json > deansu-report.json
```

The report contains document information, diagnostics, analysis
findings and summary counts.

Use the source locations in the findings to locate the relevant
selectors, declarations and references in your project.

Human-readable diagnostic locations use one-based line and column
numbers. JSON source positions use zero-based numbering.

## Know the limitations

Deansu currently analyzes authored source code rather than observing
your application's rendered elements.

Use browser developer tools to confirm actual selector matching,
computed values and cascade behaviour when investigating a finding.
