---
title: Analysis finding contracts
label: Analysis findings
description: Understand class relationships, custom property dependencies, potential style conflicts and framework boundaries.
keywords:
  - ClassDefinition
  - ClassReference
  - ComponentDeclaration
  - ComponentReference
  - InlineStyleFinding
  - CustomPropertyFindings
  - CustomPropertyDependency
  - PotentialStyleConflict
  - SelectorBoundary
  - StyleBoundaryFindings
---

Finding contracts describe source-level occurrences and relationships discovered during analysis.

## Class findings

| Export                       | Purpose                                                                   |
| ---------------------------- | ------------------------------------------------------------------------- |
| `ClassDefinition`            | Authored class selector occurrence.                                       |
| `ClassReference`             | Static, possible or unresolved class reference.                           |
| `ClassReferenceRelationship` | Evidence-supported relationship between a definition and named reference. |

Static and possible references contain a class name.

Unresolved references retain an expression rather than a
known class name.

Consumers can distinguish these cases through the reference
kind.

Class references can retain available component ownership.
The component declaration can reside in a different source
document from the reference.

A class relationship does not establish a complete selector
match or runtime style applicability.

## Component findings

| Export                 | Purpose                                                       |
| ---------------------- | ------------------------------------------------------------- |
| `ComponentDeclaration` | A statically recognizable source-level component declaration. |
| `ComponentReference`   | An authored reference to a potential component.               |

Component declarations retain original source locations,
available names and analysis evidence.

Component references retain their authored names, source
locations, available component ownership and analysis evidence.

Framework analysis and contextual external template analysis
can expose authored component references through their optional
`componentReferences` properties.

An unavailable collection is distinct from an available empty
collection.

References from shared external templates can retain different
component owners at the same original source location.

Component ownership refers to the source location of the
owning component declaration.

The core component queries use the document URI and source
range to identify declarations. Multiple components can
therefore retain distinct identities within the same document.

Unavailable ownership does not imply ownership by another
component in the same document.

A component reference does not establish a resolved declaration
or runtime component hierarchy.

See [analysis results and diagnostics](/docs/programmatic/results)
for component ownership and relationship queries.

## Inline style findings

The `InlineStyleFinding` contract represents authored inline
styling associated with a markup element.

Findings distinguish static property values from unresolved
property values and expressions.

See the [normalized styling model](/docs/packages/contracts/styling)
for inline style entries and source locations.

## Custom property findings

| Export                     | Purpose                                                  |
| -------------------------- | -------------------------------------------------------- |
| `CustomPropertyDefinition` | Authored custom property declaration.                    |
| `CustomPropertyReference`  | Reference within a declaration value.                    |
| `CustomPropertyFallback`   | Authored fallback text and location.                     |
| `CustomPropertyContext`    | Surrounding selectors and styling contexts.              |
| `CustomPropertyFindings`   | Discovered definitions and references.                   |
| `CustomPropertyDependency` | Potential dependency between a reference and definition. |

Custom property names retain their decoded, case-sensitive
identity.

References preserve the complete var() expression location
and the referenced property name location.

An absent fallback is different from an explicitly empty
fallback.

Potential dependencies do not identify the definition that
supplies a computed runtime value.

## Style conflict findings

| Export                          | Purpose                                                     |
| ------------------------------- | ----------------------------------------------------------- |
| `StyleConflictCandidate`        | Declaration associated with a selector and rule.            |
| `StyleConflictComparison`       | First, second, equal or unknown comparison result.          |
| `StyleConflictConditionOverlap` | Relationship between candidate conditional contexts.        |
| `PotentialStyleConflict`        | Potentially competing declarations and supporting evidence. |

Conflict comparisons describe available static evidence.

They do not identify a confirmed cascade winner.

## Framework styling boundaries

| Export                    | Purpose                                                                                           |
| ------------------------- | ------------------------------------------------------------------------------------------------- |
| `SelectorBoundary`        | Framework-specific interpretation of a selector's relationship to its enclosing styling boundary. |
| `ScopeAttributeCandidate` | Attribute resembling a framework-generated scope marker.                                          |
| `StyleBoundaryFindings`   | Discovered selector boundaries and scope attribute candidates.                                    |

Selector boundary kinds include `deep`, `global`, `slotted`,
`host` and `host-context`.

Boundary findings describe inferred styling context rather than
confirmed runtime selector applicability. Host and host-context
findings do not establish cross-component styling relationships.

Contextual component class relationship queries use boundary
evidence associated with the relevant styling interpretation
and class occurrence.

Argument-based boundary relationships require an available
argument source location. Discovering boundary syntax alone
does not establish such a relationship.

A scope attribute candidate does not establish generated
provenance or confirmed component ownership.

These findings describe potential styling relationships rather
than runtime selector matches.
