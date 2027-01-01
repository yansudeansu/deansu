import type {
  InlineStyleDeclarationInput,
  InlineStyleFinding,
  SourceDocument,
  SourceLocation,
} from '../../packages/contracts/src/index.js'
import { describe, expect, it } from 'vitest'
import { createCssAdapter } from '../../packages/adapter-css/src/index.js'
import { createAdapterRegistry } from '../../packages/core/src/adapter-registry.js'
import { analyzeInlineStyle } from '../../packages/core/src/inline-style-analysis.js'

const uri = 'file:///tests/fixtures/projects/inline-style/inputs.tsx'

const document: SourceDocument = {
  uri,
  languageId: 'typescriptreact',
  content: 'marginTop: 8, opacity: 0.5, marginTop: 16',
}

const registry = createAdapterRegistry([createCssAdapter()])

function location(start: number, end: number): SourceLocation {
  return {
    uri,
    range: {
      start: { line: 0, column: start, offset: start },
      end: { line: 0, column: end, offset: end },
    },
  }
}

function input(
  property: string,
  value: string,
  start = 0,
  propertyEnd = 9,
  valueStart = 11,
  end = 12,
): InlineStyleDeclarationInput {
  return {
    property,
    value,
    location: location(start, end),
    propertyLocation: location(start, propertyEnd),
    valueLocation: location(valueStart, end),
  }
}

function finding(
  declarations: readonly InlineStyleDeclarationInput[],
  complete = true,
): InlineStyleFinding {
  return {
    location: location(0, document.content.length),
    element: location(0, document.content.length),
    entries: [],
    declarationInputs: {
      languageId: 'css',
      declarations,
      complete,
    },
  }
}

async function interpret(declarations: readonly InlineStyleDeclarationInput[], complete = true) {
  return analyzeInlineStyle(document, finding(declarations, complete), registry)
}

describe('Individual inline declaration interpretation', () => {
  it('interprets normalized properties using the CSS adapter', async () => {
    const result = await interpret([input('margin-top', '8px')])

    expect(result.status).toBe('complete')
    expect(result.adapterId).toBe(createCssAdapter().id)
    expect(result.declarations).toHaveLength(1)
    expect(result.declarations[0]).toMatchObject({
      property: 'margin-top',
      value: '8px',
      important: false,
      valueEvidence: 'grammar-matched',
    })
  })

  it('interprets supported unitless values', async () => {
    const result = await interpret([input('opacity', '0.5', 14, 21, 23, 26)])

    expect(result.status).toBe('complete')
    expect(result.declarations[0]).toMatchObject({
      property: 'opacity',
      value: '0.5',
      valueEvidence: 'grammar-matched',
    })
  })

  it('restores all original authored locations', async () => {
    const authored = input('margin-top', '8px')
    const result = await interpret([authored])
    const declaration = result.declarations[0]

    expect(declaration?.location).toEqual(authored.location)
    expect(declaration?.propertyLocation).toEqual(authored.propertyLocation)
    expect(declaration?.valueLocation).toEqual(authored.valueLocation)

    expect(
      document.content.slice(
        declaration?.propertyLocation?.range.start.offset,
        declaration?.propertyLocation?.range.end.offset,
      ),
    ).toBe('marginTop')

    expect(
      document.content.slice(
        declaration?.valueLocation?.range.start.offset,
        declaration?.valueLocation?.range.end.offset,
      ),
    ).toBe('8')
  })

  it('preserves input order independently of authored offsets', async () => {
    const later = input('margin-top', '16px', 28, 37, 39, 41)
    const earlier = input('opacity', '0.5', 14, 21, 23, 26)

    const result = await interpret([later, earlier])

    expect(result.status).toBe('complete')
    expect(result.declarations.map(({ property }) => property)).toEqual(['margin-top', 'opacity'])
    expect(result.declarations.map(({ location }) => location)).toEqual([
      later.location,
      earlier.location,
    ])
  })

  it('preserves case-sensitive custom properties', async () => {
    const result = await interpret([input('--Size', '8')])

    expect(result.status).toBe('complete')
    expect(result.declarations[0]).toMatchObject({
      property: '--Size',
      normalizedProperty: '--Size',
      value: '8',
    })
  })

  it('keeps differently cased custom properties distinct', async () => {
    const result = await interpret([input('--Size', '8'), input('--size', '16')])

    expect(result.status).toBe('complete')
    expect(
      result.declarations.map(({ normalizedProperty, value }) => [normalizedProperty, value]),
    ).toEqual([
      ['--Size', '8'],
      ['--size', '16'],
    ])
  })

  it('preserves custom property value whitespace', async () => {
    const result = await interpret([input('--spacing', ' 8px ')])

    expect(result.status).toBe('complete')
    expect(result.declarations[0]?.value).toBe(' 8px ')
  })

  it('preserves unresolved custom property grammar evidence', async () => {
    const result = await interpret([input('--accent', 'var(--other)')])

    expect(result.status).toBe('complete')
    expect(result.declarations[0]).toMatchObject({
      property: '--accent',
      value: 'var(--other)',
      valueEvidence: 'unresolved',
      important: false,
    })
  })

  it('rejects injected custom property importance', async () => {
    const result = await interpret([input('--Size', '8 !important')])

    expect(result.status).toBe('incomplete')
    expect(result.declarations).toEqual([])
  })

  it('rejects additional declarations after a custom property', async () => {
    const result = await interpret([input('--Size', '8; color: red')])

    expect(result.status).toBe('incomplete')
    expect(result.declarations).toEqual([])
  })

  it('preserves CSS-wide keyword evidence', async () => {
    const result = await interpret([input('color', 'inherit')])

    expect(result.status).toBe('complete')
    expect(result.declarations[0]?.cssWideKeyword).toBe('inherit')
  })

  it('preserves empty complete inputs', async () => {
    const result = await interpret([])

    expect(result.status).toBe('complete')
    expect(result.declarations).toEqual([])
  })

  it('preserves empty incomplete inputs', async () => {
    const result = await interpret([], false)

    expect(result.status).toBe('incomplete')
    expect(result.declarations).toEqual([])
  })

  it('retains known declarations in incomplete framework inputs', async () => {
    const result = await interpret([input('color', 'red')], false)

    expect(result.status).toBe('incomplete')
    expect(result.declarations[0]?.value).toBe('red')
  })

  it('retains supported inputs when another input is invalid', async () => {
    const result = await interpret([input('color', 'red'), input('opacity', 'not-an-opacity')])

    expect(result.status).toBe('incomplete')
    expect(result.declarations.map(({ property }) => property)).toEqual(['color'])
  })

  it('rejects injected additional declarations', async () => {
    const result = await interpret([input('color', 'red; opacity: 0')])

    expect(result.status).toBe('incomplete')
    expect(result.declarations).toEqual([])
  })

  it('preserves explicit declaration input importance', async () => {
    const declaration = { ...input('color', 'red'), important: true }
    const result = await interpret([declaration])

    expect(result.status).toBe('complete')
    expect(result.declarations).toHaveLength(1)
    expect(result.declarations[0]).toMatchObject({
      property: 'color',
      value: 'red',
      important: true,
      location: declaration.location,
      propertyLocation: declaration.propertyLocation,
      valueLocation: declaration.valueLocation,
    })
  })

  it('rejects injected importance independently of explicit importance', async () => {
    const result = await interpret([{ ...input('color', 'red !important'), important: true }])

    expect(result.status).toBe('incomplete')
    expect(result.declarations).toEqual([])
  })

  it('rejects injected importance', async () => {
    const result = await interpret([input('color', 'red !important')])

    expect(result.status).toBe('incomplete')
    expect(result.declarations).toEqual([])
  })

  it('rejects invalid CSS grammar', async () => {
    const result = await interpret([input('color', '10px')])

    expect(result.status).toBe('incomplete')
    expect(result.declarations).toEqual([])
  })

  it('rejects locations outside the authored document', async () => {
    const result = await interpret([
      {
        ...input('color', 'red'),
        location: location(0, document.content.length + 1),
      },
    ])

    expect(result.status).toBe('incomplete')
    expect(result.declarations).toEqual([])
  })

  it('rejects locations belonging to another document', async () => {
    const result = await interpret([
      {
        ...input('color', 'red'),
        valueLocation: {
          ...location(11, 12),
          uri: 'file:///other.tsx',
        },
      },
    ])

    expect(result.status).toBe('incomplete')
    expect(result.declarations).toEqual([])
  })

  it('rejects property locations outside the authored declaration', async () => {
    const result = await interpret([
      {
        ...input('color', 'red'),
        propertyLocation: location(0, 13),
      },
    ])

    expect(result.status).toBe('incomplete')
    expect(result.declarations).toEqual([])
  })

  it('reports unavailable styling interpretation as unsupported', async () => {
    const result = await analyzeInlineStyle(
      document,
      finding([input('color', 'red')]),
      createAdapterRegistry(),
    )

    expect(result.status).toBe('unsupported')
    expect(result.adapterId).toBeNull()
    expect(result.declarations).toEqual([])
  })

  it('rejects conflicting inline interpretation representations', async () => {
    const result = await analyzeInlineStyle(
      document,
      {
        ...finding([input('color', 'red')]),
        content: {
          languageId: 'css',
          location: location(0, 12),
        },
      },
      registry,
    )

    expect(result.status).toBe('unsupported')
    expect(result.declarations).toEqual([])
  })

  it('preserves immutable interpreted declaration evidence', async () => {
    const result = await interpret([input('color', 'red')])
    const declaration = result.declarations[0]

    expect(declaration).toBeDefined()
    expect(Object.isFrozen(result)).toBe(true)
    expect(Object.isFrozen(result.declarations)).toBe(true)
    expect(Object.isFrozen(declaration)).toBe(true)
    expect(Object.isFrozen(declaration?.location)).toBe(true)
    expect(Object.isFrozen(declaration?.location.range)).toBe(true)
    expect(Object.isFrozen(declaration?.propertyLocation?.range)).toBe(true)
    expect(Object.isFrozen(declaration?.valueLocation?.range)).toBe(true)
  })
})
