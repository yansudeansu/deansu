import type {
  AnalysisDiagnostic,
  ComponentDeclaration,
  EmbeddedStyleBlock,
  ExternalStyleReference,
  ExternalTemplateReference,
} from '@deansu/contracts'
import { resolveComponentMetadata } from './component-metadata.js'
import type { AngularComponent } from './component.js'
import { resolveExternalStyleSource } from './external-style-source.js'
import { extractExternalStyles } from './external-styles.js'
import { extractExternalTemplate } from './external-template.js'
import { extractInlineStyles } from './inline-styles.js'
import { extractInlineTemplate } from './inline-template.js'
import type { InlineTemplate } from './inline-template.js'
import type { AngularSource } from './source.js'
import { resolveTemplateSource } from './template-source.js'

export interface AngularComponentAnalysis {
  readonly declaration: ComponentDeclaration
  readonly inlineTemplate?: InlineTemplate
  readonly externalTemplateReferences: readonly ExternalTemplateReference[]
  readonly styleBlocks: readonly EmbeddedStyleBlock[]
  readonly externalStyleReferences: readonly ExternalStyleReference[]
  readonly diagnostics: readonly AnalysisDiagnostic[]
}

export function analyzeComponent(
  component: AngularComponent,
  source: AngularSource,
): AngularComponentAnalysis {
  const { declaration } = component
  const owner = declaration.location
  const { metadata, diagnostics } = resolveComponentMetadata(component, source)

  if (!metadata) {
    return {
      declaration,
      externalTemplateReferences: [],
      styleBlocks: [],
      externalStyleReferences: [],
      diagnostics,
    }
  }

  const templateSource = resolveTemplateSource(metadata, source, owner)
  const inlineTemplate = extractInlineTemplate(templateSource, source, owner)
  const externalTemplate = extractExternalTemplate(templateSource, source, owner)

  const inlineStyles = extractInlineStyles(metadata, source, owner)

  const externalStyleSource = resolveExternalStyleSource(metadata, source, owner)
  const externalStyles = extractExternalStyles(externalStyleSource, source, owner)

  return {
    declaration,
    ...(inlineTemplate.template !== undefined ? { inlineTemplate: inlineTemplate.template } : {}),
    externalTemplateReferences: externalTemplate.externalTemplateReferences,
    styleBlocks: inlineStyles.styleBlocks,
    externalStyleReferences: externalStyles.externalStyleReferences,
    diagnostics: [
      ...diagnostics,
      ...templateSource.diagnostics,
      ...inlineTemplate.diagnostics,
      ...externalTemplate.diagnostics,
      ...inlineStyles.diagnostics,
      ...externalStyleSource.diagnostics,
      ...externalStyles.diagnostics,
    ],
  }
}
