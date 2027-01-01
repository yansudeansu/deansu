import { describe, expect, it, vi } from 'vitest'
import { discoverLocalModuleImports } from '../src/module-import.js'

function authoredImport(specifier: string, start = 0, importKind = 'value') {
  return {
    type: 'ImportDeclaration',
    importKind,
    start,
    end: start + specifier.length + 9,
    source: {
      value: specifier,
      start: start + 7,
      end: start + specifier.length + 9,
    },
  }
}

function createSource() {
  return {
    location: vi.fn((start: number, end: number) => ({
      uri: 'file:///project/App.tsx',
      range: {
        start: { line: 0, column: start, offset: start },
        end: { line: 0, column: end, offset: end },
      },
    })),
  }
}

describe('Authored local module imports', () => {
  it('preserves local imports and repeated authored occurrences', () => {
    const source = createSource()
    const references = discoverLocalModuleImports(
      {
        program: {
          body: [
            authoredImport('./Card', 0),
            authoredImport('../components/Card.vue', 30),
            authoredImport('./Card', 80),
          ],
        },
      },
      source,
    )

    expect(references.map(({ specifier }) => specifier)).toEqual([
      './Card',
      '../components/Card.vue',
      './Card',
    ])

    expect(references.map(({ location }) => location.range.start.offset)).toEqual([0, 30, 80])
  })

  it('maps supported re-exports without mapping unsupported or non-module references', () => {
    const source = createSource()
    const references = discoverLocalModuleImports(
      {
        program: {
          body: [
            authoredImport('./theme.css'),
            authoredImport('./theme.module.scss'),
            authoredImport('./Card', 0, 'type'),
            authoredImport('react'),
            authoredImport('@/Card'),
            authoredImport('./Card.vue?raw'),
            authoredImport('https://example.com/Card.js'),
            { type: 'ExpressionStatement' },
            { ...authoredImport('./Card'), type: 'ExportNamedDeclaration' },
          ],
        },
      },
      source,
    )

    expect(references).toEqual([
      expect.objectContaining({
        specifier: './Card',
        dependencyKind: 're-export',
      }),
    ])
    expect(source.location).toHaveBeenCalledTimes(2)
    expect(source.location).toHaveBeenNthCalledWith(1, 0, 15)
    expect(source.location).toHaveBeenNthCalledWith(2, 8, 14)
  })

  it('preserves potentially runtime-relevant specifier-level type imports', () => {
    const statement = {
      ...authoredImport('./types'),
      specifiers: [{ importKind: 'type' }],
    }

    expect(
      discoverLocalModuleImports({ program: { body: [statement] } }, createSource()),
    ).toHaveLength(1)
  })
})
