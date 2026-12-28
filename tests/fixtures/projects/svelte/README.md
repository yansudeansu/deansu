# Svelte fixture

This fixture represents a small dashboard implemented using
Svelte components and associated stylesheets.

## Documents

| Document                       | Purpose                                  |
| ------------------------------ | ---------------------------------------- |
| `App.svelte`                   | Dashboard markup and component styles.   |
| `components/StatusCard.svelte` | Status card markup and component styles. |
| `styles/shared.css`            | Imported class definitions.              |
| `styles/tokens.css`            | Shared custom property definitions.      |

## Coverage

The fixture exercises:

- Authored component declarations and references.
- Static, possible and unresolved class references.
- Class directives and supported class expressions.
- Embedded stylesheet analysis.
- Functional global selector boundaries.
- Direct and transitive stylesheet imports.
- Contextual component styling scopes.
- Original source locations.
- Potential cross-component styling relationships.
- Contextual styling boundary collection through shared project analysis.
- Component class relationship queries with inferred global boundary evidence.

The fixture is analyzed through the shared framework and styling
adapter contracts.

Class relationships and styling boundary findings represent
source-level associations rather than confirmed runtime
selector applicability.
