import type {
  AnalysisDiagnostic,
  EmbeddedStyleBlock,
  ExternalStyleReference,
  SourceLocation,
  StyleScope,
} from '@deansu/contracts'
import { NodeTypes } from '@vue/compiler-dom'
import type { ElementNode, RootNode } from '@vue/compiler-dom'
import type { SFCDescriptor, SFCStyleBlock } from '@vue/compiler-sfc'
import { normalizeAttributes } from './attribute.js'
import type { VueSource } from './source.js'

interface StyleDiscoveryResult {
  readonly styleBlocks: readonly EmbeddedStyleBlock[]
  readonly externalStyleReferences: readonly ExternalStyleReference[]
  readonly diagnostics: readonly AnalysisDiagnostic[]
}

function createScopes(block: SFCStyleBlock, component: SourceLocation): readonly StyleScope[] {
  const scopes: StyleScope[] = []

  if (block.scoped) {
    scopes.push({
      kind: 'component',
      owner: component,
    })
  }

  if (block.module !== undefined) {
    scopes.push({ kind: 'unknown' })
  }

  return scopes.length > 0 ? scopes : [{ kind: 'global' }]
}

export function discoverStyles(
  descriptor: SFCDescriptor,
  root: RootNode,
  source: VueSource,
): StyleDiscoveryResult {
  const component = source.location(0, descriptor.source.length)
  const styleBlocks: EmbeddedStyleBlock[] = []
  const externalStyleReferences: ExternalStyleReference[] = []
  const diagnostics: AnalysisDiagnostic[] = []

  const elements = root.children.filter(
    (node): node is ElementNode => node.type === NodeTypes.ELEMENT && node.tag === 'style',
  )

  for (const block of descriptor.styles) {
    const location = source.location(block.loc.start.offset, block.loc.end.offset)
    const scopes = createScopes(block, component)
    const languageId = block.lang?.toLowerCase() || 'css'

    if (!Object.hasOwn(block.attrs, 'src')) {
      styleBlocks.push({
        languageId,
        location,
        component,
        scopes,
      })

      continue
    }

    const element = elements.find(
      (candidate) =>
        candidate.loc.start.offset <= block.loc.start.offset &&
        candidate.loc.end.offset >= block.loc.end.offset,
    )

    const attribute = element
      ? normalizeAttributes(element, source).find((candidate) => candidate.name === 'src')
      : undefined

    if (
      !attribute?.location ||
      !attribute.valueLocation ||
      !attribute.value.trim() ||
      attribute.value !== block.src
    ) {
      diagnostics.push({
        code: 'vue-style-source-unavailable',
        severity: 'warning',
        message: 'Unable to identify a valid external stylesheet reference',
        source: 'vue',
        location: attribute?.location ?? location,
      })

      continue
    }

    externalStyleReferences.push({
      specifier: attribute.value,
      ...(block.lang ? { languageId } : {}),
      location: attribute.location,
      specifierLocation: attribute.valueLocation,
      component,
      scopes,
    })
  }

  return {
    styleBlocks,
    externalStyleReferences,
    diagnostics,
  }
}
