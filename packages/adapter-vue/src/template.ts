import type {
  AnalysisDiagnostic,
  ExternalTemplateReference,
  SourceLocation,
} from '@deansu/contracts'
import { NodeTypes } from '@vue/compiler-dom'
import type { RootNode } from '@vue/compiler-dom'
import type { SFCDescriptor } from '@vue/compiler-sfc'
import { normalizeAttributes } from './attribute.js'
import type { VueSource } from './source.js'

interface TemplateDiscoveryResult {
  readonly externalTemplateReferences: readonly ExternalTemplateReference[]
  readonly diagnostics: readonly AnalysisDiagnostic[]
}

export function discoverTemplates(
  descriptor: SFCDescriptor,
  root: RootNode,
  source: VueSource,
  component: SourceLocation,
): TemplateDiscoveryResult {
  const template = descriptor.template

  if (!template || !Object.hasOwn(template.attrs, 'src')) {
    return {
      externalTemplateReferences: [],
      diagnostics: [],
    }
  }

  const location = source.location(template.loc.start.offset, template.loc.end.offset)

  const element = root.children.find(
    (candidate) =>
      candidate.type === NodeTypes.ELEMENT &&
      candidate.tag === 'template' &&
      candidate.loc.start.offset <= template.loc.start.offset &&
      candidate.loc.end.offset >= template.loc.end.offset,
  )

  const attribute =
    element?.type === NodeTypes.ELEMENT
      ? normalizeAttributes(element, source).find((candidate) => candidate.name === 'src')
      : undefined

  if (
    !attribute?.location ||
    !attribute.valueLocation ||
    !attribute.value.trim() ||
    attribute.value !== template.src
  ) {
    return {
      externalTemplateReferences: [],
      diagnostics: [
        {
          code: 'vue-template-source-unavailable',
          severity: 'warning',
          message: 'Unable to identify a valid external template reference',
          source: 'vue',
          location: attribute?.location ?? location,
        },
      ],
    }
  }

  return {
    externalTemplateReferences: [
      {
        specifier: attribute.value,
        ...(template.lang ? { languageId: template.lang.toLowerCase() } : {}),
        location: attribute.location,
        specifierLocation: attribute.valueLocation,
        component,
      },
    ],
    diagnostics: [],
  }
}
