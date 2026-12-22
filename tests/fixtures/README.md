# Analysis fixtures

This directory contains representative HTML and CSS projects used for
integration testing.

The fixtures are original, synthetic examples created for Deansu.
They contain no proprietary source code, external assets, or real
application data.

## Projects

| Project                                   | Coverage                                                                                            |
| ----------------------------------------- | --------------------------------------------------------------------------------------------------- |
| [Dashboard](projects/dashboard/README.md) | Class discovery, cascade layers, importance, overlapping declarations and media conditions.         |
| [Editorial](projects/editorial/README.md) | Nested selectors, specificity, custom property dependency chains, fallbacks and conditional styles. |

Each project contains two HTML documents and three stylesheets.

## Analysis

Fixture documents are loaded through raw imports and registered explicitly
with the document analysis index using the HTML and CSS adapters.

Integration tests exercise the public analysis APIs against the original
fixture source files.

The stylesheet links represent the structure of each project. Automatic
stylesheet discovery and loading are not performed by the analysis engine.

## Expected findings

Some fixtures intentionally contain class names without matching definitions,
definitions without references, potentially unresolved custom properties,
and competing declarations.

These findings are expected and do not necessarily indicate invalid CSS
or incorrect application behavior.

Class relationships represent source-level associations rather than confirmed
selector matches. Potential dependencies and style conflicts do not establish
runtime applicability or cascade outcomes.

## Validation

The HTML validation configuration uses conventions compatible with Prettier
while retaining the recommended HTML validation rules.

To run the integration tests:

```sh
pnpm build
pnpm test:integration
```
