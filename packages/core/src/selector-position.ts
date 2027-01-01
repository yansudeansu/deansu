/**
 * Evaluates a CSS An+B formula against a one-based element position.
 *
 * Undefined indicates unsupported numeric evidence.
 * BigInt keeps intermediate arithmetic exact without changing
 * the public numeric selector representation.
 */
export function matchesSelectorPosition(
  position: number,
  a: number,
  b: number,
): boolean | undefined {
  if (
    !Number.isSafeInteger(position) ||
    position < 1 ||
    !Number.isSafeInteger(a) ||
    !Number.isSafeInteger(b)
  ) {
    return undefined
  }

  if (a === 0) {
    return position === b
  }

  const difference = BigInt(position) - BigInt(b)
  const coefficient = BigInt(a)

  return difference % coefficient === 0n && difference / coefficient >= 0n
}

/**
 * Describes how a positional formula applies to an inclusive range.
 *
 * The range conservatively represents possible element positions.
 * Undefined indicates unsupported numeric evidence.
 */
export function evaluateSelectorPositionRange(
  minimum: number,
  maximum: number,
  a: number,
  b: number,
): 'all' | 'some' | 'none' | undefined {
  if (
    !Number.isSafeInteger(minimum) ||
    !Number.isSafeInteger(maximum) ||
    minimum < 1 ||
    maximum < minimum ||
    !Number.isSafeInteger(a) ||
    !Number.isSafeInteger(b)
  ) {
    return undefined
  }

  if (minimum === maximum) {
    return matchesSelectorPosition(minimum, a, b) ? 'all' : 'none'
  }

  const lower = BigInt(minimum)
  const upper = BigInt(maximum)
  const offset = BigInt(b)
  const coefficient = BigInt(a)

  if (coefficient === 0n) {
    return offset >= lower && offset <= upper ? 'some' : 'none'
  }

  const step = coefficient > 0n ? coefficient : -coefficient

  const start = coefficient > 0n && offset > lower ? offset : lower
  const end = coefficient < 0n && offset < upper ? offset : upper

  if (start > end) {
    return 'none'
  }

  const remainder = (((offset - start) % step) + step) % step
  const first = start + remainder

  if (first > end) {
    return 'none'
  }

  const matchingCount = (end - first) / step + 1n
  const rangeSize = upper - lower + 1n

  return matchingCount === rangeSize ? 'all' : 'some'
}
