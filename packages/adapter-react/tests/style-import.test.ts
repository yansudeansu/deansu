import type { SourceDocument, SourceLocation } from '@deansu/contracts'
import { describe, expect, it } from 'vitest'
import { reactAdapter } from '../src/index.js'

async function analyze(
  content: string,
  languageId: SourceDocument['languageId'] = 'javascriptreact',
) {
  const document: SourceDocument = {
    uri: 'file:///Example',
    languageId,
    content,
  }

  const result = await reactAdapter.analyze(document)

  expect(result.status).toBe('complete')
  expect(result.diagnostics).toEqual([])
  expect(result.styleBlocks).toEqual([])

  return result
}

function readText(content: string, location?: SourceLocation): string | undefined {
  return location
    ? content.slice(location.range.start.offset, location.range.end.offset)
    : undefined
}

describe('React stylesheet imports', () => {
  it('returns no stylesheet references without imports', async () => {
    const result = await analyze('const App = () => <main />')

    expect(result.externalStyleReferences).toEqual([])
  })

  it('discovers side-effect stylesheet imports', async () => {
    const content = "import './theme.css'"
    const result = await analyze(content)
    const [reference] = result.externalStyleReferences ?? []

    expect(result.externalStyleReferences).toHaveLength(1)

    expect(reference).toMatchObject({
      specifier: './theme.css',
      languageId: 'css',
      scopes: [{ kind: 'global' }],
    })

    expect(readText(content, reference?.location)).toBe(content)
    expect(readText(content, reference?.specifierLocation)).toBe('./theme.css')
  })

  it.each([
    ['css', 'css'],
    ['scss', 'scss'],
    ['sass', 'sass'],
    ['less', 'less'],
    ['styl', 'stylus'],
    ['stylus', 'stylus'],
    ['CSS', 'css'],
    ['SCSS', 'scss'],
    ['Less', 'less'],
  ])('recognizes the %s extension as %s', async (extension, languageId) => {
    const specifier = `./theme.${extension}`
    const result = await analyze(`import '${specifier}'`)

    expect(result.externalStyleReferences).toHaveLength(1)

    expect(result.externalStyleReferences?.[0]).toMatchObject({
      specifier,
      languageId,
      scopes: [{ kind: 'global' }],
    })
  })

  it.each([
    "import './theme.css'",
    'import "./theme.css"',
    "import styles from './theme.css'",
    "import * as styles from './theme.css'",
    "import { theme } from './theme.css'",
  ])('discovers authored stylesheet references for %s', async (content) => {
    const result = await analyze(content)
    const [reference] = result.externalStyleReferences ?? []

    expect(result.externalStyleReferences).toHaveLength(1)

    expect(reference).toMatchObject({
      specifier: './theme.css',
      languageId: 'css',
      scopes: [{ kind: 'global' }],
    })

    expect(readText(content, reference?.location)).toBe(content)
    expect(readText(content, reference?.specifierLocation)).toBe('./theme.css')
  })

  it.each([
    ['./theme.css?inline', 'css'],
    ['./theme.css#theme', 'css'],
    ['./theme.scss?raw#theme', 'scss'],
    ['./theme.less#theme?raw', 'less'],
    ['@package/theme.css', 'css'],
    ['https://example.com/theme.css', 'css'],
    ['/styles/theme.css', 'css'],
  ])('preserves the complete authored specifier %s', async (specifier, languageId) => {
    const content = `import '${specifier}'`
    const result = await analyze(content)
    const [reference] = result.externalStyleReferences ?? []

    expect(result.externalStyleReferences).toHaveLength(1)

    expect(reference).toMatchObject({
      specifier,
      languageId,
      scopes: [{ kind: 'global' }],
    })

    expect(readText(content, reference?.specifierLocation)).toBe(specifier)
  })

  it('preserves decoded specifiers and original escaped source ranges', async () => {
    const content = String.raw`import './th\u0065me\x2ecss'`
    const result = await analyze(content)
    const [reference] = result.externalStyleReferences ?? []

    expect(result.externalStyleReferences).toHaveLength(1)

    expect(reference).toMatchObject({
      specifier: './theme.css',
      languageId: 'css',
    })

    expect(readText(content, reference?.location)).toBe(content)

    expect(readText(content, reference?.specifierLocation)).toBe(String.raw`./th\u0065me\x2ecss`)
  })

  it('preserves exact UTF-16 import and specifier locations', async () => {
    const content = '/* 😀 */\r\nimport "./theme.css";'
    const result = await analyze(content)
    const start = content.indexOf('import')
    const specifierStart = content.indexOf('./theme.css')
    const specifierEnd = specifierStart + './theme.css'.length

    expect(result.externalStyleReferences).toEqual([
      {
        resolutionMode: 'module',
        specifier: './theme.css',
        languageId: 'css',
        scopes: [{ kind: 'global' }],
        location: {
          uri: 'file:///Example',
          range: {
            start: { line: 1, column: 0, offset: start },
            end: {
              line: 1,
              column: content.length - start,
              offset: content.length,
            },
          },
        },
        specifierLocation: {
          uri: 'file:///Example',
          range: {
            start: {
              line: 1,
              column: specifierStart - start,
              offset: specifierStart,
            },
            end: {
              line: 1,
              column: specifierEnd - start,
              offset: specifierEnd,
            },
          },
        },
      },
    ])
  })

  it('preserves multiline import declaration locations', async () => {
    const content = ['import {', '  theme,', '} from', '  "./theme.css";'].join('\n')

    const result = await analyze(content)
    const [reference] = result.externalStyleReferences ?? []

    expect(result.externalStyleReferences).toHaveLength(1)
    expect(readText(content, reference?.location)).toBe(content)
    expect(readText(content, reference?.specifierLocation)).toBe('./theme.css')

    expect(reference?.specifierLocation.range.start).toEqual({
      line: 3,
      column: 3,
      offset: content.indexOf('./theme.css'),
    })
  })

  it('preserves multiple imports and repeated occurrences in authored order', async () => {
    const imports = ["import './first.css'", "import './second.scss'", "import './first.css'"]

    const content = imports.join('\n')
    const result = await analyze(content)
    const references = result.externalStyleReferences ?? []

    expect(references.map(({ specifier }) => specifier)).toEqual([
      './first.css',
      './second.scss',
      './first.css',
    ])

    expect(references.map(({ location }) => readText(content, location))).toEqual(imports)

    expect(references[0]?.location).not.toEqual(references[2]?.location)
  })

  it('does not associate document-level imports with individual components', async () => {
    const result = await analyze(`
import './theme.css'

const Header = () => <header />
const Footer = () => <footer />
`)

    expect(result.componentDeclarations).toHaveLength(2)
    expect(result.externalStyleReferences).toHaveLength(1)

    expect(result.externalStyleReferences?.[0]?.scopes).toEqual([{ kind: 'global' }])
  })
})

describe('React potential CSS Module imports', () => {
  it.each([
    ['./Card.module.css', 'css'],
    ['./Card.module.scss', 'scss'],
    ['./Card.module.sass', 'sass'],
    ['./Card.module.less', 'less'],
    ['./Card.module.styl', 'stylus'],
    ['./Card.MODULE.CSS', 'css'],
    ['./Card.module.css?inline', 'css'],
    ['./Card.module.css#theme', 'css'],
  ])('preserves unknown styling scope for %s', async (specifier, languageId) => {
    const content = `import styles from '${specifier}'`
    const result = await analyze(content)

    expect(result.externalStyleReferences).toHaveLength(1)

    expect(result.externalStyleReferences?.[0]).toMatchObject({
      specifier,
      languageId,
    })

    expect(result.externalStyleReferences?.[0]?.scopes).toEqual([{ kind: 'unknown' }])
  })

  it('recognizes module filenames independently of import bindings', async () => {
    const result = await analyze("import './Card.module.css'")

    expect(result.externalStyleReferences?.[0]?.scopes).toEqual([{ kind: 'unknown' }])
  })

  it.each([
    './module.css',
    './module/Card.css',
    './Card.module/theme.css',
    './Card.module-theme.css',
  ])('does not infer module scope from unrelated filename syntax %s', async (specifier) => {
    const result = await analyze(`import '${specifier}'`)

    expect(result.externalStyleReferences).toHaveLength(1)

    expect(result.externalStyleReferences?.[0]?.scopes).toEqual([{ kind: 'global' }])
  })

  it('does not resolve CSS Module bindings into class names', async () => {
    const result = await analyze(`
import styles from './Card.module.css'

const Card = () => <section className={styles.card} />
`)

    expect(result.externalStyleReferences).toHaveLength(1)

    expect(result.externalStyleReferences?.[0]?.scopes).toEqual([{ kind: 'unknown' }])

    expect(result.classReferences).toMatchObject([
      { kind: 'unresolved', expression: 'styles.card' },
    ])
  })
})

describe('React stylesheet import boundaries', () => {
  it.each([
    '',
    'css',
    './theme',
    './theme.',
    './theme.js',
    './theme.ts',
    './theme.css.js',
    './theme.json',
    './theme.svg',
    './theme.postcss',
    './theme.constructor',
    './theme.toString',
    './theme.__proto__',
    './theme?file=theme.css',
    './theme#theme.css',
  ])('ignores unsupported stylesheet specifiers %j', async (specifier) => {
    const result = await analyze(`import '${specifier}'`)

    expect(result.externalStyleReferences).toEqual([])
  })

  it('ignores TypeScript type-only imports', async () => {
    const result = await analyze("import type Theme from './theme.css'", 'typescriptreact')

    expect(result.externalStyleReferences).toEqual([])
  })

  it('discovers stylesheet imports in TypeScript documents', async () => {
    const result = await analyze(
      `
import './theme.css'

interface Props {
  active: boolean
}

const App = ({ active }: Props) => <main className={active ? 'active' : ''} />
`,
      'typescriptreact',
    )

    expect(result.externalStyleReferences).toHaveLength(1)

    expect(result.externalStyleReferences?.[0]).toMatchObject({
      specifier: './theme.css',
      languageId: 'css',
    })
  })

  it('preserves dynamic stylesheet imports without interpreting require calls', async () => {
    const content = `
const theme = import('./theme.css')
const styles = require('./styles.css')
`
    const result = await analyze(content)
    const [reference] = result.externalStyleReferences ?? []

    expect(result.externalStyleReferences).toHaveLength(1)
    expect(reference).toMatchObject({
      specifier: './theme.css',
      dependencyKind: 'dynamic',
      resolutionMode: 'module',
      languageId: 'css',
      scopes: [{ kind: 'global' }],
    })

    expect(readText(content, reference?.location)).toBe("import('./theme.css')")
    expect(readText(content, reference?.specifierLocation)).toBe('./theme.css')
    expect(result.unresolvedDynamicImports).toBeUndefined()
  })

  it('preserves computed dynamic requests without inventing module targets', async () => {
    const content = `
const theme = import(themePath)
const feature = import('./feature.ts')
const ordinary = loader.import('./ignored.css')
`
    const result = await analyze(content)

    expect(result.externalStyleReferences).toEqual([])
    expect(result.moduleImports).toMatchObject([
      { specifier: './feature.ts', dependencyKind: 'dynamic' },
    ])

    expect(result.unresolvedDynamicImports).toHaveLength(1)

    const [reference] = result.unresolvedDynamicImports ?? []

    expect(reference?.location.uri).toBe(result.documentUri)
    expect(reference?.argumentLocation.uri).toBe(result.documentUri)
    expect(readText(content, reference?.location)).toBe('import(themePath)')
    expect(readText(content, reference?.argumentLocation)).toBe('themePath')
    expect(reference).not.toHaveProperty('specifier')
  })

  it('does not interpret stylesheet re-exports as imports', async () => {
    const result = await analyze(`
export { default as theme } from './theme.css'
export * from './styles.css'
`)

    expect(result.externalStyleReferences).toEqual([])
  })

  it('ignores stylesheet import syntax inside comments and strings', async () => {
    const result = await analyze(`
// import './first.css'
/* import './second.css' */
const source = "import './third.css'"
`)

    expect(result.externalStyleReferences).toEqual([])
  })

  it('does not interpret JSX style elements as embedded stylesheets', async () => {
    const result = await analyze('const view = <style>{".card { color: red; }"}</style>')

    expect(result.externalStyleReferences).toEqual([])
    expect(result.styleBlocks).toEqual([])
    expect(result.elements?.[0]?.tagName).toBe('style')
  })
})

describe('React TypeScript stylesheet import semantics', () => {
  it.each([
    "import type { Theme } from './theme.css'",
    "import type * as Theme from './theme.css'",
  ])('ignores declaration-level type-only imports: %s', async (content) => {
    const result = await analyze(content, 'typescriptreact')

    expect(result.externalStyleReferences).toEqual([])
  })

  it.each([
    "import { type Theme } from './theme.css'",
    "import { type Theme, type Palette } from './theme.css'",
    "import { type Theme, styles } from './theme.css'",
    "import styles, { type Theme } from './theme.css'",
    "import {} from './theme.css'",
  ])('preserves potentially runtime-relevant imports: %s', async (content) => {
    const result = await analyze(content, 'typescriptreact')
    const [reference] = result.externalStyleReferences ?? []

    expect(result.externalStyleReferences).toHaveLength(1)

    expect(reference).toMatchObject({
      specifier: './theme.css',
      languageId: 'css',
      scopes: [{ kind: 'global' }],
    })

    expect(readText(content, reference?.location)).toBe(content)
    expect(readText(content, reference?.specifierLocation)).toBe('./theme.css')
  })

  it('preserves unknown module scope for specifier-level type imports', async () => {
    const content = "import { type Styles } from './Card.module.css'"
    const result = await analyze(content, 'typescriptreact')
    const [reference] = result.externalStyleReferences ?? []

    expect(result.externalStyleReferences).toHaveLength(1)

    expect(reference).toMatchObject({
      specifier: './Card.module.css',
      languageId: 'css',
      scopes: [{ kind: 'unknown' }],
    })

    expect(readText(content, reference?.location)).toBe(content)
    expect(readText(content, reference?.specifierLocation)).toBe('./Card.module.css')
  })
})
