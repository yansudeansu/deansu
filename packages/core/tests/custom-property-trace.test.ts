import { describe, expect, it } from 'vitest'

import {
  analyzeCustomPropertyDependencies,
  createCustomPropertyIndex,
  traceCustomPropertyDependencies,
} from '../src/index.js'
import {
  createContext,
  createDeclaration,
  createDefinition,
  createLocation,
  createReference,
} from './fixtures/custom-property.js'

const stylesUri = 'file:///styles.css'
const themeUri = 'file:///theme.css'
const componentUri = 'file:///component.css'

describe('custom property dependency analysis', () => {
  it('handles an empty index', () => {
    expect(analyzeCustomPropertyDependencies(createCustomPropertyIndex())).toEqual({
      dependencies: [],
      potentiallyUnresolvedReferences: [],
      potentialCycles: [],
    })
  })

  it('traces a linear dependency chain across documents', () => {
    const index = createCustomPropertyIndex()

    const primary = createDefinition(themeUri, '--primary')
    const accent = createDefinition(themeUri, '--accent', 'var(--primary)', 100)
    const background = createDefinition(stylesUri, '--background', 'var(--accent)')

    const primaryReference = createReference('--primary', accent.declaration)
    const accentReference = createReference('--accent', background.declaration)

    const consumer = createReference(
      '--background',
      createDeclaration(componentUri, 'background', 'var(--background)'),
    )

    index.register({
      documentUri: themeUri,
      definitions: [primary, accent],
      references: [primaryReference],
    })

    index.register({
      documentUri: stylesUri,
      definitions: [background],
      references: [accentReference],
    })

    index.register({
      documentUri: componentUri,
      definitions: [],
      references: [consumer],
    })

    const trace = traceCustomPropertyDependencies(index, consumer)

    expect(trace.reference).toEqual(consumer)

    expect(trace.dependencies.map((dependency) => dependency.definition.name)).toEqual([
      '--background',
      '--accent',
      '--primary',
    ])

    expect(
      trace.dependencies.map((dependency) => dependency.reference.declaration.property),
    ).toEqual(['background', '--background', '--accent'])

    expect(trace.dependencies.every((dependency) => dependency.evidence.kind === 'inferred')).toBe(
      true,
    )

    expect(trace.potentiallyUnresolvedReferences).toEqual([])
    expect(trace.potentialCycles).toEqual([])
  })

  it('traces multiple conditional candidates without selecting a winning definition', () => {
    const index = createCustomPropertyIndex()

    const primary = createDefinition(stylesUri, '--primary')
    const secondary = createDefinition(stylesUri, '--secondary', 'blue', 100)
    const accent = createDefinition(stylesUri, '--accent', 'var(--primary)', 200)

    const conditionalContext = {
      ...createContext(themeUri),
      conditions: [
        {
          kind: 'media' as const,
          text: '@media screen',
          location: createLocation(themeUri, 0, 13),
        },
      ],
    }

    const conditional = createDefinition(
      themeUri,
      '--accent',
      'var(--secondary)',
      50,
      conditionalContext,
    )

    const consumer = createReference(
      '--accent',
      createDeclaration(componentUri, 'color', 'var(--accent)'),
    )

    index.register({
      documentUri: stylesUri,
      definitions: [primary, secondary, accent],
      references: [createReference('--primary', accent.declaration)],
    })

    index.register({
      documentUri: themeUri,
      definitions: [conditional],
      references: [
        createReference('--secondary', conditional.declaration, {
          context: conditionalContext,
        }),
      ],
    })

    const trace = traceCustomPropertyDependencies(index, consumer)

    expect(trace.dependencies.map((dependency) => dependency.definition)).toEqual([
      accent,
      primary,
      conditional,
      secondary,
    ])

    expect(trace.potentialCycles).toEqual([])
    expect(trace.potentiallyUnresolvedReferences).toEqual([])
  })

  it('traces nested fallback references without tracing unrelated declaration references', () => {
    const index = createCustomPropertyIndex()

    const value = 'var(--before) var(--missing, var(--fallback)) var(--after)'
    const declaration = createDeclaration(stylesUri, 'background', value)

    const before = createReference('--before', declaration)

    const missing = createReference('--missing', declaration, {
      valueOffset: value.indexOf('var(--missing'),
      fallback: ' var(--fallback)',
    })

    const fallback = createReference('--fallback', declaration, {
      valueOffset: value.indexOf('var(--fallback'),
    })

    const after = createReference('--after', declaration, {
      valueOffset: value.indexOf('var(--after'),
    })

    const definition = createDefinition(themeUri, '--fallback')

    index.register({
      documentUri: stylesUri,
      definitions: [],
      references: [before, missing, fallback, after],
    })

    index.register({
      documentUri: themeUri,
      definitions: [definition],
      references: [],
    })

    expect(index.findReferencesInDeclaration(declaration)).toEqual([
      before,
      missing,
      fallback,
      after,
    ])

    const trace = traceCustomPropertyDependencies(index, missing)

    expect(trace.dependencies.map((dependency) => dependency.definition)).toEqual([definition])
    expect(trace.potentiallyUnresolvedReferences).toEqual([missing])
    expect(trace.potentialCycles).toEqual([])
  })

  it('does not interpret references from another source as nested fallbacks', () => {
    const index = createCustomPropertyIndex()
    const value = 'var(--missing, var(--fallback))'
    const declaration = createDeclaration(stylesUri, 'color', value)

    const reference = createReference('--missing', declaration, {
      fallback: ' var(--fallback)',
    })

    const nested = createReference('--fallback', declaration, {
      valueOffset: value.indexOf('var(--fallback'),
    })

    const foreign = {
      ...nested,
      functionLocation: {
        ...nested.functionLocation,
        uri: themeUri,
      },
    }

    index.register({
      documentUri: stylesUri,
      definitions: [],
      references: [reference, foreign],
    })

    const trace = traceCustomPropertyDependencies(index, reference)

    expect(trace.dependencies).toEqual([])
    expect(trace.potentiallyUnresolvedReferences).toEqual([reference])
  })

  it('does not mistake shared dependencies for cycles', () => {
    const index = createCustomPropertyIndex()

    const shared = createDefinition(stylesUri, '--shared')
    const first = createDefinition(stylesUri, '--first', 'var(--shared)', 100)
    const second = createDefinition(stylesUri, '--second', 'var(--shared)', 200)

    const root = createDefinition(stylesUri, '--root', 'var(--first) var(--second)', 300)

    const consumer = createReference(
      '--root',
      createDeclaration(stylesUri, 'background', 'var(--root)', 400),
    )

    index.register({
      documentUri: stylesUri,
      definitions: [shared, first, second, root],
      references: [
        createReference('--shared', first.declaration),
        createReference('--shared', second.declaration),
        createReference('--first', root.declaration),
        createReference('--second', root.declaration, {
          valueOffset: root.declaration.value.indexOf('var(--second'),
        }),
        consumer,
      ],
    })

    const trace = traceCustomPropertyDependencies(index, consumer)

    expect(trace.dependencies.map((dependency) => dependency.definition.name)).toEqual([
      '--root',
      '--first',
      '--shared',
      '--second',
      '--shared',
    ])

    expect(trace.potentialCycles).toEqual([])
    expect(trace.potentiallyUnresolvedReferences).toEqual([])
  })

  it('identifies self-referential dependencies without duplicating edges', () => {
    const index = createCustomPropertyIndex()
    const definition = createDefinition(stylesUri, '--self', 'var(--self)')
    const reference = createReference('--self', definition.declaration)

    index.register({
      documentUri: stylesUri,
      definitions: [definition],
      references: [reference],
    })

    const trace = traceCustomPropertyDependencies(index, reference)

    expect(trace.dependencies).toHaveLength(1)

    expect(trace.potentialCycles).toEqual([
      {
        definitions: [definition],
        dependencies: trace.dependencies,
      },
    ])

    expect(trace.potentiallyUnresolvedReferences).toEqual([])
  })

  it('identifies multi-property cycles across documents', () => {
    const index = createCustomPropertyIndex()

    const first = createDefinition(stylesUri, '--first', 'var(--second)')
    const second = createDefinition(themeUri, '--second', 'var(--first)')

    const consumer = createReference(
      '--first',
      createDeclaration(componentUri, 'color', 'var(--first)'),
    )

    index.register({
      documentUri: stylesUri,
      definitions: [first],
      references: [createReference('--second', first.declaration)],
    })

    index.register({
      documentUri: themeUri,
      definitions: [second],
      references: [createReference('--first', second.declaration)],
    })

    const trace = traceCustomPropertyDependencies(index, consumer)

    expect(trace.dependencies.map((dependency) => dependency.definition.name)).toEqual([
      '--first',
      '--second',
      '--first',
    ])

    expect(trace.potentialCycles).toEqual([
      {
        definitions: [first, second],
        dependencies: trace.dependencies.slice(1),
      },
    ])
  })

  it('finds disconnected cycles and unresolved references across indexed documents', () => {
    const index = createCustomPropertyIndex()

    const first = createDefinition(stylesUri, '--first', 'var(--second)')
    const second = createDefinition(stylesUri, '--second', 'var(--first)', 100)
    const self = createDefinition(themeUri, '--self', 'var(--self)')

    const missing = createReference(
      '--missing',
      createDeclaration(themeUri, 'color', 'var(--missing)', 100),
    )

    index.register({
      documentUri: stylesUri,
      definitions: [first, second],
      references: [
        createReference('--second', first.declaration),
        createReference('--first', second.declaration),
      ],
    })

    index.register({
      documentUri: themeUri,
      definitions: [self],
      references: [createReference('--self', self.declaration), missing],
    })

    const analysis = analyzeCustomPropertyDependencies(index)

    expect(
      analysis.potentialCycles.map((cycle) =>
        cycle.definitions.map((definition) => definition.name).toSorted(),
      ),
    ).toEqual([['--first', '--second'], ['--self']])

    expect(analysis.dependencies).toHaveLength(3)
    expect(analysis.potentiallyUnresolvedReferences).toEqual([missing])
  })

  it('reflects document replacement and removal in subsequent traces', () => {
    const index = createCustomPropertyIndex()

    const primary = createDefinition(themeUri, '--primary')
    const accent = createDefinition(stylesUri, '--accent', 'var(--primary)')
    const reference = createReference('--primary', accent.declaration)

    const consumer = createReference(
      '--accent',
      createDeclaration(componentUri, 'color', 'var(--accent)'),
    )

    index.register({
      documentUri: themeUri,
      definitions: [primary],
      references: [],
    })

    index.register({
      documentUri: stylesUri,
      definitions: [accent],
      references: [reference],
    })

    expect(traceCustomPropertyDependencies(index, consumer).dependencies).toHaveLength(2)

    index.remove(themeUri)

    expect(
      traceCustomPropertyDependencies(index, consumer).potentiallyUnresolvedReferences,
    ).toEqual([reference])

    index.register({
      documentUri: stylesUri,
      definitions: [createDefinition(stylesUri, '--accent', 'blue')],
      references: [],
    })

    const trace = traceCustomPropertyDependencies(index, consumer)

    expect(trace.dependencies).toHaveLength(1)
    expect(trace.potentiallyUnresolvedReferences).toEqual([])
    expect(trace.potentialCycles).toEqual([])
  })

  it('traces long dependency chains without recursive traversal', () => {
    const index = createCustomPropertyIndex()
    const length = 2000

    const definitions = Array.from({ length }, (_, position) =>
      createDefinition(
        stylesUri,
        `--property-${position}`,
        position === length - 1 ? 'red' : `var(--property-${position + 1})`,
        position * 100,
      ),
    )

    const references = definitions
      .slice(0, -1)
      .map((definition, position) =>
        createReference(`--property-${position + 1}`, definition.declaration),
      )

    index.register({
      documentUri: stylesUri,
      definitions,
      references,
    })

    const consumer = createReference(
      '--property-0',
      createDeclaration(componentUri, 'color', 'var(--property-0)'),
    )

    const trace = traceCustomPropertyDependencies(index, consumer)

    expect(trace.dependencies).toHaveLength(length)
    expect(trace.dependencies.at(-1)?.definition.name).toBe(`--property-${length - 1}`)
    expect(trace.potentialCycles).toEqual([])
    expect(trace.potentiallyUnresolvedReferences).toEqual([])
  })
})

describe('Contextual custom property dependency tracing', () => {
  function componentContext(name: string) {
    return {
      ...createContext(stylesUri),
      scopes: [
        {
          kind: 'component' as const,
          owner: createLocation(`file:///${name}.vue`, 0, 4),
        },
      ],
    }
  }

  const cardContext = componentContext('Card')
  const badgeContext = componentContext('Badge')

  it('retains independent contextual dependency candidates', () => {
    const index = createCustomPropertyIndex()

    const card = createDefinition(stylesUri, '--accent', 'red', 0, cardContext)

    const badge = createDefinition(stylesUri, '--accent', 'red', 0, badgeContext)

    const consumer = createReference(
      '--accent',
      createDeclaration(componentUri, 'color', 'var(--accent)'),
    )

    index.register({
      documentUri: stylesUri,
      definitions: [card, badge],
      references: [],
    })

    const trace = traceCustomPropertyDependencies(index, consumer)

    expect(trace.dependencies.map(({ definition }) => definition)).toEqual([card, badge])
    expect(trace.potentialCycles).toEqual([])
  })

  it('traverses independent contextual instances of the same declaration', () => {
    const index = createCustomPropertyIndex()

    const primary = createDefinition(themeUri, '--primary')

    const card = createDefinition(stylesUri, '--accent', 'var(--primary)', 0, cardContext)

    const badge = createDefinition(stylesUri, '--accent', 'var(--primary)', 0, badgeContext)

    const cardReference = createReference('--primary', card.declaration, {
      context: cardContext,
    })

    const badgeReference = createReference('--primary', badge.declaration, {
      context: badgeContext,
    })

    const consumer = createReference(
      '--accent',
      createDeclaration(componentUri, 'color', 'var(--accent)'),
    )

    index.register({
      documentUri: themeUri,
      definitions: [primary],
      references: [],
    })

    index.register({
      documentUri: stylesUri,
      definitions: [card, badge],
      references: [cardReference, badgeReference],
    })

    const trace = traceCustomPropertyDependencies(index, consumer)

    expect(trace.dependencies.map(({ definition }) => definition)).toEqual([
      card,
      primary,
      badge,
      primary,
    ])

    expect(trace.dependencies.map(({ reference }) => reference)).toEqual([
      consumer,
      cardReference,
      consumer,
      badgeReference,
    ])

    expect(trace.potentialCycles).toEqual([])
    expect(trace.potentiallyUnresolvedReferences).toEqual([])
  })

  it('preserves independent unresolved contextual references', () => {
    const index = createCustomPropertyIndex()

    const declaration = createDeclaration(stylesUri, 'color', 'var(--missing)')

    const card = createReference('--missing', declaration, {
      context: cardContext,
    })

    const badge = createReference('--missing', declaration, {
      context: badgeContext,
    })

    index.register({
      documentUri: stylesUri,
      definitions: [],
      references: [card, badge],
    })

    const analysis = analyzeCustomPropertyDependencies(index)

    expect(analysis.potentiallyUnresolvedReferences).toEqual([card, badge])
    expect(analysis.dependencies).toEqual([])
    expect(analysis.potentialCycles).toEqual([])
  })

  it('traces nested fallbacks only within the reference context', () => {
    const index = createCustomPropertyIndex()
    const value = 'var(--missing, var(--fallback))'
    const declaration = createDeclaration(stylesUri, 'color', value)

    const card = createReference('--missing', declaration, {
      context: cardContext,
      fallback: ' var(--fallback)',
    })

    const cardFallback = createReference('--fallback', declaration, {
      context: cardContext,
      valueOffset: value.indexOf('var(--fallback)'),
    })

    const badgeFallback = createReference('--fallback', declaration, {
      context: badgeContext,
      valueOffset: value.indexOf('var(--fallback)'),
    })

    const definition = createDefinition(themeUri, '--fallback')

    index.register({
      documentUri: stylesUri,
      definitions: [],
      references: [card, cardFallback, badgeFallback],
    })

    index.register({
      documentUri: themeUri,
      definitions: [definition],
      references: [],
    })

    const trace = traceCustomPropertyDependencies(index, card)

    expect(trace.dependencies).toHaveLength(1)
    expect(trace.dependencies[0]?.reference).toEqual(cardFallback)
    expect(trace.dependencies[0]?.definition).toEqual(definition)
    expect(trace.potentiallyUnresolvedReferences).toEqual([card])
    expect(trace.potentialCycles).toEqual([])
  })

  it('does not traverse fallback references from another context', () => {
    const index = createCustomPropertyIndex()
    const value = 'var(--missing, var(--fallback))'
    const declaration = createDeclaration(stylesUri, 'color', value)

    const card = createReference('--missing', declaration, {
      context: cardContext,
      fallback: ' var(--fallback)',
    })

    const badgeFallback = createReference('--fallback', declaration, {
      context: badgeContext,
      valueOffset: value.indexOf('var(--fallback)'),
    })

    index.register({
      documentUri: stylesUri,
      definitions: [],
      references: [card, badgeFallback],
    })

    index.register({
      documentUri: themeUri,
      definitions: [createDefinition(themeUri, '--fallback')],
      references: [],
    })

    const trace = traceCustomPropertyDependencies(index, card)

    expect(trace.dependencies).toEqual([])
    expect(trace.potentiallyUnresolvedReferences).toEqual([card])
  })

  it('preserves contextual identities in potential cycle witnesses', () => {
    const index = createCustomPropertyIndex()

    const card = createDefinition(stylesUri, '--self', 'var(--self)', 0, cardContext)

    const badge = createDefinition(stylesUri, '--self', 'var(--self)', 0, badgeContext)

    const cardReference = createReference('--self', card.declaration, {
      context: cardContext,
    })

    const badgeReference = createReference('--self', badge.declaration, {
      context: badgeContext,
    })

    index.register({
      documentUri: stylesUri,
      definitions: [card, badge],
      references: [cardReference, badgeReference],
    })

    const analysis = analyzeCustomPropertyDependencies(index)

    expect(analysis.dependencies).toHaveLength(4)

    expect(
      analysis.potentialCycles.some(
        ({ definitions }) =>
          definitions.length === 2 &&
          definitions.some(
            (definition) =>
              definition.context.scopes[0]?.kind === 'component' &&
              definition.context.scopes[0].owner.uri === 'file:///Card.vue',
          ) &&
          definitions.some(
            (definition) =>
              definition.context.scopes[0]?.kind === 'component' &&
              definition.context.scopes[0].owner.uri === 'file:///Badge.vue',
          ),
      ),
    ).toBe(true)
  })
})
