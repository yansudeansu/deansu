import type { SourceLocation } from '@deansu/contracts'
import {
  findComponentConsumption,
  findComponentResources,
  type ProjectAnalysisResult,
} from '@deansu/core'
import type { UiFindingCategory, UiFindingSectionData, UiFindingSource } from '@deansu/ui'
import { groupPlaygroundOccurrences } from './findings.js'
import {
  formatPlaygroundPath,
  presentSourceDocument,
  presentSourceLocation,
} from './source-presentation.js'

function section(
  id: string,
  label: string,
  sources: readonly UiFindingSource[],
): UiFindingSectionData {
  return {
    id,
    label,
    count: sources.length,
    sources,
  }
}

function distinctLocations(locations: readonly SourceLocation[]): readonly UiFindingSource[] {
  const sources = new Map<string, UiFindingSource>()

  for (const location of locations) {
    const source = presentSourceLocation(location)
    const key = JSON.stringify([source.documentUri, source.start, source.end])

    sources.set(key, source)
  }

  return [...sources.values()]
}

export function presentPlaygroundExplorer(
  project: ProjectAnalysisResult,
): readonly UiFindingCategory[] {
  const { classes, components, customProperties } = project.findings

  const classGroups = groupPlaygroundOccurrences(
    classes.definitions,
    classes.references.flatMap((reference) => (reference.kind === 'unresolved' ? [] : [reference])),
  )

  const staticReferences = Map.groupBy(
    classes.references.filter((reference) => reference.kind === 'static'),
    ({ name }) => name,
  )

  const possibleReferences = Map.groupBy(
    classes.references.filter(
      (reference) => reference.kind !== 'static' && reference.kind !== 'unresolved',
    ),
    ({ name }) => name,
  )

  const propertyGroups = groupPlaygroundOccurrences(
    customProperties.definitions,
    customProperties.references,
  )

  const categories: UiFindingCategory[] = [
    {
      id: 'components',
      label: 'Components',
      findings: components.declarations.map((component) => {
        const consumption = findComponentConsumption(project.findings, component.location)
        const resources = findComponentResources(project, component.location)

        return {
          id: JSON.stringify(component.location),
          label: component.name ?? formatPlaygroundPath(component.location.uri),
          sections: [
            section('declaration', 'Declaration', [
              presentSourceLocation(component.nameLocation ?? component.location),
            ]),
            section(
              'components',
              'Authored component references',
              consumption.componentReferences.map((reference) => ({
                ...presentSourceLocation(reference.nameLocation),
                context: reference.name,
              })),
            ),
            section(
              'classes',
              'Class references',
              distinctLocations(consumption.classReferences.map(({ location }) => location)),
            ),
            section(
              'styles',
              'Associated styles',
              distinctLocations([
                ...resources.embeddedStyles.map(({ block }) => block.location),
                ...resources.externalStyles.map(({ reference }) => reference.location),
              ]),
            ),
            section(
              'templates',
              'External templates',
              distinctLocations(
                resources.externalTemplates.map(({ reference }) => reference.location),
              ),
            ),
          ],
        }
      }),
    },
    {
      id: 'component-references',
      label: 'Component references',
      findings: groupPlaygroundOccurrences([], components.references).map((group) => ({
        id: group.name,
        label: group.name,
        sections: [
          section('references', 'Authored references', distinctLocations(group.references)),
        ],
      })),
    },
    {
      id: 'stylesheet-references',
      label: 'Stylesheet references',
      findings: project.resourceRelationships.flatMap(({ resource, target }) => {
        if (resource.kind === 'external-template') {
          return []
        }

        const { reference } = resource

        return [
          {
            id: JSON.stringify(reference.location),
            label: reference.specifier,
            summary: `Resolution: ${target.kind}`,
            sections: [
              ...(resource.kind === 'external-style' && resource.reference.applicability
                ? [
                    section(
                      'conditions',
                      'Applicability conditions',
                      resource.reference.applicability.conditions.map((condition) => ({
                        ...presentSourceLocation(condition.location),
                        context: condition.text,
                      })),
                    ),
                    section(
                      'limitations',
                      'Applicability limitations',
                      resource.reference.applicability.limitations.map((limitation) => ({
                        ...presentSourceLocation(limitation.location),
                        context: limitation.reason,
                      })),
                    ),
                  ].filter(({ sources }) => sources.length > 0)
                : []),
              section('reference', 'Authored reference', [
                presentSourceLocation(reference.specifierLocation),
              ]),
              ...(target.kind === 'resolved'
                ? [section('target', 'Resolved stylesheet', [presentSourceDocument(target.uri)])]
                : []),
            ],
          },
        ]
      }),
    },
    {
      id: 'classes',
      label: 'Classes',
      findings: classGroups.map((group) => ({
        id: group.name,
        label: `.${group.name}`,
        sections: [
          section('definitions', 'Definitions', distinctLocations(group.definitions)),
          section(
            'references',
            'Static references',
            distinctLocations(
              (staticReferences.get(group.name) ?? []).map(({ location }) => location),
            ),
          ),
          section(
            'possible',
            'Possible references',
            distinctLocations(
              (possibleReferences.get(group.name) ?? []).map(({ location }) => location),
            ),
          ),
        ],
      })),
    },
    {
      id: 'unresolved-classes',
      label: 'Unresolved class expressions',
      findings: classes.references.flatMap((reference) =>
        reference.kind === 'unresolved'
          ? [
              {
                id: JSON.stringify(reference.location),
                label: reference.expression || 'Unresolved class expression',
                sections: [
                  section('expression', 'Source', [presentSourceLocation(reference.location)]),
                ],
              },
            ]
          : [],
      ),
    },
    {
      id: 'custom-properties',
      label: 'Custom properties',
      findings: propertyGroups.map((group) => ({
        id: group.name,
        label: group.name,
        sections: [
          section('definitions', 'Definitions', distinctLocations(group.definitions)),
          section('references', 'References', distinctLocations(group.references)),
        ],
      })),
    },
  ]

  return categories.filter((category) => category.findings.length > 0)
}
