type PrimitiveClassValue = string | number | boolean | bigint | null | undefined

/**
 * Converts a known primitive passed through Angular's class-map
 * interception into the string accepted by the NgClass class input.
 *
 * Undefined denotes an unsupported conversion, not an empty class list.
 * A null prefix denotes the absence of compiled static classes.
 */
export function convertInterceptedClassValue(
  value: PrimitiveClassValue,
  staticPrefix: string | null,
): string | undefined {
  if (staticPrefix !== null) {
    const suffix = value ? value : ''

    if (staticPrefix.length > 0) {
      return suffix ? `${staticPrefix} ${suffix}` : staticPrefix
    }

    return typeof suffix === 'string' ? suffix : undefined
  }

  if (value == null) {
    return ''
  }

  return typeof value === 'string' ? value : undefined
}
