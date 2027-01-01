import type { SvelteTemplateElement } from './template.js'

export function isEstablishedNativeElement(element: SvelteTemplateElement): boolean {
  return (
    element.type === 'RegularElement' &&
    !element.name.includes('-') &&
    !element.attributes.some(
      (attribute) => attribute.type === 'Attribute' && attribute.name.toLowerCase() === 'is',
    )
  )
}
