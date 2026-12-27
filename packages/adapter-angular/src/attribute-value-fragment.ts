import type { AngularAttributeValueSource } from './attribute-value-mapping.js'

function isValidRange(start: number, end: number, length: number): boolean {
  return (
    Number.isInteger(start) && Number.isInteger(end) && start >= 0 && start <= end && end <= length
  )
}

export function createAttributeValueFragment(
  source: AngularAttributeValueSource,
  start: number,
  end: number,
): AngularAttributeValueSource | undefined {
  if (!isValidRange(start, end, source.value.length)) {
    return undefined
  }

  const value = source.value.slice(start, end)

  function validateRange(from: number, to: number): void {
    if (!isValidRange(from, to, value.length)) {
      throw new RangeError('Location is outside the Angular attribute value fragment')
    }
  }

  return {
    value,
    location(from, to) {
      validateRange(from, to)

      return source.location(start + from, start + to)
    },
    read(from, to) {
      validateRange(from, to)

      return source.read(start + from, start + to)
    },
  }
}
