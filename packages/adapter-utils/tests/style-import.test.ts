import { describe, expect, it, vi } from 'vitest'
import { discoverStyleImports } from '../src/index.js'

function createImport(value: string) {
  return {
    type: 'ImportDeclaration',
    start: 0,
    end: value.length + 9,
    source: { value, start: 7, end: value.length + 9 },
  }
}

function location(start: number, end: number) {
  return {
    uri: 'file:///example.ts',
    range: {
      start: { line: 0, column: start, offset: start },
      end: { line: 0, column: end, offset: end },
    },
  }
}

describe('discoverStyleImports', () => {
  it.each([
    ['theme.css', 'css'],
    ['theme.CSS', 'css'],
    ['theme.scss', 'scss'],
    ['theme.sass', 'sass'],
    ['theme.less', 'less'],
    ['theme.styl', 'stylus'],
    ['theme.stylus', 'stylus'],
    ['theme.css?inline', 'css'],
    ['theme.css#fragment', 'css'],
  ])('discovers %s as %s', (specifier, languageId) => {
    expect(
      discoverStyleImports({ program: { body: [createImport(specifier)] } }, { location }),
    ).toEqual([
      {
        resolutionMode: 'module',
        specifier,
        languageId,
        location: location(0, specifier.length + 9),
        specifierLocation: location(8, specifier.length + 8),
        scopes: [{ kind: 'global' }],
      },
    ])
  })

  it('preserves repeated imports, order and module uncertainty', () => {
    const body = [
      createImport('./a.css'),
      createImport('./Card.MODULE.CSS?inline'),
      createImport('./a.css'),
    ]

    const references = discoverStyleImports({ program: { body } }, { location })

    expect(references.map(({ specifier }) => specifier)).toEqual([
      './a.css',
      './Card.MODULE.CSS?inline',
      './a.css',
    ])
    expect(references.map(({ scopes }) => scopes)).toEqual([
      [{ kind: 'global' }],
      [{ kind: 'unknown' }],
      [{ kind: 'global' }],
    ])
  })

  it('preserves compilation-dependent stylesheet requests', () => {
    const statement = {
      ...createImport('./other.css'),
      specifiers: [{ importKind: 'type' }],
    }

    expect(discoverStyleImports({ program: { body: [statement] } }, { location })).toEqual([
      {
        dependencyKind: 'type-specifier-dependent',
        resolutionMode: 'module',
        specifier: './other.css',
        languageId: 'css',
        location: location(0, statement.end),
        specifierLocation: location(8, statement.end - 1),
        scopes: [{ kind: 'global' }],
      },
    ])
  })

  it('preserves ordinary stylesheet evidence for mixed runtime imports', () => {
    const statement = {
      ...createImport('./other.css'),
      specifiers: [{ importKind: 'type' }, { importKind: 'value' }],
    }

    expect(discoverStyleImports({ program: { body: [statement] } }, { location })).toEqual(
      discoverStyleImports({ program: { body: [createImport('./other.css')] } }, { location }),
    )
  })

  it('ignores unsupported statements and specifiers', () => {
    const body = [
      { type: 'ExpressionStatement' },
      { ...createImport('./a.css'), importKind: 'type' },
      { ...createImport('./a.css'), importKind: 'typeof' },
      ...['', 'css', './theme.', './app.ts', './theme.toString'].map(createImport),
    ]
    const locate = vi.fn(location)

    expect(discoverStyleImports({ program: { body } }, { location: locate })).toEqual([])
    expect(locate).not.toHaveBeenCalled()
  })

  it('ignores imports without complete source positions', () => {
    const statement = createImport('./a.css')
    const body = [
      { ...statement, start: null },
      { type: statement.type, start: statement.start, source: statement.source },
      { ...statement, source: { ...statement.source, start: null } },
      { ...statement, source: { value: statement.source.value, start: statement.source.start } },
    ]
    const locate = vi.fn(location)

    expect(discoverStyleImports({ program: { body } }, { location: locate })).toEqual([])
    expect(locate).not.toHaveBeenCalled()
  })
})
