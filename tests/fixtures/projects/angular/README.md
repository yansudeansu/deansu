# Angular fixture

A synthetic service status dashboard composed of Angular components
with inline and external templates, embedded stylesheets and shared
stylesheet dependencies.

## Structure

- `App.ts`: root component with an inline template, encoded class names,
  class bindings, embedded CSS and an external SCSS reference.
- `components/StatusCard.ts`: two independent component declarations
  sharing an external template and stylesheet resources.
- `templates/card.html`: external Angular template with static classes,
  an HTML character reference, class bindings and conditional `ngClass`
  expressions.
- `styles/card.css`: external stylesheet with class definitions,
  custom property references and a local import.
- `styles/shared.css`: stylesheet referenced by component metadata
  and imported from embedded CSS.
- `styles/tokens.css`: shared stylesheet containing custom property
  definitions.
- `styles/tokens.scss`: intentionally unsupported preprocessor stylesheet.

## Analysis coverage

The fixture supports regression testing of:

- Project-level adapter selection for TypeScript, HTML and CSS documents.
- Statically recognizable Angular component metadata.
- Multiple component declarations within a single source document.
- Inline and external Angular template analysis.
- Authored markup structure and component ownership.
- Static, possible and unresolved class references.
- Original source locations across JavaScript escape sequences and
  HTML character references.
- Embedded stylesheet analysis with decoded source mapping.
- Singular and plural external stylesheet metadata.
- Transitive stylesheet imports and shared dependencies.
- Independent resource relationships and originating component contexts.
- Default emulated encapsulation and component scope propagation
  across embedded, external and imported stylesheets.
- Contextual template interpretation replacing standalone HTML findings.
- Unsupported stylesheet languages and partial project analysis.
- Deduplication of equivalent styling evidence while retaining distinct scopes.
- Equivalent analysis across filesystem and in-memory document providers.
- Static analysis without application code execution.

## Expected analysis

| Finding                                    | Count |
| ------------------------------------------ | ----: |
| Acquired documents                         |     7 |
| Supported standalone document analyses     |     6 |
| Unsupported documents                      |     1 |
| Component declarations                     |     3 |
| Static class references                    |     9 |
| Possible class references                  |     7 |
| Unresolved class references                |     3 |
| Embedded stylesheet analyses               |     2 |
| External template analyses                 |     2 |
| External stylesheet references             |     4 |
| Successfully analyzed external stylesheets |     3 |
| Imported stylesheet analyses               |     5 |
| Resource relationships                     |     9 |
| Project diagnostics                        |     2 |

The project analysis is intentionally partial because SCSS analysis
is unavailable.

The standalone HTML document produces a missing doctype diagnostic.
Its successful contextual Angular template interpretations supersede
the standalone HTML findings and diagnostic in the effective project
analysis.

All embedded, external and imported stylesheet analyses complete
successfully.

## Component ownership

| Component       | Static | Possible | Unresolved | Total |
| --------------- | -----: | -------: | ---------: | ----: |
| `App`           |      3 |        1 |          1 |     5 |
| `StatusCard`    |      3 |        3 |          1 |     7 |
| `StatusSummary` |      3 |        3 |          1 |     7 |
| Total           |      9 |        7 |          3 |    19 |

`StatusCard` and `StatusSummary` are independent component declarations
within the same source document.

Both components reference `templates/card.html`. The template is
analyzed independently for each component, preserving its original
source locations and distinct component ownership.

All 19 effective class references retain their identifiable source
component ownership.

## Original source locations

The fixture deliberately contains encoded source values.

| Authored source   | Analyzed value |
| ----------------- | -------------- |
| `surf\u0061ce`    | `surface`      |
| `c&#97;rd`        | `card`         |
| `.dashb\u006fard` | `.dashboard`   |

The embedded stylesheet also contains an escaped newline. Analysis
uses the decoded stylesheet content while preserving locations in
the original TypeScript document.

The formatting exception in `App.ts` preserves the authored escape
sequence used by the source mapping tests.

## Stylesheet resources

| Component       | Resource             | Origin   | Analysis    |
| --------------- | -------------------- | -------- | ----------- |
| `App`           | `styles/shared.css`  | Imported | Complete    |
| `App`           | `styles/tokens.css`  | Imported | Complete    |
| `App`           | `styles/tokens.scss` | External | Unavailable |
| `StatusCard`    | `styles/card.css`    | External | Complete    |
| `StatusCard`    | `styles/shared.css`  | External | Complete    |
| `StatusCard`    | `styles/tokens.css`  | Imported | Complete    |
| `StatusCard`    | `styles/tokens.css`  | Imported | Complete    |
| `StatusSummary` | `styles/card.css`    | External | Complete    |
| `StatusSummary` | `styles/tokens.css`  | Imported | Complete    |

The two imports of `styles/tokens.css` associated with `StatusCard`
originate from different external stylesheets. Their import chains
and originating contexts remain independent.

All three components use Angular's default emulated encapsulation.

Their embedded and external stylesheet resources retain `component`
scopes associated with their respective component declarations.
Supported stylesheet imports preserve the originating component scope.

Standalone CSS analysis retains its global scope metadata, which
does not establish global applicability within an Angular application.

The SCSS document is preserved as an unsupported document and is not
interpreted as CSS. Its resource relationship is unavailable rather
than missing.

## Aggregate findings

| Finding                     | Base | Contextual |
| --------------------------- | ---: | ---------: |
| Style rules                 |   11 |         28 |
| Embedded stylesheet blocks  |    2 |          2 |
| Class definitions           |   10 |         26 |
| Class references            |   19 |         19 |
| Custom property definitions |    3 |         12 |
| Custom property references  |    4 |         10 |

Contextual findings include external and imported stylesheet analysis.
Equivalent styling evidence is deduplicated while evidence with
distinct scope metadata is retained.

Class relationships and potential style conflicts represent
source-level evidence rather than confirmed runtime selector
matches or cascade outcomes.

## Current limitations

The fixture does not establish runtime component hierarchies,
evaluate arbitrary Angular expressions, compile Angular templates
or compile preprocessor stylesheets.

Component property initializers are not used to determine runtime
class binding values. Conditional class references remain possible,
and unsupported class expressions remain unresolved.

Component ownership and configured encapsulation describe authored
styling context rather than runtime stylesheet applicability.

The root component source intentionally throws if executed.
The fixture is analyzed as source code and is not executed as an
application.
