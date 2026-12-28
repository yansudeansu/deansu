import type {
  ClassDefinition,
  ClassReferenceRelationship,
  CustomPropertyDependency,
  InlineStyleFinding,
  SelectorBoundary,
  SourceDocument,
  SourceLocation,
  StyleScope,
  StylingAnalysisResult,
} from '@deansu/contracts'
import { describe, expect, it } from 'vitest'
import type { AnalysisFindings } from '../src/analysis-findings.js'
import {
  findComponentClassRelationships,
  findComponentConsumption,
  findComponentCustomPropertyDependencies,
  findComponentStylingFindings,
} from '../src/component-relationships.js'
import type { ComponentStyleBoundaryAnalysis } from '../src/component-style-boundaries.js'
import type { EmbeddedStyleAnalysis } from '../src/embedded-style-analysis.js'
import type { ProjectAnalysisResult } from '../src/project-analysis.js'
import { createSourceLocationResolver } from '../src/source.js'
import { projectStylingScopes } from '../src/style-scope-projection.js'
import { createStylingResult } from './fixtures/document-analysis.js'

const document: SourceDocument = {
  uri: 'file:///project/components.ts',
  languageId: 'typescript',
  content: 'Card Badge',
}

const stylesheet: SourceDocument = {
  uri: 'file:///project/shared.css',
  languageId: 'css',
  content: 'card',
}

const resolve = createSourceLocationResolver(document)
const card = resolve(0, 4)
const badge = resolve(5, 10)
function requireClassDefinition(result: StylingAnalysisResult): ClassDefinition {
  const definition = result.classDefinitions[0]

  if (!definition) {
    throw new Error('Expected a class definition in the fixture')
  }

  return definition
}

const styling = createStylingResult(stylesheet)
const definition = requireClassDefinition(styling)

const reference = {
  kind: 'static',
  name: 'card',
  location: badge,
  component: badge,
} as const

const evidence = {
  kind: 'source',
  reason: 'Matching authored class names',
  locations: [definition.location, reference.location],
} as const

function createFindings(overrides: Partial<AnalysisFindings> = {}): AnalysisFindings {
  return {
    styleRules: [],
    embeddedStyleBlocks: [],
    classes: {
      definitions: [],
      references: [],
      relationships: [],
    },
    components: {
      declarations: [],
      references: [],
    },
    inlineStyles: [],
    customProperties: {
      definitions: [],
      references: [],
      dependencies: [],
      potentiallyUnresolvedReferences: [],
      potentialCycles: [],
    },
    potentialStyleConflicts: [],
    ...overrides,
  }
}

function createResource(
  result: StylingAnalysisResult = styling,
  component: SourceLocation = card,
): EmbeddedStyleAnalysis {
  return {
    block: {
      languageId: 'css',
      location: card,
      component,
      scopes: [{ kind: 'global' }],
    },
    adapterId: 'test-css',
    result,
  }
}

function createResources(embeddedStyles: readonly EmbeddedStyleAnalysis[] = []) {
  return {
    embeddedStyles,
    externalStyles: [],
    importedStyles: [],
    externalTemplates: [],
  }
}

function createRelationship(
  currentDefinition: ClassDefinition = definition,
): ClassReferenceRelationship {
  return {
    definition: currentDefinition,
    reference,
    evidence,
  }
}

function createClassProject(
  relationships: readonly ClassReferenceRelationship[],
  componentStyleBoundaries: readonly ComponentStyleBoundaryAnalysis[] = [],
) {
  return {
    contextualFindings: createFindings({
      classes: {
        definitions: relationships.map(({ definition }) => definition),
        references: relationships.map(({ reference }) => reference),
        relationships,
      },
    }),
    componentStyleBoundaries,
  }
}

describe('Component consumption', () => {
  it('returns empty consumption without matching evidence', () => {
    expect(findComponentConsumption(createFindings(), card)).toEqual({
      classReferences: [],
      componentReferences: [],
      inlineStyles: [],
    })
  })

  it('preserves owned static, possible and unresolved class references', () => {
    const references = [
      { ...reference, component: card },
      {
        ...reference,
        kind: 'possible' as const,
        component: card,
      },
      {
        kind: 'unresolved' as const,
        expression: 'dynamicClass',
        location: card,
        component: card,
      },
      reference,
      {
        kind: 'static' as const,
        name: 'card',
        location: card,
      },
    ]

    const findings = createFindings({
      classes: {
        definitions: [],
        references,
        relationships: [],
      },
    })

    expect(findComponentConsumption(findings, resolve(0, 4)).classReferences).toEqual(
      references.slice(0, 3),
    )
  })

  it('collects component references by explicit consuming owner', () => {
    const owned = {
      name: 'Badge',
      location: card,
      nameLocation: card,
      component: card,
      evidence,
    }

    const findings = createFindings({
      components: {
        declarations: [],
        references: [
          owned,
          { ...owned, component: badge },
          { name: 'Badge', location: card, nameLocation: card, evidence },
        ],
      },
    })

    expect(findComponentConsumption(findings, card).componentReferences).toEqual([owned])
  })
})

describe('Component styling findings', () => {
  it('returns empty findings without associated styles', () => {
    expect(findComponentStylingFindings(createResources(), card)).toEqual({
      rules: [],
      classDefinitions: [],
      customPropertyDefinitions: [],
      customPropertyReferences: [],
    })
  })

  it('preserves normalized findings and original source locations', () => {
    expect(findComponentStylingFindings(createResources([createResource()]), card)).toEqual({
      rules: styling.rules,
      classDefinitions: styling.classDefinitions,
      customPropertyDefinitions: styling.customProperties?.definitions,
      customPropertyReferences: styling.customProperties?.references,
    })
  })

  it('handles styles without custom property findings', () => {
    const result = createStylingResult(stylesheet, 'complete', false)
    const findings = findComponentStylingFindings(createResources([createResource(result)]), card)

    expect(findings.customPropertyDefinitions).toEqual([])
    expect(findings.customPropertyReferences).toEqual([])
    expect(findings.rules).toEqual(result.rules)
  })

  it('deduplicates overlapping findings from distinct interpretations', () => {
    const partial = {
      ...styling,
      rules: [],
    }

    const findings = findComponentStylingFindings(
      createResources([createResource(), createResource(partial)]),
      card,
    )

    expect(findings.rules).toHaveLength(1)
    expect(findings.classDefinitions).toHaveLength(1)
    expect(findings.customPropertyDefinitions).toHaveLength(1)
    expect(findings.customPropertyReferences).toHaveLength(1)
  })

  it('does not associate another component resource by document membership', () => {
    const findings = findComponentStylingFindings(
      createResources([createResource(styling, badge)]),
      card,
    )

    expect(findings.rules).toEqual([])
    expect(findings.classDefinitions).toEqual([])
  })
})

describe('Component class relationships', () => {
  it('returns no relationships for a different consuming component', () => {
    expect(
      findComponentClassRelationships(createClassProject([createRelationship()]), card),
    ).toEqual([])
  })

  it('preserves global matches as potential rather than confirmed applicability', () => {
    const relationships = findComponentClassRelationships(
      createClassProject([createRelationship()]),
      badge,
    )

    expect(relationships).toHaveLength(1)
    expect(relationships[0]).toMatchObject({
      definition,
      reference,
      compatibility: 'potential',
      boundaries: [],
      evidence: { kind: 'inferred' },
    })
  })

  it('deduplicates equivalent class relationships', () => {
    const relationship = createRelationship()

    expect(
      findComponentClassRelationships(
        createClassProject([
          relationship,
          {
            ...relationship,
            definition: { ...definition },
            reference: { ...reference },
          },
        ]),
        badge,
      ),
    ).toHaveLength(1)
  })

  const scopeCases: readonly {
    scopes: readonly StyleScope[]
    expected: 'potential' | 'restricted' | 'uncertain'
  }[] = [
    {
      scopes: [{ kind: 'component', owner: badge }],
      expected: 'potential',
    },
    {
      scopes: [{ kind: 'component', owner: card }],
      expected: 'restricted',
    },
    {
      scopes: [{ kind: 'shadow-root', owner: badge }],
      expected: 'uncertain',
    },
    {
      scopes: [{ kind: 'unknown' }],
      expected: 'uncertain',
    },
    {
      scopes: [{ kind: 'css-module', moduleUri: stylesheet.uri }],
      expected: 'uncertain',
    },
  ]

  it.each(scopeCases)('evaluates $scopes as $expected', ({ scopes, expected }) => {
    const relationship = createRelationship({
      ...definition,
      scopes,
    })

    expect(
      findComponentClassRelationships(createClassProject([relationship]), badge)[0]?.compatibility,
    ).toBe(expected)
  })

  it('preserves distinct contextual scopes for the same authored definition', () => {
    const relationships = findComponentClassRelationships(
      createClassProject([
        createRelationship(),
        createRelationship({
          ...definition,
          scopes: [{ kind: 'component', owner: card }],
        }),
      ]),
      badge,
    )

    expect(relationships.map(({ compatibility }) => compatibility)).toEqual([
      'potential',
      'restricted',
    ])
  })

  it('evaluates explicitly supplied shadow-root context', () => {
    const relationships = findComponentClassRelationships(
      createClassProject([
        createRelationship(),
        createRelationship({
          ...definition,
          scopes: [{ kind: 'shadow-root', owner: badge }],
        }),
      ]),
      badge,
      badge,
    )

    expect(relationships.map(({ compatibility }) => compatibility)).toEqual([
      'restricted',
      'potential',
    ])
  })
})

describe('Contextual class boundary evidence', () => {
  const scopedDefinition: ClassDefinition = {
    ...definition,
    scopes: [{ kind: 'component', owner: card }],
  }

  const boundary: SelectorBoundary = {
    kind: 'deep',
    framework: 'vue',
    owner: card,
    location: definition.selectorLocation,
    selectorLocation: definition.selectorLocation,
    argumentLocation: definition.location,
    evidence: {
      kind: 'inferred',
      reason: 'Potential selector boundary',
      locations: [definition.location, card],
    },
  }

  function createInterpretation(
    boundaries: readonly SelectorBoundary[] = [boundary],
    currentDefinition: ClassDefinition = scopedDefinition,
  ): ComponentStyleBoundaryAnalysis {
    return {
      component: card,
      scopes: currentDefinition.scopes,
      result: {
        ...styling,
        classDefinitions: [currentDefinition],
      },
      findings: {
        boundaries,
        scopeAttributes: [],
      },
    }
  }

  it.each(['deep', 'global', 'slotted'] as const)(
    'preserves matching %s boundary evidence',
    (kind) => {
      const currentBoundary = { ...boundary, kind }

      const relationships = findComponentClassRelationships(
        createClassProject(
          [createRelationship(scopedDefinition)],
          [createInterpretation([currentBoundary])],
        ),
        badge,
      )

      expect(relationships[0]).toMatchObject({
        compatibility: 'potential',
        boundaries: [currentBoundary],
        evidence: { kind: 'inferred' },
      })
    },
  )

  it('does not transfer boundary evidence between contextual scopes', () => {
    const relationships = findComponentClassRelationships(
      createClassProject(
        [createRelationship(scopedDefinition)],
        [createInterpretation([boundary], definition)],
      ),
      badge,
    )

    expect(relationships[0]).toMatchObject({
      compatibility: 'restricted',
      boundaries: [],
    })
  })

  it.each(['host', 'host-context'] as const)(
    'does not treat %s as unrestricted cross-component evidence',
    (kind) => {
      const relationships = findComponentClassRelationships(
        createClassProject(
          [createRelationship(scopedDefinition)],
          [createInterpretation([{ ...boundary, kind }])],
        ),
        badge,
      )

      expect(relationships[0]).toMatchObject({
        compatibility: 'restricted',
        boundaries: [],
      })
    },
  )

  it('ignores boundary evidence without an argument location', () => {
    const withoutArgument = { ...boundary }
    delete withoutArgument.argumentLocation

    const relationships = findComponentClassRelationships(
      createClassProject(
        [createRelationship(scopedDefinition)],
        [createInterpretation([withoutArgument])],
      ),
      badge,
    )

    expect(relationships[0]?.boundaries).toEqual([])
  })

  it('ignores boundary evidence associated with another owner', () => {
    const relationships = findComponentClassRelationships(
      createClassProject(
        [createRelationship(scopedDefinition)],
        [createInterpretation([{ ...boundary, owner: badge }])],
      ),
      badge,
    )

    expect(relationships[0]?.boundaries).toEqual([])
  })

  it('ignores boundary evidence from another selector', () => {
    const relationships = findComponentClassRelationships(
      createClassProject(
        [createRelationship(scopedDefinition)],
        [createInterpretation([{ ...boundary, selectorLocation: card }])],
      ),
      badge,
    )

    expect(relationships[0]?.boundaries).toEqual([])
  })

  it('ignores arguments that do not contain the class occurrence', () => {
    const relationships = findComponentClassRelationships(
      createClassProject(
        [createRelationship(scopedDefinition)],
        [createInterpretation([{ ...boundary, argumentLocation: card }])],
      ),
      badge,
    )

    expect(relationships[0]?.boundaries).toEqual([])
  })

  it('deduplicates equivalent boundary evidence', () => {
    const relationships = findComponentClassRelationships(
      createClassProject(
        [createRelationship(scopedDefinition)],
        [createInterpretation(), createInterpretation()],
      ),
      badge,
    )

    expect(relationships[0]?.boundaries).toEqual([boundary])
  })
})

describe('Component inline style consumption', () => {
  const owned: InlineStyleFinding = {
    location: card,
    element: card,
    component: card,
    entries: [
      {
        kind: 'static',
        property: 'color',
        value: 'red',
        location: card,
        propertyLocation: card,
        valueLocation: card,
      },
      {
        kind: 'unresolved',
        expression: 'dynamicStyles',
        location: card,
      },
    ],
  }

  it('preserves authored inline style entries and their order', () => {
    const findings = createFindings({
      inlineStyles: [owned],
    })

    expect(findComponentConsumption(findings, resolve(0, 4)).inlineStyles).toEqual([owned])
  })

  it('excludes inline styles belonging to another component', () => {
    const findings = createFindings({
      inlineStyles: [owned, { ...owned, component: badge }],
    })

    expect(findComponentConsumption(findings, card).inlineStyles).toEqual([owned])
  })

  it('does not infer ownership of unassociated inline styles', () => {
    const findings = createFindings({
      inlineStyles: [
        {
          location: card,
          element: card,
          entries: owned.entries,
        },
      ],
    })

    expect(findComponentConsumption(findings, card).inlineStyles).toEqual([])
  })
})

describe('Component custom property dependencies', () => {
  function requireCustomProperties(result: StylingAnalysisResult) {
    const findings = result.customProperties
    if (!findings) {
      throw new Error('Expected custom property findings in the fixture')
    }

    const definition = findings.definitions[0]
    const reference = findings.references[0]

    if (!definition || !reference) {
      throw new Error('Expected a custom property definition and reference in the fixture')
    }

    return { findings, definition, reference }
  }

  const ownedProperties = requireCustomProperties(styling)
  const ownedDefinition = ownedProperties.definition
  const ownedReference = ownedProperties.reference

  const otherStylesheet: SourceDocument = {
    uri: 'file:///project/dependency.css',
    languageId: 'css',
    content: 'card-dependency',
  }

  const otherStyling = createStylingResult(otherStylesheet)
  const otherProperties = requireCustomProperties(otherStyling)
  const otherDefinition = otherProperties.definition

  const otherReference = {
    ...otherProperties.reference,
    name: ownedDefinition.name,
  }

  function createDependency(
    definition: CustomPropertyDependency['definition'],
    reference: CustomPropertyDependency['reference'],
  ): CustomPropertyDependency {
    return {
      definition,
      reference,
      evidence: {
        kind: 'inferred',
        reason: 'Potential custom property dependency',
        locations: [definition.location, reference.location],
      },
    }
  }

  const incoming = createDependency(ownedDefinition, otherReference)
  const outgoing = createDependency(otherDefinition, ownedReference)

  function createProject(
    dependencies: readonly CustomPropertyDependency[] = [],
    resources: readonly EmbeddedStyleAnalysis[] = [createResource()],
  ): ProjectAnalysisResult {
    const findings = createFindings({
      customProperties: {
        definitions: dependencies.map(({ definition }) => definition),
        references: dependencies.map(({ reference }) => reference),
        dependencies,
        potentiallyUnresolvedReferences: [],
        potentialCycles: [],
      },
    })

    return {
      status: 'complete',
      sourceDocuments: [],
      documents: [],
      effectiveDocuments: [],
      ...createResources(resources),
      effectiveEmbeddedStyles: resources,
      unsupportedDocuments: [],
      diagnostics: [],
      findings,
      contextualFindings: findings,
      componentStyleBoundaries: [],
      resourceRelationships: [],
    }
  }

  it('returns no dependencies without matching component resources', () => {
    expect(
      findComponentCustomPropertyDependencies(createProject([incoming, outgoing], []), card),
    ).toEqual([])
  })

  it('returns no dependencies when none are discovered', () => {
    expect(findComponentCustomPropertyDependencies(createProject(), card)).toEqual([])
  })

  it('preserves incoming dependencies involving owned definitions', () => {
    expect(findComponentCustomPropertyDependencies(createProject([incoming]), card)).toEqual([
      incoming,
    ])
  })

  it('preserves outgoing dependencies involving owned references', () => {
    expect(findComponentCustomPropertyDependencies(createProject([outgoing]), card)).toEqual([
      outgoing,
    ])
  })

  it('matches contextual findings independently of object identity', () => {
    const dependency = createDependency(
      {
        ...ownedDefinition,
        declaration: { ...ownedDefinition.declaration },
        context: { ...ownedDefinition.context },
      },
      otherReference,
    )

    expect(
      findComponentCustomPropertyDependencies(createProject([dependency]), resolve(0, 4)),
    ).toEqual([dependency])
  })

  it('excludes dependencies unrelated to the component', () => {
    const unrelated = createDependency(otherDefinition, {
      ...otherReference,
      name: otherDefinition.name,
    })

    expect(
      findComponentCustomPropertyDependencies(createProject([unrelated, incoming, outgoing]), card),
    ).toEqual([incoming, outgoing])
  })

  it('preserves potential dependencies across shadow-root boundaries', () => {
    const shadowStyling = projectStylingScopes(styling, [{ kind: 'shadow-root', owner: card }])

    const shadowReference = requireCustomProperties(shadowStyling).reference
    const dependency = createDependency(otherDefinition, shadowReference)

    expect(
      findComponentCustomPropertyDependencies(
        createProject([dependency], [createResource(shadowStyling)]),
        card,
      ),
    ).toEqual([dependency])
  })

  it('distinguishes contextual interpretations of the same definition', () => {
    const scopedStyling = projectStylingScopes(styling, [{ kind: 'component', owner: badge }])

    const scopedDefinition = requireCustomProperties(scopedStyling).definition
    const contextual = createDependency(scopedDefinition, otherReference)

    expect(
      findComponentCustomPropertyDependencies(createProject([incoming, contextual]), card),
    ).toEqual([incoming])
  })

  it('distinguishes contextual interpretations of the same reference', () => {
    const scopedStyling = projectStylingScopes(styling, [{ kind: 'component', owner: badge }])

    const scopedReference = requireCustomProperties(scopedStyling).reference
    const contextual = createDependency(otherDefinition, scopedReference)

    expect(
      findComponentCustomPropertyDependencies(createProject([outgoing, contextual]), card),
    ).toEqual([outgoing])
  })

  it('distinguishes definitions with different selector contexts', () => {
    const contextual = createDependency(
      {
        ...ownedDefinition,
        context: { ...ownedDefinition.context, selectors: [] },
      },
      otherReference,
    )

    expect(
      findComponentCustomPropertyDependencies(createProject([incoming, contextual]), card),
    ).toEqual([incoming])
  })

  it('distinguishes references with different selector contexts', () => {
    const contextual = createDependency(otherDefinition, {
      ...ownedReference,
      context: { ...ownedReference.context, selectors: [] },
    })

    expect(
      findComponentCustomPropertyDependencies(createProject([outgoing, contextual]), card),
    ).toEqual([outgoing])
  })

  it('preserves distinct definition contexts associated with the same component', () => {
    const contextualDefinition = {
      ...ownedDefinition,
      context: { ...ownedDefinition.context, selectors: [] },
    }

    const contextualStyling = {
      ...styling,
      customProperties: {
        ...ownedProperties.findings,
        definitions: [contextualDefinition],
      },
    }

    const findings = findComponentStylingFindings(
      createResources([createResource(), createResource(contextualStyling)]),
      card,
    )

    expect(findings.customPropertyDefinitions).toEqual([ownedDefinition, contextualDefinition])
  })

  it('preserves distinct reference contexts associated with the same component', () => {
    const contextualReference = {
      ...ownedReference,
      context: { ...ownedReference.context, selectors: [] },
    }

    const contextualStyling = {
      ...styling,
      customProperties: {
        ...ownedProperties.findings,
        references: [contextualReference],
      },
    }

    const findings = findComponentStylingFindings(
      createResources([createResource(), createResource(contextualStyling)]),
      card,
    )

    expect(findings.customPropertyReferences).toEqual([ownedReference, contextualReference])
  })

  it('preserves dependencies for distinct owned contextual interpretations', () => {
    const scopedStyling = projectStylingScopes(styling, [{ kind: 'component', owner: card }])

    const scopedReference = requireCustomProperties(scopedStyling).reference
    const contextual = createDependency(otherDefinition, scopedReference)

    expect(
      findComponentCustomPropertyDependencies(
        createProject([outgoing, contextual], [createResource(), createResource(scopedStyling)]),
        card,
      ),
    ).toEqual([outgoing, contextual])
  })
})
