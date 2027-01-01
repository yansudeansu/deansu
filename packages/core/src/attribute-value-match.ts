import type { SelectorAttributeOperator } from '@deansu/contracts'

import { asciiLowercase } from './ascii.js'

/**
 * Compares established attribute values using CSS selector semantics.
 *
 * The caller determines case sensitivity from the selector and
 * document language. Attribute presence is evaluated separately.
 */
export function matchesAttributeValue(
  actual: string,
  operator: SelectorAttributeOperator,
  expected: string,
  asciiInsensitive: boolean,
): boolean {
  if (asciiInsensitive) {
    actual = asciiLowercase(actual)
    expected = asciiLowercase(expected)
  }

  switch (operator) {
    case '=':
      return actual === expected

    case '~=':
      return (
        expected.length > 0 &&
        !/[\t\n\f\r ]/.test(expected) &&
        actual.split(/[\t\n\f\r ]+/).includes(expected)
      )

    case '|=':
      return actual === expected || actual.startsWith(`${expected}-`)

    case '^=':
      return expected.length > 0 && actual.startsWith(expected)

    case '$=':
      return expected.length > 0 && actual.endsWith(expected)

    case '*=':
      return expected.length > 0 && actual.includes(expected)
  }
}
