/**
 * Describes authored custom property fallback evidence.
 */
export function describePlaygroundFallback(
  fallback: { readonly text: string } | undefined,
): string {
  if (!fallback) {
    return 'No fallback'
  }

  if (fallback.text === '') {
    return 'Empty fallback'
  }

  return fallback.text.trim() ? `Fallback: ${fallback.text.trim()}` : 'Whitespace fallback'
}
