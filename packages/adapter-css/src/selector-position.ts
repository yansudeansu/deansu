import type { AnPlusB, Identifier } from 'css-tree'
import { ident } from 'css-tree'

interface PositionFormula {
  readonly a: number
  readonly b: number
}

function normalizeInteger(value: string | null): number | undefined {
  if (value === null) {
    return 0
  }

  if (!/^[+-]?[0-9]+$/.test(value)) {
    return undefined
  }

  const number = Number(value)

  if (!Number.isSafeInteger(number)) {
    return undefined
  }

  return number === 0 ? 0 : number
}

export function normalizePositionFormula(
  formula: AnPlusB | Identifier,
): PositionFormula | undefined {
  if (formula.type === 'Identifier') {
    switch (ident.decode(formula.name).toLowerCase()) {
      case 'odd':
        return { a: 2, b: 1 }
      case 'even':
        return { a: 2, b: 0 }
      default:
        return undefined
    }
  }

  const a = normalizeInteger(formula.a)
  const b = normalizeInteger(formula.b)

  if (a === undefined || b === undefined) {
    return undefined
  }

  return { a, b }
}
