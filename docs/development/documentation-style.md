# Documentation style

## Overview

Deansu documentation should provide a consistent, accessible and
technically accurate experience across supported frameworks, styling
languages and developer tools.

These conventions apply to public documentation, architecture
documentation and contributor guidance.

## Language and tone

- Use American English.
- Use concise, developer-oriented language.
- Prefer active voice and present tense.
- Address the reader directly when describing tasks.
- Avoid promotional language and unsupported capability claims.
- Introduce technical terminology before relying on it.

Use Deansu when referring to the product and `deansu` when referring
to the command-line executable.

## Headings

Use sentence case and descriptive headings.

Use consistent section names when sections serve equivalent purposes:

| Heading               | Purpose                                     |
| --------------------- | ------------------------------------------- |
| Supported analysis    | Describe available analysis capabilities.   |
| Supported files       | Describe supported source files.            |
| Example               | Introduce a representative example.         |
| Programmatic analysis | Explain usage through the analysis API.     |
| Analysis evidence     | Explain the basis of analysis findings.     |
| Current limitations   | Describe unsupported analysis capabilities. |

Use action-oriented headings for instructions that guide readers
through a specific task.

Do not introduce unnecessary sections solely to match another page.

Preserve meaningful heading hierarchy and check existing section
links when renaming headings.

## Terminology

Prefer consistent technical terminology throughout documentation.

| Preferred term           | Usage                                       |
| ------------------------ | ------------------------------------------- |
| Class definition         | A class occurrence within a selector.       |
| Class reference          | A class occurrence within consuming source. |
| Class relationship       | A connection between class occurrences.     |
| Custom property          | A CSS custom property.                      |
| Source location          | A location within a source document.        |
| Component ownership      | Authored component ownership information.   |
| Styling scope            | The surrounding styling context.            |
| Styling boundary         | A boundary affecting styling applicability. |
| Potential style conflict | Declarations that may compete.              |
| Analysis finding         | Information produced through analysis.      |
| Analysis diagnostic      | A reported analysis problem or limitation.  |

Alternative terminology may be included in search keywords to
improve documentation discoverability.

## Analysis evidence

Distinguish between information discovered directly in source
documents, relationships inferred through static analysis and
information verified through runtime observation.

Do not describe inferred findings as confirmed runtime behavior.

In particular:

- A class relationship does not establish a selector match.
- A potential style conflict does not establish an unintended override.
- An inferred declaration priority does not establish a computed value.
- Authored component ownership does not establish runtime hierarchy.
- A scope attribute candidate does not establish generated scope ownership.
- An absence of discovered references does not establish that a class is unused.

A complete analysis indicates completion within supported capabilities.
It does not imply that every dynamic expression or runtime relationship
has been resolved.

## Capability availability

Distinguish between capabilities available through:

- The programmatic analysis API.
- The command-line interface.
- The interactive playground.
- Other developer tool integrations.

Do not imply that a capability implemented in an analysis package
is automatically available through every integration.

Distinguish stylesheet discovery from stylesheet analysis,
resource resolution and compilation.

Preserve authored styling language identifiers and avoid implying
support for languages or styling systems that are not yet analyzed.

Describe planned capabilities separately from implemented behavior.

## Examples

Use minimal, representative examples that demonstrate the documented
capability without introducing unrelated complexity.

- Use language-specific fenced code blocks.
- Format inline code using Markdown backticks.
- Use consistent names across related examples.
- Ensure commands and API examples reflect the current implementation.
- Use synthetic source documents and example values.
- Never include credentials, secrets or private project information.

Explain what an example demonstrates and any relevant limitations.

## Presentation

Use semantic Markdown structures for headings, lists, tables,
links and code examples.

Use tables when information benefits from comparison or consistent
column relationships.

Keep table content concise and readable at narrow viewport widths.

Public documentation presentation should use shared Markdown
rendering, existing UI components and semantic design tokens.

Follow the existing atomic design architecture when introducing
reusable UI components.

Do not introduce page-specific styling to work around shared
rendering problems.

Verify presentation in light and dark themes and at narrow viewport
widths when changing shared documentation rendering.

## Maintenance

Update documentation alongside the implementation it describes.

When introducing or changing an analysis capability:

- Update the relevant public documentation.
- Update affected architecture documentation.
- Update fixture documentation when regression coverage changes.
- Record relevant changes in affected technical changelogs.
- Preserve the distinction between unreleased changes and published releases.

Review related documentation for outdated statements, inconsistent
terminology and contradictory capability descriptions.

Validate Markdown formatting, documentation tests and affected
presentation before completing the change.
