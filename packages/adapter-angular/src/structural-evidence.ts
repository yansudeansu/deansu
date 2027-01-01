import { Element, type Element as AngularElement } from '@angular/compiler'
import type {
  MarkupElement,
  MarkupElementIdentity,
  MarkupStructuralEvidence,
} from '@deansu/contracts'
import type { AuthoredElement } from './authored-traversal.js'
import type { ClassBindingScope } from './class-binding-scope.js'
import { normalizeElementName } from './name.js'

const htmlNamespace = 'http://www.w3.org/1999/xhtml'

export function resolveStructuralIdentity(
  element: AngularElement,
  compilationScope: ClassBindingScope,
): MarkupElementIdentity {
  const { tagName, namespace } = normalizeElementName(element.name)

  if (
    namespace === htmlNamespace &&
    ['template', 'ng-template', 'ng-container', 'ng-content'].includes(tagName)
  ) {
    return 'special'
  }

  if (compilationScope === 'unknown' || namespace === undefined || tagName.includes('-')) {
    return 'unknown'
  }

  return 'native'
}

function hasUnresolvedContent(element: AngularElement): boolean {
  return element.attrs.some(({ name }) => {
    const normalized = name.toLowerCase()

    return (
      /innerhtml|outerhtml|textcontent|innertext|outertext/.test(normalized) ||
      normalized === 'i18n' ||
      normalized === 'ngnonbindable' ||
      normalized.startsWith('*')
    )
  })
}

function hasEstablishedChildSequence(
  element: AngularElement,
  compilationScope: ClassBindingScope,
): boolean {
  return (
    !hasUnresolvedContent(element) &&
    element.children.every((child) => {
      if (child instanceof Element) {
        return (
          resolveStructuralIdentity(child, compilationScope) === 'native' &&
          !hasUnresolvedContent(child)
        )
      }

      return ['Text', 'Comment'].includes(child.constructor.name)
    })
  )
}

export function resolveStructuralEvidence(
  authored: AuthoredElement,
  element: MarkupElement,
  compilationScope: ClassBindingScope,
): MarkupStructuralEvidence {
  const unresolved =
    authored.unknown ||
    element.identity === 'special' ||
    authored.element.attrs.some(({ name }) => /outerhtml|outertext/i.test(name))
  const native = element.identity === 'native'

  return {
    presence: unresolved
      ? 'unknown'
      : authored.conditional
        ? 'conditional'
        : native
          ? 'established'
          : 'unknown',
    multiplicity: unresolved
      ? 'unknown'
      : authored.repeated
        ? 'repeated'
        : authored.conditional || native
          ? 'single'
          : 'unknown',
    parent:
      !unresolved &&
      native &&
      authored.parent !== undefined &&
      resolveStructuralIdentity(authored.parent, compilationScope) === 'native' &&
      !hasUnresolvedContent(authored.parent)
        ? 'established'
        : 'unknown',
    children:
      !unresolved && native && hasEstablishedChildSequence(authored.element, compilationScope)
        ? 'established'
        : 'unknown',
  }
}
