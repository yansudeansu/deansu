import type {
  AnalysisDiagnostic,
  ComponentDeclaration,
  EmbeddedStyleBlock,
  ExternalStyleReference,
  ExternalTemplateReference,
} from '@deansu/contracts'
import { resolveClassBindingScope, type ClassBindingScope } from './class-binding-scope.js'
import { resolveComponentMetadata } from './component-metadata.js'
import type { AngularComponent } from './component.js'
import { resolveEncapsulation } from './encapsulation.js'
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
  readonly classBindingScope: ClassBindingScope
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
      classBindingScope: 'unknown',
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

  const hasStyles =
    inlineStyles.styleBlocks.length > 0 || externalStyles.externalStyleReferences.length > 0

  const encapsulation = hasStyles
    ? resolveEncapsulation(metadata, component.imports, source, owner)
    : undefined

  return {
    declaration,
    classBindingScope: resolveClassBindingScope(metadata, component.imports),
    ...(inlineTemplate.template !== undefined ? { inlineTemplate: inlineTemplate.template } : {}),
    externalTemplateReferences: externalTemplate.externalTemplateReferences,
    styleBlocks: encapsulation
      ? inlineStyles.styleBlocks.map((block) => ({
          ...block,
          scopes: encapsulation.scopes,
        }))
      : inlineStyles.styleBlocks,
    externalStyleReferences: encapsulation
      ? externalStyles.externalStyleReferences.map((reference) => ({
          ...reference,
          scopes: encapsulation.scopes,
        }))
      : externalStyles.externalStyleReferences,
    diagnostics: [
      ...diagnostics,
      ...templateSource.diagnostics,
      ...inlineTemplate.diagnostics,
      ...externalTemplate.diagnostics,
      ...inlineStyles.diagnostics,
      ...externalStyleSource.diagnostics,
      ...externalStyles.diagnostics,
      ...(encapsulation?.diagnostics ?? []),
    ],
  }
}
