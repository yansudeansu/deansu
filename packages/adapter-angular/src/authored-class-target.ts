import type { AngularAttributeKind } from './attribute-kind.js'
import type { ClassBindingTarget } from './class-binding-target.js'

function identifyTarget(name: string): ClassBindingTarget | undefined {
  switch (name) {
    case 'class':
      return 'class-value'

    case 'ngClass':
      return 'ng-class'

    case 'attr.class':
      return 'class-attribute'

    default:
      return name.startsWith('class.') ? 'class-toggle' : undefined
  }
}

export function identifyAuthoredClassTarget(
  name: string,
  kind: AngularAttributeKind,
): ClassBindingTarget | undefined {
  switch (kind) {
    case 'binding':
      if (name.startsWith('[') && name.endsWith(']')) {
        return identifyTarget(name.slice(1, -1))
      }

      if (name.startsWith('bind-')) {
        return identifyTarget(name.slice(5))
      }

      return undefined

    case 'two-way': {
      let target: ClassBindingTarget | undefined

      if (name.startsWith('[(') && name.endsWith(')]')) {
        target = identifyTarget(name.slice(2, -2))
      } else if (name.startsWith('bindon-')) {
        target = identifyTarget(name.slice(7))
      }

      return target === undefined ? undefined : 'unsupported'
    }

    case 'interpolation':
      switch (name) {
        case 'class':
        case 'ngClass':
        case 'attr.class':
          return identifyTarget(name)

        default:
          return undefined
      }

    default:
      return undefined
  }
}
