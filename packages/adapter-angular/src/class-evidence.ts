import { createClassEvidence } from '@deansu/adapter-utils'
import type { MarkupClassEvidence } from '@deansu/contracts'
import type { AngularAttributeResolution } from './attribute-resolution.js'
import { identifyAuthoredClassTarget } from './authored-class-target.js'
import {
  analyzeClassAttributeReplacement,
  analyzeClassBindingContribution,
} from './class-binding.js'
import type { ClassBindingScope } from './class-binding-scope.js'
import { identifyClassBindingTarget } from './class-binding-target.js'
import {
  classContributionEvidence,
  createNgClassStringContribution,
  resolveNativeClassEvidence,
  type ClassContribution,
} from './class-contribution.js'
import { analyzeClassToggleContribution } from './class-toggle.js'
import { resolveCombinedClassEvidence } from './combined-class-evidence.js'
import { resolveNativeToggleWrites } from './native-class-writes.js'
import { resolveNgClassRawKeys } from './ng-class-contribution.js'
import type { AngularTemplateSource } from './template-source-mapping.js'

export function analyzeElementClassEvidence(
  resolutions: readonly AngularAttributeResolution[],
  source: AngularTemplateSource,
  classBindingScope: ClassBindingScope = 'unknown',
  staticClassPrefix?: string | null,
): MarkupClassEvidence {
  const staticValues: string[] = []
  const nativeMaps: ClassContribution[] = []
  const interceptedInitialClasses: ClassContribution[] = []
  const directiveInputs: ClassContribution[] = []
  const toggles: ClassContribution[] = []
  const replacements: MarkupClassEvidence[] = []
  const candidateNames = new Set<string>()

  let uncertain = false

  function remember(evidence: MarkupClassEvidence): void {
    for (const name of [...evidence.established, ...evidence.possible]) {
      candidateNames.add(name)
    }
  }

  for (const resolution of resolutions) {
    if (resolution.status === 'static') {
      if (resolution.attribute.name === 'class') {
        staticValues.push(resolution.attribute.value)
      } else if (resolution.attribute.name === 'ngClass' && classBindingScope !== 'native') {
        const contribution = createNgClassStringContribution(resolution.attribute.value)

        directiveInputs.push(contribution)
        remember(classContributionEvidence(contribution))

        if (classBindingScope !== 'ng-class') {
          uncertain = true
        }
      }

      continue
    }

    if (resolution.status === 'excluded') {
      continue
    }

    const { attribute, kind, correlation } = resolution
    const authoredTarget = identifyAuthoredClassTarget(attribute.name, kind)
    const resolvedTarget =
      correlation.status === 'resolved'
        ? identifyClassBindingTarget(correlation.binding)
        : undefined

    if (authoredTarget === undefined && resolvedTarget === undefined) {
      continue
    }

    if (
      authoredTarget === undefined ||
      authoredTarget === 'unsupported' ||
      authoredTarget !== resolvedTarget
    ) {
      uncertain = true
      continue
    }

    if (authoredTarget === 'class-attribute') {
      const replacement = analyzeClassAttributeReplacement(resolution, source)

      if (replacement === undefined) {
        uncertain = true
      } else {
        replacements.push(replacement)
        remember(replacement)
      }

      continue
    }

    if (authoredTarget === 'class-toggle') {
      const toggle = analyzeClassToggleContribution(resolution, source)

      if (toggle === undefined) {
        uncertain = true
      } else {
        toggles.push(toggle)
        remember(classContributionEvidence(toggle))
      }

      continue
    }

    const contribution = analyzeClassBindingContribution(
      resolution,
      source,
      classBindingScope === 'ng-class' && authoredTarget === 'class-value'
        ? { staticPrefix: staticClassPrefix }
        : undefined,
    )

    if (contribution === undefined) {
      uncertain = true
      continue
    }

    if (authoredTarget === 'ng-class') {
      directiveInputs.push(contribution)
    } else if (classBindingScope === 'ng-class') {
      interceptedInitialClasses.push(contribution)
    } else {
      nativeMaps.push(contribution)
    }

    remember(classContributionEvidence(contribution))

    if (classBindingScope === 'unknown' && authoredTarget === 'class-value') {
      const intercepted = analyzeClassBindingContribution(resolution, source, {
        staticPrefix: staticClassPrefix,
      })

      if (intercepted !== undefined) {
        remember(classContributionEvidence(intercepted))
      }
    }

    // Template correlation alone cannot establish directive
    // availability or exclude class-input interception.
    if (
      classBindingScope === 'unknown' ||
      (classBindingScope === 'native' && authoredTarget !== 'class-value')
    ) {
      uncertain = true
    }
  }

  const baseline = createClassEvidence(
    staticClassPrefix === undefined ? staticValues : [staticClassPrefix ?? ''],
    [],
    true,
  )

  remember(baseline)

  const mapCount = nativeMaps.length + interceptedInitialClasses.length + directiveInputs.length

  if (
    (staticValues.length > 1 && staticClassPrefix === undefined) ||
    nativeMaps.length > 1 ||
    interceptedInitialClasses.length > 1 ||
    directiveInputs.length > 1 ||
    replacements.length > 1 ||
    (replacements.length > 0 &&
      (mapCount > 0 || toggles.length > 0 || classBindingScope === 'ng-class'))
  ) {
    uncertain = true
  }

  const toggleNames = new Set<string>()

  for (const toggle of toggles) {
    for (const name of toggle.operations.keys()) {
      if (toggleNames.has(name)) {
        uncertain = true
      }

      toggleNames.add(name)
    }
  }

  if (uncertain) {
    return createClassEvidence([], [...candidateNames], false)
  }

  const replacement = replacements[0]

  if (replacement !== undefined) {
    return replacement
  }

  if (classBindingScope === 'ng-class') {
    if (staticClassPrefix === undefined) {
      return createClassEvidence([], [...candidateNames], false)
    }

    const initial =
      interceptedInitialClasses[0] ?? createNgClassStringContribution(staticClassPrefix ?? '')
    const directive = directiveInputs[0] ?? createNgClassStringContribution('')

    const rawKeys = resolveNgClassRawKeys(initial, directive)
    const nativeWrites = resolveNativeToggleWrites(baseline, toggles)
    const evidence = resolveCombinedClassEvidence(baseline, rawKeys, nativeWrites)

    if (!evidence.complete) {
      return createClassEvidence(
        evidence.established,
        [...evidence.possible, ...candidateNames],
        false,
      )
    }

    return evidence
  }

  return resolveNativeClassEvidence(baseline, nativeMaps, toggles)
}
