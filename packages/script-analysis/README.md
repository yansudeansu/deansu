# @deansu/script-analysis

Shared JavaScript, TypeScript, JSX, and TSX syntax analysis for Deansu
framework adapters.

The package provides static parsing infrastructure without executing
application code or depending on concrete framework implementations.

Framework adapters retain responsibility for interpreting authored syntax
and producing framework-specific analysis findings.

## Composition

The composed script adapter supports JavaScript, TypeScript, JSX, and TSX
documents through a single framework adapter registration.

Each document analysis shares one parsing operation and one discovery
operation for authored module and stylesheet imports. Explicitly configured
framework interpreters consume the shared syntax evidence independently.

Framework-specific findings retain their originating framework identity.
Shared module and stylesheet imports remain independent of framework
attribution.

Framework-specific capabilities, including external template interpretation
and stylesheet boundary analysis, remain available through the originating
interpreter. The composed adapter registration does not replace framework
identity in contextual analysis.

Standalone framework adapters remain available for consumers that require
their existing language-specific behavior.

## Dependency boundaries

This package depends on the shared contracts, adapter utilities, and script
parser. It does not depend on concrete framework adapters or the project
analysis engine.

Consumers configure the required framework interpreters explicitly.
Non-script adapters and the shared project analysis engine do not acquire
a script parser dependency through this architecture.

## Authored bootstrap discovery

Bootstrap interpreters share conservative module-binding usage evidence for each parsed syntax tree. Unrelated property names, type syntax, labels and independently shadowed bindings do not invalidate application handles. Runtime writes, potential escapes and conflicting module declarations remain grounds for unresolved discovery. Local runtime exports expose their bindings outside the analyzed module and are treated as potential escapes. External re-exports, unrelated exported names and type-only exports do not invalidate local runtime bindings.

Binding usage evidence is cached by syntax-tree identity. Script interpreters treat the shared tree as read-only; reparsed documents receive independent evidence. This analysis does not provide general symbol resolution, type checking or runtime execution guarantees.

Framework interpreters supply supported bootstrap APIs to shared
script analysis. Discovery relies on authored import bindings and
recognized module-level operations rather than filenames or module
graph roots.

Supported React operations include `createRoot` followed by `render`
and direct `hydrateRoot` calls from `react-dom/client`.

Supported Vue operations include `createApp` and `createSSRApp`
followed by `mount`, including recognized configuration chains.

Named, aliased, and namespace imports are supported. Independent
factory occurrences remain distinct, while repeated rendering of
the same recognized React root does not create additional entries.

Recognizable module-level factory calls that cannot establish an
application entry produce source-located informational diagnostics.
Unresolved operations do not become confirmed application entries.

Discovery is conservative. Binding screening is not a complete
lexical scope analysis. Arbitrary aliases, escaped or mutable
handles, nested control flow, dynamic imports, and unsupported
configuration patterns are not resolved.

Authored bootstrap evidence does not establish runtime execution,
stylesheet inclusion, or stylesheet ordering. Application identity
resolution and contextual selection remain separate project-analysis
responsibilities.

The current project-level URI compatibility projection cannot distinguish
multiple application entries in the same source document. Distinct authored
operations remain available in document-level evidence, but independent
contextual selection of those operations requires richer application
identity resolution. A single projected URI does not establish that only
one application exists.

## Analysis limitations

Composition does not execute application code, infer runtime framework
ownership, or establish application bootstrap behavior from imports alone.

Framework provenance identifies the interpretation that produced a finding.
It does not establish runtime component relationships, stylesheet inclusion,
or cascade priority.

### Angular and Svelte bootstrap operations

Angular discovery recognizes imported `bootstrapApplication` calls and
`bootstrapModule` completions on handles created by `platformBrowser` or
`platformBrowserDynamic`. Independent module bootstrap operations retain
distinct application entry evidence even when they share a platform handle.

Module-level Angular bootstrap operations may use top-level `await` or
non-computed `then`, `catch`, and `finally` promise chains. Evidence locations
identify the original bootstrap operation rather than its promise wrappers.
Nested control flow and arbitrary call chains are not inferred.

Svelte discovery recognizes imported `mount` and `hydrate` calls.
Statically missing or invalid mounting targets prevent confirmed discovery.
Opaque options, spreads, and dynamic property expressions may supply a target
at runtime and are not assumed to be invalid. Explicit properties retain their
authored ordering when determining whether a target is missing.

Legacy Svelte constructor-based mounting is not inferred.

These operations establish authored application entry evidence, not proof of
successful runtime execution, valid DOM targets, stylesheet inclusion, or
stylesheet ordering. React and Vue retain factory-based application identity.

Svelte target validation looks through transparent TypeScript expressions,
including assertions, non-null expressions, and `satisfies`. Statically
invalid array targets and `void` expressions in either the options argument
or target value do not establish application
entries. Opaque expressions and potentially overriding properties or spreads
remain subject to conservative authored-evidence analysis.

For Angular platform factories, each recognized incomplete completion
retains its own source-located `bootstrap-unresolved` diagnostic, even when
another completion on the same platform establishes a confirmed entry.
Unsupported promise wrappers retain unresolved completion evidence without
expanding the supported operation syntax.
The resulting analysis is partial without discarding confirmed entries.
