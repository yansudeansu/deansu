import { LiteralPrimitive, ParenthesizedExpression, type AST } from '@angular/compiler'
import { createClassEvidence } from '@deansu/adapter-utils'
import type { MarkupClassEvidence } from '@deansu/contracts'

import { classifyExpressionTruthiness } from './expression-truthiness.js'

const maxExpressionDepth = 64

export type ClassOperation = 'enable' | 'disable' | 'defer'

export interface RawClassContribution {
  readonly operations: ReadonlyMap<string, readonly ClassOperation[]>
  readonly complete: boolean
}

export interface ClassContribution {
  readonly operations: ReadonlyMap<string, readonly ClassOperation[]>
  readonly complete: boolean
  readonly rawKeys?: RawClassContribution
}

const unknownOperations: readonly ClassOperation[] = ['enable', 'disable', 'defer']

const deferredOperations: readonly ClassOperation[] = ['defer']

function operationsFor(contribution: ClassContribution, name: string): readonly ClassOperation[] {
  return (
    contribution.operations.get(name) ??
    (contribution.complete ? deferredOperations : unknownOperations)
  )
}

export function mergeAlternativeClassContributions(
  alternatives: readonly ClassContribution[],
): ClassContribution {
  const names = new Set(alternatives.flatMap((alternative) => [...alternative.operations.keys()]))
  const operations = new Map<string, readonly ClassOperation[]>()

  for (const name of names) {
    operations.set(name, [
      ...new Set(alternatives.flatMap((alternative) => operationsFor(alternative, name))),
    ])
  }

  return {
    operations,
    complete: alternatives.length > 0 && alternatives.every((alternative) => alternative.complete),
    ...(alternatives.some((alternative) => alternative.rawKeys !== undefined)
      ? {
          rawKeys: mergeAlternativeClassContributions(
            alternatives.map(
              (alternative) =>
                alternative.rawKeys ?? {
                  operations: new Map(),
                  complete: false,
                },
            ),
          ),
        }
      : {}),
  }
}

export function resolveClassContributions(
  lower: ClassContribution,
  higher: ClassContribution,
): ClassContribution {
  const names = new Set([...lower.operations.keys(), ...higher.operations.keys()])
  const operations = new Map<string, readonly ClassOperation[]>()

  for (const name of names) {
    const resolved = new Set<ClassOperation>()

    for (const operation of operationsFor(higher, name)) {
      if (operation === 'defer') {
        for (const fallback of operationsFor(lower, name)) {
          resolved.add(fallback)
        }
      } else {
        resolved.add(operation)
      }
    }

    operations.set(name, [...resolved])
  }

  return {
    operations,
    complete: lower.complete && higher.complete,
  }
}

export function classContributionEvidence(contribution: ClassContribution): MarkupClassEvidence {
  const established: string[] = []
  const possible: string[] = []

  for (const [name, operations] of contribution.operations) {
    if (operations.length === 1 && operations[0] === 'enable') {
      established.push(name)
    } else if (operations.includes('enable')) {
      possible.push(name)
    }
  }

  return createClassEvidence(established, possible, contribution.complete)
}

export function classifyClassOperations(
  expression: AST,
  mode: 'native' | 'ng-class',
): readonly ClassOperation[] {
  let current = expression
  let depth = 0

  while (current instanceof ParenthesizedExpression) {
    if (depth >= maxExpressionDepth) {
      return mode === 'native' ? unknownOperations : ['enable', 'disable']
    }

    current = current.expression
    depth += 1
  }

  if (mode === 'native' && current instanceof LiteralPrimitive && current.value === undefined) {
    return deferredOperations
  }

  const truthiness = classifyExpressionTruthiness(current)

  switch (truthiness) {
    case 'truthy':
      return ['enable']
    case 'falsy':
      return ['disable']
    case 'unknown':
      return mode === 'native' ? unknownOperations : ['enable', 'disable']
  }
}

export function contributionFromEvidence(evidence: MarkupClassEvidence): ClassContribution {
  const operations = new Map<string, readonly ClassOperation[]>()

  for (const name of evidence.established) {
    operations.set(name, ['enable'])
  }

  for (const name of evidence.possible) {
    operations.set(name, ['enable', 'defer'])
  }

  return { operations, complete: evidence.complete }
}

/**
 * Creates directive input evidence from an established string value.
 * NgClass splits string inputs before tracking individual raw keys.
 */
export function createNgClassStringContribution(value: string): ClassContribution {
  const operations = new Map<string, readonly ClassOperation[]>()

  for (const name of value.trim().split(/\s+/u)) {
    if (name.length > 0) {
      operations.set(name, ['enable'])
    }
  }

  return {
    operations,
    complete: true,
    rawKeys: {
      operations: new Map(operations),
      complete: true,
    },
  }
}

/**
 * Prepends an established prefix to a directive string contribution.
 * String composition adds tokens rather than overriding their membership.
 */
export function prependNgClassStringContribution(
  prefix: string,
  contribution: ClassContribution,
): ClassContribution {
  const prefixContribution = createNgClassStringContribution(prefix)

  const operations = new Map(prefixContribution.operations)
  const rawKeys = new Map(prefixContribution.operations)

  for (const [name, contributionOperations] of contribution.operations) {
    if (!operations.has(name)) {
      operations.set(name, contributionOperations)
    }
  }

  for (const [name, contributionOperations] of contribution.rawKeys?.operations ?? []) {
    if (!rawKeys.has(name)) {
      rawKeys.set(name, contributionOperations)
    }
  }

  return {
    operations,
    complete: contribution.complete,
    rawKeys: {
      operations: rawKeys,
      complete: contribution.rawKeys?.complete ?? false,
    },
  }
}

export function resolveNativeClassEvidence(
  baseline: MarkupClassEvidence,
  maps: readonly ClassContribution[],
  toggles: readonly ClassContribution[],
): MarkupClassEvidence {
  let contribution = contributionFromEvidence(baseline)

  for (const map of maps) {
    contribution = resolveClassContributions(contribution, map)
  }

  for (const toggle of toggles) {
    contribution = resolveClassContributions(contribution, toggle)
  }

  return classContributionEvidence(contribution)
}
