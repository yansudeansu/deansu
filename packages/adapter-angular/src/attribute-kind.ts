export type AngularAttributeKind =
  | 'static'
  | 'binding'
  | 'two-way'
  | 'event'
  | 'reference'
  | 'variable'
  | 'structural'
  | 'animation'
  | 'internationalization'
  | 'interpolation'

export function classifyAttributeSyntax(name: string, value: string): AngularAttributeKind {
  if (name === 'i18n' || name.startsWith('i18n-')) {
    return 'internationalization'
  }

  if (name.startsWith('[(') || name.startsWith('bindon-')) {
    return 'two-way'
  }

  if (name.startsWith('[@') || name.startsWith('bind-@') || name.startsWith('@')) {
    return 'animation'
  }

  if (name.startsWith('[') || name.startsWith('bind-')) {
    return 'binding'
  }

  if (name.startsWith('(') || name.startsWith('on-')) {
    return 'event'
  }

  if (name.startsWith('#') || name.startsWith('ref-')) {
    return 'reference'
  }

  if (name.startsWith('let-')) {
    return 'variable'
  }

  if (name.startsWith('*')) {
    return 'structural'
  }

  if (value.includes('{{')) {
    return 'interpolation'
  }

  return 'static'
}
