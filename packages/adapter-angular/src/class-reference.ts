import type { AnalysisDiagnostic, ClassReference, SourceLocation } from '@deansu/contracts'
import type { AngularAttributeResolution } from './attribute-resolution.js'
import { identifyAuthoredClassTarget } from './authored-class-target.js'
import type { ClassBindingScope } from './class-binding-scope.js'
import { extractClassBinding } from './class-binding.js'
import { identifyClassBindingTarget } from './class-binding-target.js'
import { extractClassToggle } from './class-toggle.js'
import { extractStaticClasses } from './static-class.js'
import type { AngularTemplateSource } from './template-source-mapping.js'
import { extractUnresolvedClassBinding } from './unresolved-class-binding.js'

interface ClassReferenceResult {
  readonly classReferences: readonly ClassReference[]
  readonly diagnostics: readonly AnalysisDiagnostic[]
}

export function extractClassReferences(
  resolution: AngularAttributeResolution,
  source: AngularTemplateSource,
  component?: SourceLocation,
  classBindingScope?: ClassBindingScope,
  staticClassPrefix?: string | null,
): ClassReferenceResult {
  if (resolution.status === 'static') {
    return extractStaticClasses(resolution, source, component, classBindingScope, staticClassPrefix)
  }

  if (resolution.status === 'excluded') {
    return {
      classReferences: [],
      diagnostics: [],
    }
  }

  const { attribute, kind, correlation } = resolution
  const target = identifyAuthoredClassTarget(attribute.name, kind)

  if (target === undefined || (target === 'ng-class' && classBindingScope === 'native')) {
    return {
      classReferences: [],
      diagnostics: [],
    }
  }

  if (
    target === 'unsupported' ||
    correlation.status !== 'resolved' ||
    identifyClassBindingTarget(correlation.binding) !== target
  ) {
    return {
      classReferences: extractUnresolvedClassBinding(resolution, source, component),
      diagnostics: [],
    }
  }

  const classReferences =
    target === 'class-toggle'
      ? extractClassToggle(resolution, source, component)
      : extractClassBinding(resolution, source, component, classBindingScope)

  return {
    classReferences:
      target === 'ng-class' && classBindingScope === 'unknown'
        ? classReferences.map((reference): ClassReference =>
            reference.kind === 'static' ? { ...reference, kind: 'possible' } : reference,
          )
        : classReferences,
    diagnostics: [],
  }
}
