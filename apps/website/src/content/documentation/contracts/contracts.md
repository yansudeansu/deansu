---
title: Shared analysis contracts
label: Overview
description: Shared TypeScript contracts for source documents, analysis adapters and normalized analysis findings.
keywords:
  - contracts
  - TypeScript
  - shared data model
  - analysis types
---

The `@deansu/contracts` package defines the shared TypeScript
data model used throughout Deansu.

Use this package when consuming analysis results, implementing
custom adapters, providing source documents, or building
integrations around the analysis engine.

The package provides type-only exports without package
dependencies.

## Documentation

- [Source documents](/docs/packages/contracts/source) — Represent source documents, original source locations and document providers.
- [Adapter contracts](/docs/packages/contracts/adapters) — Understand styling and framework adapter interfaces, analysis results and resource references.
- [Markup model](/docs/packages/contracts/markup) — Understand normalized markup elements, attributes, component ownership and authored source locations.
- [Styling model](/docs/packages/contracts/styling) — Understand normalized style rules, declarations, selectors, inline styles, styling contexts and provenance.
- [Analysis findings](/docs/packages/contracts/findings) — Understand class relationships, component findings, custom property dependencies, potential style conflicts and framework boundaries.
- [Diagnostics and evidence](/docs/packages/contracts/diagnostics) — Interpret structured analysis diagnostics, severity levels and supporting evidence.

## Current limitations

This package defines TypeScript contracts only.

It does not perform parsing, runtime validation, source
acquisition, resource resolution or analysis.

Use the corresponding adapter, core or environment integration
package for executable analysis capabilities.
