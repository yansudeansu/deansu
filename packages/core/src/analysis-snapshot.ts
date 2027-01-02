import type {
  AnalysisDiagnostic,
  AnalysisEvidence,
  ComponentDeclaration,
  ComponentReference,
  EmbeddedStyleBlock,
  ExternalStyleReference,
  ExternalTemplateAnalysisResult,
  ExternalTemplateReference,
  FrameworkAnalysisResult,
  InlineStyleFinding,
  InlineStyleProperty,
  UnresolvedInlineStyle,
  MarkupAttribute,
  MarkupDynamicAttribute,
  MarkupElement,
  ResourceResolutionLimitation,
  StylingAnalysisResult,
  StylesheetApplicability,
  StylesheetImport,
} from '@deansu/contracts'
import { snapshotClassDefinition, snapshotClassReference } from './class-findings.js'
import { snapshotCustomPropertyFindings } from './custom-property-findings.js'
import {
  mapSnapshotLocation,
  snapshotLocation,
  snapshotScope,
  type SourceLocationMapper,
} from './snapshot.js'
import { snapshotStyleRule } from './style-snapshot.js'

export function snapshotDiagnostic(
  diagnostic: AnalysisDiagnostic,
  mapLocation?: SourceLocationMapper,
): AnalysisDiagnostic {
  return Object.freeze({
    ...diagnostic,
    ...(diagnostic.location
      ? { location: mapSnapshotLocation(diagnostic.location, mapLocation) }
      : {}),
    ...(diagnostic.relatedLocations
      ? {
          relatedLocations: Object.freeze(
            diagnostic.relatedLocations.map((location) =>
              mapSnapshotLocation(location, mapLocation),
            ),
          ),
        }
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

function snapshotDynamicAttribute(attribute: MarkupDynamicAttribute): MarkupDynamicAttribute {
  return Object.freeze({
    ...attribute,
    location: snapshotLocation(attribute.location),
    expressionLocation: snapshotLocation(attribute.expressionLocation),
    ...('nameLocation' in attribute
      ? { nameLocation: snapshotLocation(attribute.nameLocation) }
      : {}),
  })
}

function snapshotElement(element: MarkupElement, frameworkId?: string): MarkupElement {
  const structure = {
    ...(frameworkId !== undefined ? { frameworkId } : {}),
    attributes: Object.freeze(element.attributes.map(snapshotAttribute)),
    ...(element.attributeEvidence
      ? {
          attributeEvidence: Object.freeze({
            ...element.attributeEvidence,
            attributes: Object.freeze(
              element.attributeEvidence.attributes.map((attribute) =>
                Object.freeze({
                  ...attribute,
                  values: Object.freeze([...attribute.values]),
                }),
              ),
            ),
          }),
        }
      : {}),
    ...(element.structuralEvidence
      ? {
          structuralEvidence: Object.freeze({
            ...element.structuralEvidence,
          }),
        }
      : {}),
    ...(element.classEvidence
      ? {
          classEvidence: Object.freeze({
            ...element.classEvidence,
            established: Object.freeze([...element.classEvidence.established]),
            possible: Object.freeze([...element.classEvidence.possible]),
          }),
        }
      : {}),
    ...(element.dynamicAttributes
      ? {
          dynamicAttributes: Object.freeze(element.dynamicAttributes.map(snapshotDynamicAttribute)),
        }
      : {}),
    ...(element.component ? { component: snapshotLocation(element.component) } : {}),
    children: Object.freeze(element.children.map((child) => snapshotElement(child, frameworkId))),
    ...(element.templateContent
      ? {
          templateContent: Object.freeze(
            element.templateContent.map((child) => snapshotElement(child, frameworkId)),
          ),
        }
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

function snapshotStylesheetApplicability(
  applicability: StylesheetApplicability,
): StylesheetApplicability {
  return Object.freeze({
    ...applicability,
    conditions: Object.freeze(
      applicability.conditions.map((condition) =>
        Object.freeze({
          ...condition,
          location: snapshotLocation(condition.location),
        }),
      ),
    ),
    limitations: Object.freeze(
      applicability.limitations.map((limitation) =>
        Object.freeze({
          ...limitation,
          location: snapshotLocation(limitation.location),
        }),
      ),
    ),
  })
}

function snapshotResourceResolutionLimitation(
  limitation: ResourceResolutionLimitation,
): ResourceResolutionLimitation {
  return Object.freeze({
    ...limitation,
    location: snapshotLocation(limitation.location),
  })
}

function snapshotStyleBlock(block: EmbeddedStyleBlock): EmbeddedStyleBlock {
  return Object.freeze({
    ...block,
    ...(block.applicability
      ? { applicability: snapshotStylesheetApplicability(block.applicability) }
      : {}),
    ...(block.resolutionLimitation
      ? {
          resolutionLimitation: snapshotResourceResolutionLimitation(block.resolutionLimitation),
        }
      : {}),
    location: snapshotLocation(block.location),
    ...(block.component ? { component: snapshotLocation(block.component) } : {}),
    ...(block.mappedContent
      ? {
          mappedContent: Object.freeze({
            value: block.mappedContent.value,
            ranges: Object.freeze(
              block.mappedContent.ranges.map((range) => Object.freeze({ ...range })),
            ),
          }),
        }
      : {}),
    scopes: Object.freeze(block.scopes.map((scope) => snapshotScope(scope))),
  })
}

function snapshotExternalStyleReference(reference: ExternalStyleReference): ExternalStyleReference {
  return Object.freeze({
    ...reference,
    ...(reference.applicability
      ? { applicability: snapshotStylesheetApplicability(reference.applicability) }
      : {}),
    ...(reference.resolutionLimitation
      ? {
          resolutionLimitation: snapshotResourceResolutionLimitation(
            reference.resolutionLimitation,
          ),
        }
      : {}),
    location: snapshotLocation(reference.location),
    specifierLocation: snapshotLocation(reference.specifierLocation),
    ...(reference.component ? { component: snapshotLocation(reference.component) } : {}),
    scopes: Object.freeze(reference.scopes.map((scope) => snapshotScope(scope))),
  })
}

function snapshotExternalTemplateReference(
  reference: ExternalTemplateReference,
): ExternalTemplateReference {
  return Object.freeze({
    ...reference,
    location: snapshotLocation(reference.location),
    specifierLocation: snapshotLocation(reference.specifierLocation),
    component: snapshotLocation(reference.component),
  })
}

function snapshotStylesheetImport(
  rule: StylesheetImport,
  mapLocation?: SourceLocationMapper,
): StylesheetImport {
  return Object.freeze({
    ...rule,
    location: mapSnapshotLocation(rule.location, mapLocation),
    specifierLocation: mapSnapshotLocation(rule.specifierLocation, mapLocation),
  })
}

function snapshotCustomPropertyRegistrations(
  findings: NonNullable<StylingAnalysisResult['customPropertyRegistrations']>,
  mapLocation?: SourceLocationMapper,
): NonNullable<StylingAnalysisResult['customPropertyRegistrations']> {
  return Object.freeze({
    ...findings,
    registrations: Object.freeze(
      findings.registrations.map((registration) =>
        Object.freeze({
          ...registration,
          location: mapSnapshotLocation(registration.location, mapLocation),
          descriptors: Object.freeze(
            registration.descriptors.map((descriptor) =>
              Object.freeze({
                ...descriptor,
                location: mapSnapshotLocation(descriptor.location, mapLocation),
              }),
            ),
          ),
        }),
      ),
    ),
  })
}

export function snapshotStylingResult(
  result: StylingAnalysisResult,
  mapLocation?: SourceLocationMapper,
): StylingAnalysisResult {
  return Object.freeze({
    ...result,
    diagnostics: Object.freeze(
      result.diagnostics.map((diagnostic) => snapshotDiagnostic(diagnostic, mapLocation)),
    ),
    rules: Object.freeze(result.rules.map((rule) => snapshotStyleRule(rule, mapLocation))),
    classDefinitions: Object.freeze(
      result.classDefinitions.map((definition) => snapshotClassDefinition(definition, mapLocation)),
    ),
    ...(result.imports
      ? {
          imports: Object.freeze(
            result.imports.map((rule) => snapshotStylesheetImport(rule, mapLocation)),
          ),
        }
      : {}),
    ...(result.customProperties
      ? { customProperties: snapshotCustomPropertyFindings(result.customProperties, mapLocation) }
      : {}),
    ...(result.customPropertyRegistrations
      ? {
          customPropertyRegistrations: snapshotCustomPropertyRegistrations(
            result.customPropertyRegistrations,
            mapLocation,
          ),
        }
      : {}),
  })
}

function snapshotTemplateFindings(result: ExternalTemplateAnalysisResult, frameworkId?: string) {
  function attribute<T extends object>(finding: T): T {
    return frameworkId === undefined ? finding : { ...finding, frameworkId }
  }

  return {
    diagnostics: Object.freeze(
      result.diagnostics.map((diagnostic) => snapshotDiagnostic(diagnostic)),
    ),
    classReferences: Object.freeze(
      result.classReferences.map((reference) => snapshotClassReference(attribute(reference))),
    ),
    ...(result.componentReferences
      ? {
          componentReferences: Object.freeze(
            result.componentReferences.map((reference) =>
              snapshotComponentReference(attribute(reference)),
            ),
          ),
        }
      : {}),
    ...(result.elements
      ? {
          elements: Object.freeze(
            result.elements.map((element) => snapshotElement(element, frameworkId)),
          ),
        }
      : {}),
  }
}

export function snapshotExternalTemplateResult(
  result: ExternalTemplateAnalysisResult,
  frameworkId?: string,
): ExternalTemplateAnalysisResult {
  return Object.freeze({
    ...result,
    ...snapshotTemplateFindings(result, frameworkId),
    ...(result.inlineStyles
      ? {
          inlineStyles: Object.freeze(
            result.inlineStyles.map((finding) =>
              snapshotInlineStyle(
                frameworkId === undefined ? finding : { ...finding, frameworkId },
              ),
            ),
          ),
        }
      : {}),
  })
}

export function snapshotEvidence(
  evidence: Extract<AnalysisEvidence, { readonly kind: 'inferred' }>,
): Extract<AnalysisEvidence, { readonly kind: 'inferred' }>
export function snapshotEvidence(evidence: AnalysisEvidence): AnalysisEvidence
export function snapshotEvidence(evidence: AnalysisEvidence): AnalysisEvidence {
  return Object.freeze({
    ...evidence,
    locations: Object.freeze(evidence.locations.map(snapshotLocation)),
  })
}

function snapshotComponentDeclaration(declaration: ComponentDeclaration): ComponentDeclaration {
  return Object.freeze({
    ...declaration,
    location: snapshotLocation(declaration.location),
    ...(declaration.nameLocation
      ? { nameLocation: snapshotLocation(declaration.nameLocation) }
      : {}),
    evidence: snapshotEvidence(declaration.evidence),
  })
}

function snapshotComponentReference(reference: ComponentReference): ComponentReference {
  return Object.freeze({
    ...reference,
    location: snapshotLocation(reference.location),
    nameLocation: snapshotLocation(reference.nameLocation),
    ...(reference.component ? { component: snapshotLocation(reference.component) } : {}),
    evidence: snapshotEvidence(reference.evidence),
  })
}

function snapshotInlineStyleEntry(
  entry: InlineStyleProperty | UnresolvedInlineStyle,
): InlineStyleProperty | UnresolvedInlineStyle {
  if ('property' in entry) {
    return Object.freeze({
      ...entry,
      location: snapshotLocation(entry.location),
      propertyLocation: snapshotLocation(entry.propertyLocation),
      valueLocation: snapshotLocation(entry.valueLocation),
    })
  }

  return Object.freeze({
    ...entry,
    location: snapshotLocation(entry.location),
  })
}

function snapshotInlineStyle(finding: InlineStyleFinding): InlineStyleFinding {
  return Object.freeze({
    ...finding,
    location: snapshotLocation(finding.location),
    element: snapshotLocation(finding.element),
    ...(finding.component ? { component: snapshotLocation(finding.component) } : {}),
    entries: Object.freeze(finding.entries.map(snapshotInlineStyleEntry)),
    ...(finding.declarationInputs
      ? {
          declarationInputs: Object.freeze({
            ...finding.declarationInputs,
            declarations: Object.freeze(
              finding.declarationInputs.declarations.map((declaration) =>
                Object.freeze({
                  ...declaration,
                  location: snapshotLocation(declaration.location),
                  propertyLocation: snapshotLocation(declaration.propertyLocation),
                  valueLocation: snapshotLocation(declaration.valueLocation),
                }),
              ),
            ),
          }),
        }
      : {}),
    ...(finding.content
      ? {
          content: Object.freeze({
            ...finding.content,
            location: snapshotLocation(finding.content.location),
            ...(finding.content.mappedContent
              ? {
                  mappedContent: Object.freeze({
                    ...finding.content.mappedContent,
                    ranges: Object.freeze(
                      finding.content.mappedContent.ranges.map((range) =>
                        Object.freeze({ ...range }),
                      ),
                    ),
                  }),
                }
              : {}),
          }),
        }
      : {}),
  })
}

export function snapshotFrameworkResult(result: FrameworkAnalysisResult): FrameworkAnalysisResult {
  return Object.freeze({
    ...result,
    ...snapshotTemplateFindings(result),
    styleBlocks: Object.freeze(result.styleBlocks.map(snapshotStyleBlock)),
    ...(result.applicationEntries
      ? {
          applicationEntries: Object.freeze(
            result.applicationEntries.map((entry) =>
              Object.freeze({
                ...entry,
                location: snapshotLocation(entry.location),
                evidence: snapshotEvidence(entry.evidence),
              }),
            ),
          ),
        }
      : {}),
    ...(result.htmlScriptReferences
      ? {
          htmlScriptReferences: Object.freeze(
            result.htmlScriptReferences.map((reference) =>
              Object.freeze({
                ...reference,
                location: snapshotLocation(reference.location),
                specifierLocation: snapshotLocation(reference.specifierLocation),
                ...(reference.resolutionLimitation
                  ? {
                      resolutionLimitation: Object.freeze({
                        ...reference.resolutionLimitation,
                        location: snapshotLocation(reference.resolutionLimitation.location),
                      }),
                    }
                  : {}),
              }),
            ),
          ),
        }
      : {}),
    ...(result.unresolvedDynamicImports
      ? {
          unresolvedDynamicImports: Object.freeze(
            result.unresolvedDynamicImports.map((reference) =>
              Object.freeze({
                ...reference,
                location: snapshotLocation(reference.location),
                argumentLocation: snapshotLocation(reference.argumentLocation),
              }),
            ),
          ),
        }
      : {}),
    ...(result.moduleImports
      ? {
          moduleImports: Object.freeze(
            result.moduleImports.map((reference) =>
              Object.freeze({
                ...reference,
                location: snapshotLocation(reference.location),
                specifierLocation: snapshotLocation(reference.specifierLocation),
              }),
            ),
          ),
        }
      : {}),
    ...(result.componentDeclarations
      ? {
          componentDeclarations: Object.freeze(
            result.componentDeclarations.map(snapshotComponentDeclaration),
          ),
        }
      : {}),
    ...(result.inlineStyles
      ? {
          inlineStyles: Object.freeze(result.inlineStyles.map(snapshotInlineStyle)),
        }
      : {}),
    ...(result.externalStyleReferences
      ? {
          externalStyleReferences: Object.freeze(
            result.externalStyleReferences.map(snapshotExternalStyleReference),
          ),
        }
      : {}),
    ...(result.externalTemplateReferences
      ? {
          externalTemplateReferences: Object.freeze(
            result.externalTemplateReferences.map(snapshotExternalTemplateReference),
          ),
        }
      : {}),
  })
}
