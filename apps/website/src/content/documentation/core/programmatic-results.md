---
title: Analysis results and diagnostics
description: Interpret programmatic analysis results, inspect diagnostics, and use normalized findings in your own integrations.
keywords:
  - analysis results
  - diagnostics
  - analysis status
  - findings
  - source locations
  - evidence
  - partial analysis
  - contextual findings
  - error handling
---

Deansu returns structured analysis results that can be consumed
by applications, development tools, and custom integrations.

Results describe available static analysis evidence rather than
confirmed runtime behavior.

## Check the analysis status

Analysis results expose a status describing the outcome of
the supported analysis.

| Status     | Meaning                                                               |
| ---------- | --------------------------------------------------------------------- |
| `complete` | Supported analysis completed successfully.                            |
| `partial`  | Some analysis information is available, but the result is incomplete. |
| `failed`   | The analysis could not produce a successful result.                   |

A complete result does not imply that every language feature,
runtime condition, or styling relationship is understood.

An empty project can also produce a complete result.

Inspect diagnostics alongside the status to understand the
available evidence and its limitations.

## Handle project analysis updates

Project analysis requests can be superseded by newer requests.

```typescript
const update = await analyzer.analyze()

if (update.kind === 'updated') {
  console.log(update.result.status)
  console.log(update.result.diagnostics)
  console.log(update.result.findings)
}
```

The example assumes an existing project analyzer.

The update kind describes whether a completed project result
is available. The analysis status describes the outcome of
that result.

A superseded update does not provide a completed project result.

See [incremental analysis](/docs/programmatic/incremental) for
overlapping requests and document updates.

## Inspect diagnostics

Diagnostics describe analysis problems, unsupported capabilities,
and other relevant limitations.

They can include information about the diagnostic source,
severity, code, message, and associated source locations.

```typescript
const update = await analyzer.analyze()

if (update.kind === 'updated') {
  for (const diagnostic of update.result.diagnostics) {
    console.log(diagnostic.severity)
    console.log(diagnostic.code)
    console.log(diagnostic.message)
  }
}
```

Diagnostic severity helps consumers distinguish errors,
warnings, and informational messages.

Diagnostic codes can help integrations identify particular
diagnostic categories without interpreting human-readable
message text.

Do not assume that every diagnostic has an associated source
location.

## Distinguish acquisition from analysis

When using the Node.js filesystem integration, diagnostics
are available at two separate stages.

| Stage                  | Diagnostic collection       |
| ---------------------- | --------------------------- |
| Filesystem acquisition | `snapshot.diagnostics`      |
| Project analysis       | `update.result.diagnostics` |

Filesystem diagnostics can describe unavailable files,
unsupported filesystem entries, and configured file size limits.

Project analysis diagnostics can describe parser problems,
unsupported analysis capabilities, and unresolved resources.

Inspect both collections. A complete project analysis result
does not guarantee that filesystem acquisition was complete.

## Consume normalized findings

Project analysis exposes normalized findings through the
`findings` and `contextualFindings` collections.

```typescript
const update = await analyzer.analyze()

if (update.kind === 'updated') {
  const { findings } = update.result

  console.log(findings.styleRules)
  console.log(findings.embeddedStyleBlocks)
  console.log(findings.classes)
  console.log(findings.components)
  console.log(findings.components.inlineStyles)
  console.log(findings.customProperties)
  console.log(findings.potentialStyleConflicts)
}
```

The shared finding categories allow integrations to consume
analysis information independently of concrete language parsers.

| Category                  | Purpose                                                            |
| ------------------------- | ------------------------------------------------------------------ |
| Style rules               | Normalized selectors, declarations, and styling contexts.          |
| Embedded style blocks     | Stylesheet fragments discovered within framework documents.        |
| Classes                   | Class definitions, references, and potential relationships.        |
| Components                | Component declarations, authored references and inline styles.     |
| Inline styles             | Authored inline style findings.                                    |
| Custom properties         | Definitions, references, and dependency information.               |
| Potential style conflicts | Declarations that may compete under supported analysis conditions. |

## Investigate class relationships

Class findings distinguish between authored definitions,
authored references, and inferred relationships.

```typescript
const update = await analyzer.analyze()

if (update.kind === 'updated') {
  const { classes } = update.result.findings

  console.log(classes.definitions)
  console.log(classes.references)
  console.log(classes.relationships)
}
```

A relationship between a class definition and reference does
not establish that a complete CSS selector matches a rendered
element.

An unmatched reference does not necessarily indicate an error.
Its definition may exist outside the available source documents
or depend on unsupported analysis capabilities.

See [finding class usages](/docs/guides/class-usages) for
practical investigation guidance.

## Investigate component findings

Component findings describe recognizable source-level component
declarations and authored component references.

```typescript
const update = await analyzer.analyze()

if (update.kind === 'updated') {
  const { components } = update.result.findings

  console.log(components.declarations)
  console.log(components.references)
}
```

Component findings retain original source locations and
available analysis evidence.

Class references, markup elements and stylesheet resource
information can retain available component ownership.

The owning component declaration can reside in a different
source document.

These findings do not establish resolved component references,
runtime instances or component hierarchy.

## Investigate component styling relationships

Component-oriented queries connect authored consumption evidence
with associated styling resources and contextual relationships.

```typescript
import {
  findComponentResources,
  findComponentConsumption,
  findComponentStylingFindings,
  findComponentClassRelationships,
  findComponentCustomPropertyDependencies,
  findPotentialComponentStyleOverrides,
} from '@deansu/core'

const update = await analyzer.analyze()

if (update.kind === 'updated') {
  const project = update.result

  for (const component of project.contextualFindings.components.declarations) {
    const location = component.location

    console.log(findComponentResources(project, location))
    console.log(findComponentConsumption(project.contextualFindings, location))
    console.log(findComponentStylingFindings(project, location))
    console.log(findComponentClassRelationships(project, location))
    console.log(findComponentCustomPropertyDependencies(project, location))
    console.log(findPotentialComponentStyleOverrides(project, location))
  }
}
```

The example assumes an existing project analyzer with the
appropriate framework and styling adapters registered.

Resource associations identify embedded stylesheets, external
stylesheets, imported stylesheets and external templates
explicitly associated with a component.

Consumption findings include authored class references,
component references and inline styles.

Associated styling findings include normalized rules,
class definitions, custom property definitions and
custom property references.

Equivalent styling interpretations are deduplicated without
discarding individual resource occurrences.

### Interpret styling scope compatibility

Component class relationships and potential external style
overrides include a compatibility classification.

| Compatibility | Meaning                                                                 |
| ------------- | ----------------------------------------------------------------------- |
| `potential`   | Available scope information does not exclude the relationship.          |
| `restricted`  | Available scope information indicates a styling boundary restriction.   |
| `uncertain`   | Available scope information is insufficient to establish compatibility. |

Restricted and uncertain relationships remain available
for investigation.

Component class relationships also retain relevant contextual
selector boundary evidence when available.

CSS Modules, CSS scoping and unknown styling contexts can
introduce uncertainty. Known Shadow DOM consumer context
can be supplied explicitly to the class relationship and
external override queries.

Compatibility does not establish runtime selector matching
or stylesheet applicability.

### Interpret dependencies and external overrides

Component custom property dependencies involve definitions
or references in the component's associated styling findings.

These dependencies can extend beyond associated resources.
They do not establish runtime inheritance or effective values.

Potential external style overrides identify competing
declarations where one candidate belongs to the component's
associated styling interpretations and the other does not.

External styles are not inherently incorrect. These findings
do not establish cascade winners or confirmed runtime overrides.

See the [core API reference](/docs/packages/core) for the
available component query functions.

## Investigate inline styles

Inline style findings describe authored styling associated
with markup elements.

```typescript
const update = await analyzer.analyze()

if (update.kind === 'updated') {
  console.log(update.result.findings.components.inlineStyles)
}
```

Entries can contain static property values, unresolved property
values or unresolved expressions.

These findings do not establish effective runtime declarations
or computed styles.

Aggregate component and inline style collections contain the
available findings from successful and partial framework analysis.

An empty aggregate collection does not establish that every
registered adapter supports the corresponding discovery capability.

Inspect individual framework analysis results when this
distinction is relevant.

See [analysis finding contracts](/docs/packages/contracts/findings)
for the shared finding types.

## Investigate custom properties

Custom property findings describe authored definitions,
references, and potential dependencies.

```typescript
const update = await analyzer.analyze()

if (update.kind === 'updated') {
  const { customProperties } = update.result.findings

  console.log(customProperties.definitions)
  console.log(customProperties.references)
}
```

Custom property relationships do not establish which definition
provides the effective runtime value.

Inheritance, cascade order, conditional declarations, and
styling scopes can affect runtime resolution.

See [tracing custom properties](/docs/guides/custom-properties)
for practical investigation guidance.

## Investigate potential style conflicts

Potential style conflicts identify declarations that may
compete under supported static analysis conditions.

They are investigation candidates, not confirmed styling errors.

Use the associated source information and styling contexts
to investigate the relevant declarations.

See [investigating style conflicts](/docs/guides/style-conflicts)
for guidance on declaration priority and runtime verification.

## Interpret contextual findings

The `contextualFindings` collection includes additional
contextual stylesheet interpretations.

Contextual stylesheet interpretations preserve applicable
styling scopes and original source locations.

Inspect external stylesheet references and import origins for
available component ownership.

Component ownership is independent of styling scope.

Multiple findings at the same source location can represent
different styling contexts.

Multiple components can also reference the same external template.
Their class references can share source locations while retaining
distinct component ownership.

Do not deduplicate contextual findings solely by source location
when their distinct contexts are relevant to your integration.

See [programmatic project analysis](/docs/programmatic/projects)
for the distinction between aggregate finding collections.

## Navigate to source locations

Source locations associate findings with their original
document URI and source range.

Source positions include offsets, lines, and columns.

Offsets use zero-based UTF-16 code units. Lines and columns
are also zero-based.

Range starts are inclusive and range ends are exclusive.

The CLI's human-readable output uses one-based line and column
numbers for display.

Use the original analyzed source text when interpreting
source ranges.

Locations can refer to embedded source content or external
resources without replacing their original document identity.

Decoded template and stylesheet content can retain locations
in its original escaped source representation.

The length of a decoded class name or declaration value does
not necessarily equal the length of its authored source range.

Consumers are responsible for translating source positions
into the conventions required by their own editor or interface.

## Understand analysis evidence

Deansu distinguishes between information discovered directly
in source documents, relationships inferred through static
analysis, and information confirmed through runtime observation.

The current analysis packages perform static source analysis.

A discovered declaration, inferred dependency, or potential
conflict does not establish a computed browser style.

Present inferred findings as potential relationships rather
than confirmed runtime behavior.

## Handle failures

Expected analysis problems can be represented through
analysis status and diagnostics.

Invalid API configuration or unexpected execution failures
can also result in exceptions or rejected promises.

Consumers should handle both structured analysis outcomes
and exceptions at their integration boundary.

Partial findings can remain useful when their limitations
are clearly communicated.

## Current limitations

Analysis results do not currently provide complete runtime
selector matching, component hierarchy, stylesheet
applicability, or computed browser styles.

Consumers should retain relevant diagnostics and contextual
information when presenting findings to users.
