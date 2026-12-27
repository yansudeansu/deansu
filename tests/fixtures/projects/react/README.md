# React fixture

A synthetic service status dashboard composed of React JSX and TSX
components with shared stylesheets, CSS Module references and inline styles.

## Structure

- `App.tsx`: root component, authored component references, encoded
  class names and external CSS and SCSS references.
- `components/StatusCard.tsx`: two independent component declarations,
  conditional class expressions, escaped class names, a CSS Module
  reference and inline styles.
- `components/StatusBadge.jsx`: conditional class expressions and
  static inline styling.
- `styles/theme.css`: shared class definitions and custom properties.
- `styles/Card.module.css`: stylesheet referenced through a CSS Module import.
- `styles/tokens.scss`: intentionally unsupported preprocessor stylesheet.

## Analysis coverage

The fixture supports regression testing of:

- Project-level adapter selection for JSX, TSX and CSS documents.
- Authored markup structure and component ownership.
- Multiple component declarations within a single source document.
- Authored component references and analysis evidence.
- Static, possible and unresolved class references.
- Original class token locations across encoded string values.
- Inline style properties, static values and unresolved expressions.
- Original inline style property and value locations.
- External stylesheet references and local resource relationships.
- Global and unknown styling scope metadata.
- Unsupported stylesheet languages and partial project analysis.
- Standalone and contextual aggregate findings without duplication.
- Shared framework adapter contracts and project orchestration.

## Expected analysis

| Finding                                    | Count |
| ------------------------------------------ | ----: |
| Successfully analyzed documents            |     5 |
| Unsupported documents                      |     1 |
| Component declarations                     |     4 |
| Authored component references              |     2 |
| Static class references                    |     6 |
| Possible class references                  |     8 |
| Unresolved class references                |     1 |
| Inline style findings                      |     2 |
| External stylesheet references             |     3 |
| Successfully analyzed external stylesheets |     2 |

The project analysis is intentionally partial because SCSS analysis
is unavailable. All five supported documents are analyzed completely.

## Component ownership

| Component     | Class references | Inline style findings |
| ------------- | ---------------: | --------------------: |
| `App`         |                2 |                     0 |
| `StatusCard`  |                7 |                     1 |
| `CardFooter`  |                2 |                     0 |
| `StatusBadge` |                4 |                     1 |

`StatusCard` and `CardFooter` are independent component declarations
within the same source document.

All 15 class references retain their identifiable source component
ownership.

Component references authored by `App` do not establish resolved
component declarations or runtime component relationships.

## External stylesheets

| Stylesheet        | Language | Scope     | Analysis    |
| ----------------- | -------- | --------- | ----------- |
| `theme.css`       | `css`    | `global`  | Complete    |
| `Card.module.css` | `css`    | `unknown` | Complete    |
| `tokens.scss`     | `scss`   | `global`  | Unavailable |

The CSS Module stylesheet is analyzed as CSS without resolving its
imported bindings. The `styles.content` class expression remains
unresolved.

The SCSS document is preserved as an unsupported document and is not
interpreted as CSS. Its resource relationship and associated diagnostics
retain their original source locations.

## Current limitations

The fixture does not establish runtime component hierarchies,
evaluate arbitrary JavaScript expressions, resolve CSS Module bindings
or compile preprocessor stylesheets.

Inline style findings preserve authored properties and source-level
values without converting them into stylesheet declarations or computed
styles.

Component ownership does not establish a component-specific styling
scope or runtime selector applicability.

The fixture is analyzed as source code and is not executed as an
application.
