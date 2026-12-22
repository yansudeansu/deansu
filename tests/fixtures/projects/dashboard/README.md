# Dashboard fixture

A synthetic dashboard project representing shared layouts, reusable
components, and page-specific class usage.

## Source files

| File                    | Purpose                                            |
| ----------------------- | -------------------------------------------------- |
| `index.html`            | Dashboard overview.                                |
| `settings.html`         | Settings form.                                     |
| `styles/base.css`       | Reset styles, shared custom properties and layout. |
| `styles/components.css` | Reusable component declarations.                   |
| `styles/theme.css`      | Theme overrides and conditional declarations.      |

## Expected analysis

- Five successfully analyzed documents without diagnostics.
- 27 normalized style rules.
- Four cascade layers: `reset`, `base`, `components` and `theme`.
- Five custom property definitions and 19 potential dependencies.
- No potentially unresolved custom property references or dependency cycles.

## Class discovery

| Class                | Definitions | References |
| -------------------- | ----------: | ---------: |
| `button`             |           3 |          4 |
| `primary`            |           2 |          2 |
| `card`               |           4 |          3 |
| `legacy-banner`      |           1 |          0 |
| `experimental-panel` |           0 |          1 |

The `legacy-banner` definition and `experimental-panel` reference intentionally
have no corresponding references or definitions, respectively.

Class locations identify individual authored occurrences within their
original source documents.

## Custom property dependencies

The card padding references `--space-card`, which depends on `--spacing-unit`.

```text
padding
└── --space-card
    └── --spacing-unit
```
