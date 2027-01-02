import { createSourceLocationResolver } from '@deansu/contracts'
import type { SourceDocument } from '@deansu/contracts'
import { describe, expect, it } from 'vitest'
import { discoverScriptImportEvidence } from '../src/import-evidence.js'
import { parseScriptDocument } from '../src/parser.js'

function analyze(content: string) {
  const document: SourceDocument = {
    uri: 'file:///launch.tsx',
    languageId: 'typescriptreact',
    content,
  }

  const parsed = parseScriptDocument(document)
  expect(parsed.diagnostics).toEqual([])

  if (!parsed.ast) throw new Error('Expected parsed script')

  const location = createSourceLocationResolver(document)

  return {
    ...discoverScriptImportEvidence(parsed.ast, { location }),
    location,
  }
}

describe('authored dynamic dependency evidence', () => {
  it('preserves direct stylesheet requests and their source locations', () => {
    const content = "await import('./other.css')"
    const evidence = analyze(content)

    expect(evidence.moduleImports).toEqual([])
    expect(evidence.externalStyleReferences).toEqual([
      {
        dependencyKind: 'dynamic',
        specifier: './other.css',
        resolutionMode: 'module',
        languageId: 'css',
        scopes: [{ kind: 'global' }],
        location: evidence.location(6, content.length),
        specifierLocation: evidence.location(14, content.length - 2),
      },
    ])
  })

  it('preserves indirect local module requests', () => {
    const content = "await import('./additional-module.ts')"
    const evidence = analyze(content)

    expect(evidence.externalStyleReferences).toEqual([])
    expect(evidence.moduleImports).toEqual([
      {
        dependencyKind: 'dynamic',
        specifier: './additional-module.ts',
        location: evidence.location(6, content.length),
        specifierLocation: evidence.location(14, content.length - 2),
      },
    ])
  })

  it('preserves dynamic requests inside functions', () => {
    const evidence = analyze("const load = () => import('./other.css')")

    expect(evidence.externalStyleReferences).toMatchObject([
      {
        dependencyKind: 'dynamic',
        specifier: './other.css',
      },
    ])
  })

  it('recognizes template literals without substitutions', () => {
    const evidence = analyze('import(`./other.css`)')

    expect(evidence.externalStyleReferences).toMatchObject([
      {
        dependencyKind: 'dynamic',
        specifier: './other.css',
      },
    ])
  })

  it('preserves unknown CSS module scope', () => {
    const evidence = analyze("import('./other.module.css?inline')")

    expect(evidence.externalStyleReferences).toMatchObject([
      {
        dependencyKind: 'dynamic',
        specifier: './other.module.css?inline',
        languageId: 'css',
        scopes: [{ kind: 'unknown' }],
      },
    ])
  })

  it('does not classify ordinary method calls as dynamic imports', () => {
    const evidence = analyze("loader.import('./other.css')")

    expect(evidence.moduleImports).toEqual([])
    expect(evidence.externalStyleReferences).toEqual([])
  })

  it('distinguishes static and dynamic requests for the same stylesheet', () => {
    const evidence = analyze("import './other.css'; import('./other.css')")

    expect(evidence.externalStyleReferences).toHaveLength(2)
    expect(evidence.externalStyleReferences[0]).not.toHaveProperty('dependencyKind')
    expect(evidence.externalStyleReferences[1]?.dependencyKind).toBe('dynamic')
  })
})

it('preserves computed dynamic requests independently of literal dependencies', () => {
  const expressions = ['path', '`./themes/${name}.css`', "'./themes/' + name + '.css'"]

  const requests = expressions.map((expression) => `import(${expression})`)

  const document = {
    uri: 'file:///project/startup.ts',
    languageId: 'typescript' as const,
    content: [
      "import './base.css'",
      "const literal = () => import('./feature.ts')",
      ...requests.map((request, index) => `const load${index} = () => ${request}`),
      'const ordinary = () => loader.import(path)',
    ].join('\n'),
  }

  const parsed = parseScriptDocument(document)
  expect(parsed.diagnostics).toEqual([])

  const location = createSourceLocationResolver(document)
  expect.assert(parsed.ast !== undefined && parsed.ast !== null)
  const evidence = discoverScriptImportEvidence(parsed.ast, { location })

  expect(evidence.externalStyleReferences).toHaveLength(1)
  expect(evidence.externalStyleReferences[0]?.specifier).toBe('./base.css')

  expect(evidence.moduleImports).toHaveLength(1)
  expect(evidence.moduleImports[0]).toMatchObject({
    specifier: './feature.ts',
    dependencyKind: 'dynamic',
  })

  expect(evidence.unresolvedDynamicImports).toHaveLength(3)

  for (const [index, reference] of (evidence.unresolvedDynamicImports ?? []).entries()) {
    expect(reference).not.toHaveProperty('specifier')
    expect(reference.location.uri).toBe(document.uri)
    expect(reference.argumentLocation.uri).toBe(document.uri)

    expect(
      document.content.slice(
        reference.location.range.start.offset,
        reference.location.range.end.offset,
      ),
    ).toBe(requests[index])

    expect(
      document.content.slice(
        reference.argumentLocation.range.start.offset,
        reference.argumentLocation.range.end.offset,
      ),
    ).toBe(expressions[index])
  }
})
