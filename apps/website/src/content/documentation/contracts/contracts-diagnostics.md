---
title: Diagnostics and evidence
label: Diagnostics and evidence
description: Interpret structured analysis diagnostics, severity levels and supporting evidence.
keywords:
  - AnalysisDiagnostic
  - DiagnosticSeverity
  - AnalysisEvidence
  - diagnostic codes
  - inferred evidence
  - runtime evidence
---

Diagnostics and evidence communicate analysis problems and the information supporting individual findings.

## Diagnostics and evidence

| Export               | Purpose                                                    |
| -------------------- | ---------------------------------------------------------- |
| `AnalysisDiagnostic` | Structured analysis problem, limitation or recommendation. |
| `DiagnosticSeverity` | Error, warning, info or hint.                              |
| `AnalysisEvidence`   | Supporting reason, locations and evidence kind.            |

Diagnostic codes identify diagnostic categories within their
reporting source.

Primary and related source locations are optional.

The evidence contract distinguishes three kinds:

| Kind       | Meaning                                            |
| ---------- | -------------------------------------------------- |
| `source`   | Information discovered directly in source.         |
| `inferred` | Information inferred through analysis.             |
| `runtime`  | Information associated with a runtime observation. |

Runtime evidence includes an observation identifier.

The current static analysis packages do not perform runtime
observations.
