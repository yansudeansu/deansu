import type { Attribute, TmplAstBoundAttribute } from '@angular/compiler'
import type { SourceLocation } from '@deansu/contracts'
import { identifyClassBindingTarget } from './class-binding-target.js'
import type { AngularTemplateSource } from './template-source-mapping.js'

interface ClassBindingName {
  readonly name: string
  readonly location: SourceLocation
}

export function extractClassBindingName(
  attribute: Attribute,
  binding: TmplAstBoundAttribute,
  source: AngularTemplateSource,
): ClassBindingName | undefined {
  if (identifyClassBindingTarget(binding) !== 'class-toggle') {
    return undefined
  }

  const name = binding.name

  if (name.length === 0 || /[\t\n\f\r ]/.test(name)) {
    return undefined
  }

  const span = attribute.keySpan

  if (!span) {
    return undefined
  }

  const start = span.start.offset
  const end = span.end.offset
  const authored = source.read(start, end)

  if (authored === `[class.${name}]`) {
    return {
      name,
      location: source.location(start + '[class.'.length, end - 1),
    }
  }

  if (authored === `bind-class.${name}`) {
    return {
      name,
      location: source.location(start + 'bind-class.'.length, end),
    }
  }

  return undefined
}
