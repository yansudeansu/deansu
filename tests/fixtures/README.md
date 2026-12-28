# Analysis fixtures

This directory contains representative markup, framework and stylesheet
projects used for integration testing.

The fixtures are original, synthetic examples created for Deansu.
They contain no proprietary source code, external assets, or real
application data.

## Projects

| Project                                   | Coverage                                                                                            |
| ----------------------------------------- | --------------------------------------------------------------------------------------------------- |
| [Dashboard](projects/dashboard/README.md) | Class discovery, cascade layers, importance, overlapping declarations and media conditions.         |
| [Editorial](projects/editorial/README.md) | Nested selectors, specificity, custom property dependency chains, fallbacks and conditional styles. |

| [React](projects/react/README.md) | JSX and TSX analysis, component ownership, inline styles and external stylesheets. |
| [Vue](projects/vue/README.md) | Single-file component analysis, external resources and scoped styling. |
| [Vue project](projects/vue-project/README.md) | Cross-document Vue project analysis and resource relationships. |
| [Svelte](projects/svelte/README.md) | Component analysis, class expressions, global styling boundaries and contextual stylesheet imports. |
| [Angular](projects/angular/README.md) | Component metadata, inline and external templates, class bindings, stylesheet resources and original source mapping. |

The Dashboard and Editorial projects each contain two HTML documents
and three stylesheets. Framework projects contain representative component
documents and their associated resources.

## Analysis

Fixture documents are loaded through raw imports for in-memory analysis
or acquired through the Node.js filesystem integration.

Integration tests exercise the public analysis APIs against the original
fixture source files using the corresponding styling and framework adapters.

The shared project analyzer connects available documents, analyzes embedded
stylesheets and contextual external templates, and follows supported
stylesheet resource references.

Document acquisition and resource resolution are provided by the consuming
integration rather than individual analysis adapters.

Component relationship integration tests also exercise contextual
styling boundary collection and class relationship queries against
representative framework fixtures.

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
