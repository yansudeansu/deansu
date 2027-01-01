/**
 * Bounded literal support for the initial substitution implementation.
 *
 * Complex token sequences and functions are deliberately deferred.
 * Supporting substitution does not establish consumer property validity.
 */
export function isSupportedCustomPropertyLiteral(value: string): boolean {
  return (
    value === '' ||
    /^(?:#[0-9a-f]+|[+-]?(?:\d+(?:\.\d+)?|\.\d+)(?:[a-z]+|%)?|[a-z][a-z0-9-]*)$/i.test(value)
  )
}
