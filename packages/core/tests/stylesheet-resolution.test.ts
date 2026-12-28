import type { StylesheetImport } from '@deansu/contracts'
import { describe, expect, it } from 'vitest'

import {
  resolveStylesheetImports,
  type StylesheetImportDocument,
} from '../src/stylesheet-resolution.js'

function uri(name: string): string {
  return `playground:///${name}`
}

function stylesheet(name: string, ...specifiers: string[]): StylesheetImportDocument {
  return {
    uri: uri(name),
    imports: specifiers.map((specifier): StylesheetImport => {
      const location = {
        uri: uri(name),
        range: {
          start: { line: 0, column: 0, offset: 0 },
          end: { line: 0, column: 1, offset: 1 },
        },
      }

      return {
        specifier,
        location,
        specifierLocation: location,
        placement: 'leading',
      }
    }),
  }
}

function resolve(...documents: StylesheetImportDocument[]) {
  return resolveStylesheetImports(uri('index.css'), documents, (specifier, importerUri) =>
    /^[a-zA-Z0-9_.-]+\.css$/.test(specifier) || /^\.\/[a-zA-Z0-9_.-]+\.css$/.test(specifier)
      ? {
          kind: 'resolved',
          uri:
            importerUri.slice(0, importerUri.lastIndexOf('/') + 1) + specifier.replace(/^\.\//, ''),
        }
      : { kind: 'unsupported' },
  )
}

describe('Stylesheet import resolution', () => {
  it('resolves an empty entry stylesheet', () => {
    const result = resolve(stylesheet('index.css'))

    expect(result.orderedUris).toEqual([uri('index.css')])
    expect(result.diagnostics).toEqual([])
  })

  it('follows import order independently of document order', () => {
    const result = resolve(
      stylesheet('index.css', './buttons.css', './tokens.css'),
      stylesheet('tokens.css'),
      stylesheet('buttons.css'),
    )

    expect(result.orderedUris).toEqual([uri('buttons.css'), uri('tokens.css'), uri('index.css')])
  })

  it('excludes unimported stylesheets', () => {
    const result = resolve(stylesheet('index.css'), stylesheet('unused.css'))

    expect(result.orderedUris).toEqual([uri('index.css')])
  })

  it('resolves nested imports', () => {
    const result = resolve(
      stylesheet('index.css', './buttons.css'),
      stylesheet('buttons.css', './tokens.css'),
      stylesheet('tokens.css'),
    )

    expect(result.orderedUris).toEqual([uri('tokens.css'), uri('buttons.css'), uri('index.css')])
  })

  it('preserves repeated imports through different branches', () => {
    const result = resolve(
      stylesheet('index.css', './a.css', './b.css'),
      stylesheet('a.css', './shared.css'),
      stylesheet('b.css', './shared.css'),
      stylesheet('shared.css'),
    )

    expect(result.orderedUris).toEqual([
      uri('shared.css'),
      uri('a.css'),
      uri('shared.css'),
      uri('b.css'),
      uri('index.css'),
    ])

    expect(result.diagnostics).toEqual([])
  })

  it('preserves import locations in the resolution tree', () => {
    const entry = stylesheet('index.css', './buttons.css')

    const result = resolve(entry, stylesheet('buttons.css'))

    expect(result.entry?.imports[0]?.rule).toBe(entry.imports[0])

    expect(result.entry?.imports[0]?.stylesheet.uri).toBe(uri('buttons.css'))
  })

  it('reports a missing stylesheet at the import location', () => {
    const entry = stylesheet('index.css', './missing.css')
    const result = resolve(entry)

    expect(result.diagnostics).toEqual([
      expect.objectContaining({
        code: 'stylesheet-import-missing',
        location: entry.imports[0]?.location,
      }),
    ])
  })

  it('reports a missing entry point', () => {
    const result = resolve(stylesheet('buttons.css'))

    expect(result.entry).toBeUndefined()
    expect(result.orderedUris).toEqual([])

    expect(result.diagnostics[0]?.code).toBe('stylesheet-entry-missing')
  })

  it('detects circular imports', () => {
    const result = resolve(
      stylesheet('index.css', './buttons.css'),
      stylesheet('buttons.css', './index.css'),
    )

    expect(result.diagnostics[0]?.code).toBe('stylesheet-import-cycle')

    expect(result.orderedUris).toEqual([uri('buttons.css'), uri('index.css')])
  })

  it('detects self imports', () => {
    const result = resolve(stylesheet('index.css', './index.css'))

    expect(result.diagnostics[0]?.code).toBe('stylesheet-import-cycle')

    expect(result.orderedUris).toEqual([uri('index.css')])
  })

  it('reports unsupported external imports', () => {
    const result = resolve(stylesheet('index.css', 'https://example.com/styles.css'))

    expect(result.diagnostics[0]?.code).toBe('stylesheet-import-unsupported')

    expect(result.orderedUris).toEqual([uri('index.css')])
  })

  it('does not resolve late imports', () => {
    const entry = stylesheet('index.css', './buttons.css')

    const result = resolve(
      {
        ...entry,
        imports: entry.imports.map((rule) => ({
          ...rule,
          placement: 'late',
        })),
      },
      stylesheet('buttons.css'),
    )

    expect(result.diagnostics[0]?.code).toBe('stylesheet-import-late')

    expect(result.orderedUris).toEqual([uri('index.css')])
  })

  it('reports unsupported import modifiers', () => {
    const entry = stylesheet('index.css', './buttons.css')

    const result = resolve(
      {
        ...entry,
        imports: entry.imports.map((rule) => ({
          ...rule,
          modifiers: 'layer(components)',
        })),
      },
      stylesheet('buttons.css'),
    )

    expect(result.diagnostics[0]?.code).toBe('stylesheet-import-modifiers-unsupported')

    expect(result.orderedUris).toEqual([uri('index.css')])
  })

  it('bounds excessive import expansion', () => {
    const result = resolve(
      stylesheet('index.css', ...Array.from({ length: 1100 }, () => './buttons.css')),
      stylesheet('buttons.css'),
    )

    expect(result.orderedUris).toHaveLength(1024)
    expect(result.diagnostics).toHaveLength(1)

    expect(result.diagnostics[0]?.code).toBe('stylesheet-import-limit')
  })
})
