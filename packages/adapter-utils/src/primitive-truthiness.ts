export type ExpressionTruthiness = 'truthy' | 'falsy' | 'unknown'

export function classifyPrimitiveTruthiness(value: unknown): ExpressionTruthiness {
  if (value === null || value === undefined) {
    return 'falsy'
  }

  switch (typeof value) {
    case 'boolean':
    case 'number':
    case 'string':
    case 'bigint':
      return value ? 'truthy' : 'falsy'
    default:
      return 'unknown'
  }
}
