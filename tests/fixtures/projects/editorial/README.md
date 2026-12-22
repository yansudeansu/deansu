# Editorial fixture

A synthetic editorial project representing a shared article listing and
article detail layout.

## Source files

| File                 | Purpose                                                 |
| -------------------- | ------------------------------------------------------- |
| `index.html`         | Article listing.                                        |
| `article.html`       | Article content and supporting elements.                |
| `styles/tokens.css`  | Shared custom property definitions and dependencies.    |
| `styles/layout.css`  | Layout, component declarations and nested selectors.    |
| `styles/article.css` | Article styles, fallbacks and conditional declarations. |

## Expected analysis

- Five successfully analyzed documents without diagnostics.
- 29 normalized style rules.
- Three cascade layers: `tokens`, `layout` and `article`.
- Ten custom property definitions and 30 potential dependencies.
- One potentially unresolved custom property reference.
- No potential dependency cycles.

## Class discovery

| Class           | Definitions | References |
| --------------- | ----------: | ---------: |
| `story-title`   |           2 |          2 |
| `story-card`    |           1 |          2 |
| `article-title` |           3 |          1 |
| `pull-quote`    |           1 |          1 |

## Nested selectors

Within the `.story-card` rule, the authored nested selectors retain their
original source text and enclosing rule context.

| Selector         | Specificity |
| ---------------- | ----------- |
| `& .story-title` | `(0, 2, 0)` |
| `&:hover`        | `(0, 2, 0)` |

The nested `story-title` class definition retains both its individual
class location and its enclosing selector location.

## Custom property dependencies

The fixture includes multi-level dependency chains for spacing and color.

```text
padding
└── --reading-gap
    └── --space-section
        └── --base-space

color
└── --article-title-color
    └── --heading-color
        └── --ink
```

The `--feature-accent` custom property intentionally has no definition.

Its consumer provides a nested fallback referencing `--accent-color`:

```css
var(--feature-accent, var(--accent-color))
```

The analysis preserves the potentially unresolved primary reference,
the fallback location, and the potential fallback dependency.

This does not establish whether the declaration is valid at runtime.

## Conditional styles

The fixture includes media, supports and container conditions.

The `.article-title` selector has three font size declarations:

| Context             | Value    |
| ------------------- | -------- |
| Unconditional       | `2rem`   |
| Media condition     | `3rem`   |
| Container condition | `2.5rem` |

These declarations produce three inferred potential conflict findings,
with equal importance and specificity and potentially overlapping conditions.

The detector does not establish which declaration applies or wins.
