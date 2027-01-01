export type ClassAttributeContext = 'html' | 'foreign' | 'unknown'

export type ClassAttributeKind = 'class' | 'coerced-class' | 'competing' | 'unrelated'

export function classifyClassAttribute(
  name: string,
  context: ClassAttributeContext,
  hasSpread: boolean,
): ClassAttributeKind {
  if (name === 'class') {
    return 'class'
  }

  const normalized = name.toLowerCase()

  if (normalized !== 'class' && normalized !== 'classname') {
    return 'unrelated'
  }

  if (context !== 'html') {
    return 'competing'
  }

  if (normalized === 'class') {
    return hasSpread ? 'competing' : 'coerced-class'
  }

  return hasSpread ? 'competing' : 'unrelated'
}
