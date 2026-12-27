import { describe, expect, it } from 'vitest'

import { createCustomPropertyIndex } from '../src/index.js'
import {
  createContext,
  createDeclaration,
  createDefinition,
  createLocation,
  createReference,
} from './fixtures/custom-property.js'

const stylesUri = 'file:///styles.css'
const themeUri = 'file:///theme.css'

describe('createCustomPropertyIndex', () => {
  it('creates an empty index', () => {
    const index = createCustomPropertyIndex()

    expect(index.size).toBe(0)
    expect(index.list()).toEqual([])
    expect(index.get(stylesUri)).toBeUndefined()
    expect(index.has(stylesUri)).toBe(false)
    expect(index.remove(stylesUri)).toBe(false)
    expect(index.findDefinitions('--primary')).toEqual([])
    expect(index.findReferences('--primary')).toEqual([])
    expect(index.findPotentiallyUnresolvedReferences()).toEqual([])
  })

  it('registers document findings by URI', () => {
    const index = createCustomPropertyIndex()
    const definition = createDefinition(stylesUri, '--primary')

    const findings = {
      documentUri: stylesUri,
      definitions: [definition],
      references: [],
    }

    index.register(findings)

    expect(index.size).toBe(1)
    expect(index.has(stylesUri)).toBe(true)
    expect(index.get(stylesUri)).toEqual(findings)
    expect(index.list()).toEqual([findings])
    expect(index.findDefinitions('--primary')).toEqual([definition])
  })

  it('indexes multiple definitions and references across documents', () => {
    const index = createCustomPropertyIndex()
    const first = createDefinition(stylesUri, '--primary')
    const second = createDefinition(themeUri, '--primary', 'blue')
    const reference = createReference(
      '--primary',
      createDeclaration(themeUri, 'color', 'var(--primary)', 100),
    )

    index.register({
      documentUri: stylesUri,
      definitions: [first],
      references: [],
    })

    index.register({
      documentUri: themeUri,
      definitions: [second],
      references: [reference],
    })

    expect(index.findDefinitions('--primary')).toEqual([first, second])
    expect(index.findReferences('--primary')).toEqual([reference])
  })

  it('matches custom property names exactly', () => {
    const index = createCustomPropertyIndex()
    const upper = createDefinition(stylesUri, '--Brand')
    const lower = createDefinition(stylesUri, '--brand', 'blue', 50)

    index.register({
      documentUri: stylesUri,
      definitions: [upper, lower],
      references: [],
    })

    expect(index.findDefinitions('--Brand')).toEqual([upper])
    expect(index.findDefinitions('--brand')).toEqual([lower])
    expect(index.findDefinitions('--BRAND')).toEqual([])
  })

  it('finds references within a specific definition declaration', () => {
    const index = createCustomPropertyIndex()
    const first = createDefinition(stylesUri, '--accent', 'var(--primary)')
    const second = createDefinition(stylesUri, '--accent', 'var(--secondary)', 100)

    const firstReference = createReference('--primary', first.declaration)
    const secondReference = createReference('--secondary', second.declaration)

    index.register({
      documentUri: stylesUri,
      definitions: [first, second],
      references: [firstReference, secondReference],
    })

    expect(index.findReferencesInDefinition(first)).toEqual([firstReference])
    expect(index.findReferencesInDefinition(second)).toEqual([secondReference])
    expect(index.findReferencesInDefinition(createDefinition(themeUri, '--accent'))).toEqual([])
  })

  it('represents dependencies as inferred relationships', () => {
    const index = createCustomPropertyIndex()
    const definition = createDefinition(stylesUri, '--primary')
    const reference = createReference(
      '--primary',
      createDeclaration(themeUri, 'color', 'var(--primary)'),
    )

    index.register({
      documentUri: stylesUri,
      definitions: [definition],
      references: [],
    })

    index.register({
      documentUri: themeUri,
      definitions: [],
      references: [reference],
    })

    const dependencies = index.findDependenciesForReference(reference)

    expect(dependencies).toEqual([
      {
        definition,
        reference,
        evidence: {
          kind: 'inferred',
          reason: 'Potential custom property dependency based on a shared property name',
          locations: [reference.location, definition.location],
        },
      },
    ])

    expect(index.findDependenciesForDefinition(definition)).toEqual(dependencies)
  })

  it('retains conditional definitions as distinct potential candidates', () => {
    const index = createCustomPropertyIndex()
    const global = createDefinition(stylesUri, '--primary')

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

    const conditional = createDefinition(themeUri, '--primary', 'blue', 50, conditionalContext)

    const reference = createReference(
      '--primary',
      createDeclaration(stylesUri, 'color', 'var(--primary)', 100),
    )

    index.register({
      documentUri: stylesUri,
      definitions: [global],
      references: [reference],
    })

    index.register({
      documentUri: themeUri,
      definitions: [conditional],
      references: [],
    })

    expect(
      index.findDependenciesForReference(reference).map((dependency) => dependency.definition),
    ).toEqual([global, conditional])
  })

  it('identifies references without indexed definitions even when fallbacks exist', () => {
    const index = createCustomPropertyIndex()
    const definition = createDefinition(stylesUri, '--primary')

    const available = createReference(
      '--primary',
      createDeclaration(stylesUri, 'color', 'var(--primary)', 100),
    )

    const missing = createReference(
      '--missing',
      createDeclaration(stylesUri, 'background', 'var(--missing, blue)', 200),
      { fallback: ' blue' },
    )

    index.register({
      documentUri: stylesUri,
      definitions: [definition],
      references: [available, missing],
    })

    expect(index.findPotentiallyUnresolvedReferences()).toEqual([missing])
    expect(index.findDependenciesForReference(missing)).toEqual([])
  })

  it('replaces findings without leaving stale dependency entries', () => {
    const index = createCustomPropertyIndex()
    const original = createDefinition(stylesUri, '--accent', 'var(--primary)')
    const reference = createReference('--primary', original.declaration)
    const replacement = createDefinition(stylesUri, '--secondary')

    index.register({
      documentUri: stylesUri,
      definitions: [original],
      references: [reference],
    })

    index.register({
      documentUri: stylesUri,
      definitions: [replacement],
      references: [],
    })

    expect(index.size).toBe(1)
    expect(index.findDefinitions('--accent')).toEqual([])
    expect(index.findReferences('--primary')).toEqual([])
    expect(index.findReferencesInDefinition(original)).toEqual([])
    expect(index.findDefinitions('--secondary')).toEqual([replacement])
  })

  it('preserves insertion order when replacing an existing name', () => {
    const index = createCustomPropertyIndex()
    const first = createDefinition(stylesUri, '--primary')
    const second = createDefinition(themeUri, '--primary', 'blue')
    const replacement = createDefinition(stylesUri, '--primary', 'green')

    index.register({
      documentUri: stylesUri,
      definitions: [first],
      references: [],
    })

    index.register({
      documentUri: themeUri,
      definitions: [second],
      references: [],
    })

    index.register({
      documentUri: stylesUri,
      definitions: [replacement],
      references: [],
    })

    expect(index.findDefinitions('--primary')).toEqual([replacement, second])
  })

  it('removes definitions, references and declaration ownership entries', () => {
    const index = createCustomPropertyIndex()
    const definition = createDefinition(stylesUri, '--accent', 'var(--primary)')
    const reference = createReference('--primary', definition.declaration)

    index.register({
      documentUri: stylesUri,
      definitions: [definition],
      references: [reference],
    })

    expect(index.remove(stylesUri)).toBe(true)
    expect(index.size).toBe(0)
    expect(index.has(stylesUri)).toBe(false)
    expect(index.findDefinitions('--accent')).toEqual([])
    expect(index.findReferences('--primary')).toEqual([])
    expect(index.findReferencesInDefinition(definition)).toEqual([])
  })

  it('protects registered findings and returns independent snapshots', () => {
    const index = createCustomPropertyIndex()
    const definition = { ...createDefinition(stylesUri, '--primary') }

    const findings = {
      documentUri: stylesUri,
      definitions: [definition],
      references: [],
    }

    index.register(findings)

    const definitions = index.findDefinitions('--primary')
    const documents = index.list()

    definition.name = '--changed'
    findings.definitions.length = 0

    expect(index.findDefinitions('--primary')).toHaveLength(1)
    expect(index.findDefinitions('--changed')).toEqual([])

    index.remove(stylesUri)

    expect(definitions).toHaveLength(1)
    expect(documents).toHaveLength(1)
    expect(index.list()).toEqual([])
  })

  it('creates independent index instances', () => {
    const first = createCustomPropertyIndex()
    const second = createCustomPropertyIndex()

    first.register({
      documentUri: stylesUri,
      definitions: [createDefinition(stylesUri, '--primary')],
      references: [],
    })

    expect(first.size).toBe(1)
    expect(second.size).toBe(0)
    expect(second.findDefinitions('--primary')).toEqual([])
  })
})

describe('Contextual custom property indexing', () => {
  const cardContext = {
    ...createContext(stylesUri),
    scopes: [
      {
        kind: 'component' as const,
        owner: createLocation('file:///Card.vue', 0, 4),
      },
    ],
  }

  const badgeContext = {
    ...createContext(stylesUri),
    scopes: [
      {
        kind: 'component' as const,
        owner: createLocation('file:///Badge.vue', 0, 4),
      },
    ],
  }

  const card = createDefinition(stylesUri, '--accent', 'var(--primary)', 0, cardContext)

  const badge = createDefinition(stylesUri, '--accent', 'var(--primary)', 0, badgeContext)

  const cardReference = createReference('--primary', card.declaration, {
    context: cardContext,
  })

  const badgeReference = createReference('--primary', badge.declaration, {
    context: badgeContext,
  })

  function createFixture() {
    const index = createCustomPropertyIndex()

    index.register({
      documentUri: stylesUri,
      definitions: [card, badge],
      references: [cardReference, badgeReference],
    })

    return index
  }

  it('retains all contextual references in source-based lookup', () => {
    const index = createFixture()

    expect(index.findReferencesInDeclaration(card.declaration)).toEqual([
      cardReference,
      badgeReference,
    ])
  })

  it('restricts declaration lookup to the supplied scopes', () => {
    const index = createFixture()

    expect(index.findReferencesInDeclaration(card.declaration, cardContext.scopes)).toEqual([
      cardReference,
    ])

    expect(index.findReferencesInDeclaration(badge.declaration, badgeContext.scopes)).toEqual([
      badgeReference,
    ])
  })

  it('finds references within the contextual definition', () => {
    const index = createFixture()

    expect(index.findReferencesInDefinition(card)).toEqual([cardReference])
    expect(index.findReferencesInDefinition(badge)).toEqual([badgeReference])
  })

  it('distinguishes empty scopes from omitted scopes', () => {
    const index = createFixture()

    expect(index.findReferencesInDeclaration(card.declaration, [])).toEqual([])
    expect(index.findReferencesInDeclaration(card.declaration)).toHaveLength(2)
  })

  it('matches equivalent scope locations independently of object identity', () => {
    const index = createFixture()

    expect(
      index.findReferencesInDeclaration(card.declaration, [
        {
          kind: 'component',
          owner: createLocation('file:///Card.vue', 0, 4),
        },
      ]),
    ).toEqual([cardReference])
  })

  it('preserves independent contextual definitions as potential candidates', () => {
    const index = createFixture()

    const consumer = createReference(
      '--accent',
      createDeclaration(themeUri, 'color', 'var(--accent)'),
    )

    expect(
      index.findDependenciesForReference(consumer).map(({ definition }) => definition),
    ).toEqual([card, badge])
  })

  it('removes stale contextual references after document replacement', () => {
    const index = createFixture()

    index.register({
      documentUri: stylesUri,
      definitions: [badge],
      references: [badgeReference],
    })

    expect(index.findReferencesInDefinition(card)).toEqual([])
    expect(index.findReferencesInDefinition(badge)).toEqual([badgeReference])
    expect(index.findReferencesInDeclaration(card.declaration)).toEqual([badgeReference])
  })

  it('removes all contextual references when the source document is removed', () => {
    const index = createFixture()

    expect(index.remove(stylesUri)).toBe(true)
    expect(index.findReferencesInDefinition(card)).toEqual([])
    expect(index.findReferencesInDefinition(badge)).toEqual([])
    expect(index.findReferencesInDeclaration(card.declaration)).toEqual([])
  })
})
