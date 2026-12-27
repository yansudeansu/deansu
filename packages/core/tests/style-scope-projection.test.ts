import type { SourceDocument, StyleScope } from '@deansu/contracts'
import { describe, expect, it } from 'vitest'
import { createSourceLocationResolver } from '../src/source.js'
import { projectStylingScopes } from '../src/style-scope-projection.js'
import { createStylingResult } from './fixtures/document-analysis.js'

const stylesheet: SourceDocument = {
  uri: 'file:///project/shared.css',
  languageId: 'css',
  content: 'card',
}

function componentScope(name: string): StyleScope {
  return {
    kind: 'component',
    owner: createSourceLocationResolver({
      uri: `file:///project/${name}.vue`,
      languageId: 'vue',
      content: 'card',
    })(0, 4),
  }
}

const cardScope = componentScope('Card')
const badgeScope = componentScope('Badge')
const globalScope = { kind: 'global' } as const

describe('Styling scope projection', () => {
  it('preserves independent component contexts for shared stylesheets', () => {
    const original = createStylingResult(stylesheet)

    const card = projectStylingScopes(original, [cardScope])
    const badge = projectStylingScopes(original, [badgeScope])

    expect(card.rules[0]?.scopes).toEqual([cardScope])
    expect(badge.rules[0]?.scopes).toEqual([badgeScope])
    expect(original.rules[0]?.scopes).toEqual([globalScope])

    expect(card.classDefinitions[0]?.scopes).toEqual([cardScope])
    expect(badge.classDefinitions[0]?.scopes).toEqual([badgeScope])
    expect(original.classDefinitions[0]?.scopes).toEqual([globalScope])
  })

  it('projects custom property definitions and references consistently', () => {
    const original = createStylingResult(stylesheet)
    const projected = projectStylingScopes(original, [cardScope])

    expect(projected.customProperties?.definitions[0]?.context.scopes).toEqual([cardScope])
    expect(projected.customProperties?.references[0]?.context.scopes).toEqual([cardScope])
    expect(original.customProperties?.definitions[0]?.context.scopes).toEqual([globalScope])
    expect(original.customProperties?.references[0]?.context.scopes).toEqual([globalScope])
  })

  it('preserves authored locations and stylesheet identity', () => {
    const original = createStylingResult(stylesheet)
    const projected = projectStylingScopes(original, [cardScope])

    expect(projected.documentUri).toBe(stylesheet.uri)
    expect(projected.rules[0]?.location).toEqual(original.rules[0]?.location)
    expect(projected.rules[0]?.selectors).toEqual(original.rules[0]?.selectors)
    expect(projected.rules[0]?.declarations).toEqual(original.rules[0]?.declarations)
    expect(projected.classDefinitions[0]?.location).toEqual(original.classDefinitions[0]?.location)
    expect(projected.classDefinitions[0]?.selectorLocation).toEqual(
      original.classDefinitions[0]?.selectorLocation,
    )
    expect(projected.customProperties?.definitions[0]?.location).toEqual(
      original.customProperties?.definitions[0]?.location,
    )
    expect(projected.customProperties?.references[0]?.location).toEqual(
      original.customProperties?.references[0]?.location,
    )
  })

  it('normalizes repeated global scopes', () => {
    const projected = projectStylingScopes(createStylingResult(stylesheet), [
      globalScope,
      globalScope,
    ])

    expect(projected.rules[0]?.scopes).toEqual([globalScope])
    expect(projected.classDefinitions[0]?.scopes).toEqual([globalScope])
  })

  it('preserves existing non-global styling boundaries', () => {
    const original = projectStylingScopes(createStylingResult(stylesheet), [{ kind: 'unknown' }])

    const projected = projectStylingScopes(original, [cardScope])

    expect(projected.rules[0]?.scopes).toEqual([cardScope, { kind: 'unknown' }])
    expect(original.rules[0]?.scopes).toEqual([{ kind: 'unknown' }])
  })

  it('preserves inner boundaries when the outer scope is global', () => {
    const original = projectStylingScopes(createStylingResult(stylesheet), [cardScope])

    const projected = projectStylingScopes(original, [globalScope])

    expect(projected).toEqual(original)
  })

  it('preserves absent custom property findings', () => {
    const original = createStylingResult(stylesheet, 'complete', false)
    const projected = projectStylingScopes(original, [cardScope])

    expect(projected.customProperties).toBeUndefined()
    expect(Object.hasOwn(projected, 'customProperties')).toBe(false)
  })

  it('preserves imports and diagnostics without changing their locations', () => {
    const location = createSourceLocationResolver(stylesheet)(0, 4)

    const original = {
      ...createStylingResult(stylesheet, 'partial'),
      imports: [
        {
          specifier: './tokens.css',
          location,
          specifierLocation: location,
          placement: 'leading' as const,
        },
      ],
      diagnostics: [
        {
          code: 'test-partial',
          severity: 'warning' as const,
          message: 'Incomplete styling analysis',
          source: 'test-css',
          location,
        },
      ],
    }

    const projected = projectStylingScopes(original, [cardScope])

    expect(projected.status).toBe('partial')
    expect(projected.imports).toEqual(original.imports)
    expect(projected.diagnostics).toEqual(original.diagnostics)
  })

  it('returns immutable projected scopes without freezing consumer inputs', () => {
    const scopes: StyleScope[] = [cardScope]
    const original = createStylingResult(stylesheet)

    const projected = projectStylingScopes(original, scopes)

    expect(Object.isFrozen(projected)).toBe(true)
    expect(Object.isFrozen(projected.rules)).toBe(true)
    expect(Object.isFrozen(projected.rules[0]?.scopes)).toBe(true)
    expect(Object.isFrozen(projected.rules[0]?.scopes[0])).toBe(true)
    expect(Object.isFrozen(scopes)).toBe(false)
    expect(Object.isFrozen(cardScope)).toBe(false)
    expect(Object.isFrozen(original)).toBe(false)

    scopes.push(badgeScope)

    expect(projected.rules[0]?.scopes).toEqual([cardScope])
  })
})
