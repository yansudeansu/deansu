# @deansu/contracts

## Unreleased

### Minor Changes

- Expose compilation-dependent and dynamic stylesheet dependency evidence, including source-located unresolved dynamic import requests.

- Introduce optional framework provenance on authored findings and framework-specific capability lookup for composed adapters.
- Expose shared source position and location resolvers independently of the project analysis engine.

- Introduce optional authored application entry evidence with original source locations.
- Expose optional authored HTML script references with classic or module classification, original source locations, and resource resolution limitations.

- Extend markup contracts with attribute, class, structural and element identity evidence.
- Expose authored module imports and contextual external template analysis inputs.
- Add inline declaration inputs, selector tests, declaration value evidence and custom property registration contracts.

- Expose stylesheet applicability, resource resolution limitations and explicit resource resolution modes.

- Extend `ExternalTemplateAnalysisResult` with optional authored
  component references, distinguishing unavailable discovery from
  an available empty collection.

- Introduce `SourceDocumentProvenance` and optional source document
  provenance identifying workspace and dependency package origins.

- Extend `DocumentProvider` with an optional `isExcluded` operation
  for environment-independent resource exclusion queries.

- Extend analysis diagnostics with optional document URI
  attribution independent of precise source locations.

- Extend framework adapters with an optional
  `analyzeStyleBoundaries` capability for interpreting normalized
  style rules and their surrounding styling scopes.

- Introduce the `SelectorCombinator` contract and optional combinator
  syntax evidence on normalized style selectors.
- Extend selector boundary kinds with `host` and `host-context`
  for framework-specific styling boundary interpretation.

- Introduce decoded source content and relative source offset
  range contracts for mapping decoded UTF-16 code units to
  their original authored source ranges.
- Extend embedded stylesheet blocks with optional decoded
  source content.
- Extend embedded stylesheet blocks and external stylesheet
  references with optional component ownership independent
  of styling scopes.

- Introduce shared component declaration and reference contracts with
  original source locations and analysis evidence.
- Introduce inline style finding contracts for static property values,
  unresolved properties and unresolved expressions.
- Extend framework analysis results with optional component declaration,
  component reference and inline style findings.
- Extend normalized markup with dynamic attributes, authored template
  structure and optional component ownership.

- Introduce document provider contracts for environment-independent
  project analysis.
- Extend styling adapters with stylesheet import discovery capabilities.
- Extend framework adapters with external template references and
  contextual template analysis capabilities.
- Introduce optional selector syntax metadata for pseudo-selectors,
  selector arguments and attribute selectors.
- Introduce shared styling boundary and scope attribute candidate
  contracts with original source locations and inferred evidence.

- Introduce external stylesheet reference contracts with authored
  resource specifiers, optional language identifiers, original source
  locations and styling scopes.

## 0.2.0

### Minor Changes

- Introduce selector pattern contracts for supported selector matching,
  including compound selectors, selector tests and combinator relationships.
- Introduce stylesheet import contracts with source locations, authored
  modifiers and import placement information.

## 0.1.0

### Minor Changes

- Initial release of the framework-independent Deansu analysis engine.

  Includes shared source and style contracts, HTML and CSS analysis,
  selector specificity, class discovery, custom property dependency
  tracing, potential style conflict detection, and incremental
  document indexing.
