import type {
  AnalysisDiagnostic,
  EmbeddedStyleBlock,
  ExternalStyleReference,
  FrameworkAnalysisResult,
  MarkupAttribute,
  MarkupElement,
  StylingAnalysisResult,
} from '@deansu/contracts'
import { snapshotClassDefinition, snapshotClassReference } from './class-findings.js'
import { snapshotCustomPropertyFindings } from './custom-property-findings.js'
import { snapshotLocation, snapshotScope } from './snapshot.js'
import { snapshotStyleRule } from './style-snapshot.js'

function snapshotDiagnostic(diagnostic: AnalysisDiagnostic): AnalysisDiagnostic {
  return Object.freeze({
    ...diagnostic,
    ...(diagnostic.location ? { location: snapshotLocation(diagnostic.location) } : {}),
    ...(diagnostic.relatedLocations
      ? { relatedLocations: Object.freeze(diagnostic.relatedLocations.map(snapshotLocation)) }
      : {}),
  })
}

function snapshotAttribute(attribute: MarkupAttribute): MarkupAttribute {
  return Object.freeze({
    ...attribute,
    ...(attribute.location ? { location: snapshotLocation(attribute.location) } : {}),
    ...(attribute.nameLocation ? { nameLocation: snapshotLocation(attribute.nameLocation) } : {}),
    ...(attribute.valueLocation
      ? { valueLocation: snapshotLocation(attribute.valueLocation) }
      : {}),
  })
}

function snapshotElement(element: MarkupElement): MarkupElement {
  const structure = {
    attributes: Object.freeze(element.attributes.map(snapshotAttribute)),
    children: Object.freeze(element.children.map(snapshotElement)),
    ...(element.templateContent
      ? { templateContent: Object.freeze(element.templateContent.map(snapshotElement)) }
      : {}),
  }

  if (element.origin === 'implicit') {
    return Object.freeze({
      ...element,
      ...structure,
    })
  }

  return Object.freeze({
    ...element,
    ...structure,
    location: snapshotLocation(element.location),
    ...(element.startTagLocation
      ? { startTagLocation: snapshotLocation(element.startTagLocation) }
      : {}),
    ...(element.endTagLocation ? { endTagLocation: snapshotLocation(element.endTagLocation) } : {}),
  })
}

function snapshotStyleBlock(block: EmbeddedStyleBlock): EmbeddedStyleBlock {
  return Object.freeze({
    ...block,
    location: snapshotLocation(block.location),
    scopes: Object.freeze(block.scopes.map(snapshotScope)),
  })
}

function snapshotExternalStyleReference(reference: ExternalStyleReference): ExternalStyleReference {
  return Object.freeze({
    ...reference,
    location: snapshotLocation(reference.location),
    specifierLocation: snapshotLocation(reference.specifierLocation),
    scopes: Object.freeze(reference.scopes.map(snapshotScope)),
  })
}

export function snapshotStylingResult(result: StylingAnalysisResult): StylingAnalysisResult {
  return Object.freeze({
    ...result,
    diagnostics: Object.freeze(result.diagnostics.map(snapshotDiagnostic)),
    rules: Object.freeze(result.rules.map(snapshotStyleRule)),
    classDefinitions: Object.freeze(result.classDefinitions.map(snapshotClassDefinition)),
    ...(result.customProperties
      ? { customProperties: snapshotCustomPropertyFindings(result.customProperties) }
      : {}),
  })
}

export function snapshotFrameworkResult(result: FrameworkAnalysisResult): FrameworkAnalysisResult {
  return Object.freeze({
    ...result,
    diagnostics: Object.freeze(result.diagnostics.map(snapshotDiagnostic)),
    classReferences: Object.freeze(result.classReferences.map(snapshotClassReference)),
    styleBlocks: Object.freeze(result.styleBlocks.map(snapshotStyleBlock)),
    ...(result.externalStyleReferences
      ? {
          externalStyleReferences: Object.freeze(
            result.externalStyleReferences.map(snapshotExternalStyleReference),
          ),
        }
      : {}),
    ...(result.elements ? { elements: Object.freeze(result.elements.map(snapshotElement)) } : {}),
  })
}
