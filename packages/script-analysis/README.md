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

## Analysis limitations

Composition does not execute application code, infer runtime framework
ownership, or establish application bootstrap behavior from imports alone.

Framework provenance identifies the interpretation that produced a finding.
It does not establish runtime component relationships, stylesheet inclusion,
or cascade priority.
