import { BindingType, type TmplAstBoundAttribute } from '@angular/compiler'

export type ClassBindingTarget =
  'class-value' | 'class-attribute' | 'ng-class' | 'class-toggle' | 'unsupported'

export function identifyClassBindingTarget(
  binding: TmplAstBoundAttribute,
): ClassBindingTarget | undefined {
  switch (binding.type) {
    case BindingType.Class:
      return 'class-toggle'

    case BindingType.Property:
      if (binding.name === 'class') {
        return 'class-value'
      }

      if (binding.name === 'ngClass') {
        return 'ng-class'
      }

      return undefined

    case BindingType.Attribute:
      return binding.name === 'class' ? 'class-attribute' : undefined

    case BindingType.TwoWay:
      return binding.name === 'class' || binding.name === 'ngClass' ? 'unsupported' : undefined

    default:
      return undefined
  }
}
