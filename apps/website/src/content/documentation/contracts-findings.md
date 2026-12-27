---
title: Analysis finding contracts
label: Analysis findings
description: Understand class relationships, custom property dependencies, potential style conflicts and framework boundaries.
keywords:
  - ClassDefinition
  - ClassReference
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

A class relationship does not establish a complete selector
match or runtime style applicability.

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

| Export                    | Purpose                                                        |
| ------------------------- | -------------------------------------------------------------- |
| `SelectorBoundary`        | Framework-specific interpretation of potential selector reach. |
| `ScopeAttributeCandidate` | Attribute resembling a framework-generated scope marker.       |
| `StyleBoundaryFindings`   | Discovered selector boundaries and scope attribute candidates. |

Selector boundary kinds include `deep`, `global` and `slotted`.

A scope attribute candidate does not establish generated
provenance or confirmed component ownership.

These findings describe potential styling relationships rather
than runtime selector matches.
