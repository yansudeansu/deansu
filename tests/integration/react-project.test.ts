import { describe, expect, it } from 'vitest'
import { reactAdapter } from '../../packages/adapter-react/src/index.js'
import { createAdapterRegistry } from '../../packages/core/src/index.js'
import { traceContextualColorInheritance } from '../../packages/core/src/contextual-color-inheritance.js'
import { collectContextualStylesheets } from '../../packages/core/src/contextual-stylesheets.js'
import {
  collectMarkupContexts,
  collectMarkupTargets,
} from '../../packages/core/src/markup-context.js'
import { evaluateMarkupParent } from '../../packages/core/src/markup-relationships.js'
import { readFixtureLocation } from './helpers/fixture-location.js'
import { createFixtureProjectAnalyzer, reactFixture } from './helpers/fixture-project.js'

async function analyzeProject() {
  const { analyzer } = createFixtureProjectAnalyzer(reactFixture)
  const update = await analyzer.analyze()

  if (update.kind !== 'updated') {
    throw new Error('Expected completed project analysis')
  }

  return update.result
}

describe('React adapter registration', () => {
  it('selects the React adapter for JSX and TSX documents', () => {
    const registry = createAdapterRegistry([reactAdapter])

    expect(registry.get('react')).toBe(reactAdapter)
    expect(registry.select('javascriptreact', 'framework')).toBe(reactAdapter)
    expect(registry.select('typescriptreact', 'framework')).toBe(reactAdapter)
    expect(registry.select('typescript', 'framework')).toBeUndefined()
    expect(registry.select('javascript', 'framework')).toBeUndefined()
    expect(registry.select('typescriptreact', 'styling')).toBeUndefined()
  })
})

describe('React project orchestration', () => {
  it('analyzes supported JSX, TSX and CSS documents', async () => {
    const result = await analyzeProject()

    expect(result.status).toBe('partial')
    expect(result.documents).toHaveLength(5)

    expect(result.documents.map(({ adapterId }) => adapterId)).toEqual([
      'react',
      'react',
      'react',
      'css',
      'css',
    ])

    expect(result.documents.map(({ result }) => result.status)).toEqual([
      'complete',
      'complete',
      'complete',
      'complete',
      'complete',
    ])

    expect(result.embeddedStyles).toEqual([])
    expect(result.externalTemplates).toEqual([])
    expect(result.importedStyles).toEqual([])
  })

  it('discovers authored stylesheet imports and their original locations', async () => {
    const result = await analyzeProject()

    const references = result.documents.flatMap((analysis) =>
      analysis.kind === 'framework' ? (analysis.result.externalStyleReferences ?? []) : [],
    )

    expect(references).toMatchObject([
      {
        specifier: './styles/theme.css',
        languageId: 'css',
        scopes: [{ kind: 'global' }],
      },
      {
        specifier: './styles/tokens.scss',
        languageId: 'scss',
        scopes: [{ kind: 'global' }],
      },
      {
        specifier: '../styles/Card.module.css',
        languageId: 'css',
        scopes: [{ kind: 'unknown' }],
      },
    ])

    for (const reference of references) {
      expect(readFixtureLocation(reactFixture, reference.specifierLocation)).toBe(
        reference.specifier,
      )

      expect(readFixtureLocation(reactFixture, reference.location)).toMatch(/^import /)
    }
  })

  it('analyzes supported external stylesheets without resolving CSS module bindings', async () => {
    const result = await analyzeProject()

    expect(result.externalStyles).toHaveLength(2)

    const theme = result.externalStyles.find(({ targetUri }) =>
      targetUri.endsWith('/styles/theme.css'),
    )

    const module = result.externalStyles.find(({ targetUri }) =>
      targetUri.endsWith('/styles/Card.module.css'),
    )

    expect(theme).toMatchObject({
      adapterId: 'css',
      result: { status: 'complete' },
      reference: { scopes: [{ kind: 'global' }] },
    })

    expect(module).toMatchObject({
      adapterId: 'css',
      result: { status: 'complete' },
      reference: { scopes: [{ kind: 'unknown' }] },
    })

    if (!theme || !module) {
      throw new Error('Expected both supported external stylesheets')
    }

    expect(theme.result.rules.length).toBeGreaterThan(0)
    expect(module.result.rules).toHaveLength(1)

    for (const rule of theme.result.rules) {
      expect(rule.scopes).toEqual([{ kind: 'global' }])
      expect(rule.location.uri).toBe(theme.targetUri)
    }

    for (const rule of module.result.rules) {
      expect(rule.scopes).toEqual([{ kind: 'unknown' }])
      expect(rule.location.uri).toBe(module.targetUri)
    }
  })
})

describe('React project styling boundaries', () => {
  it('preserves unsupported SCSS documents without interpreting them as CSS', async () => {
    const result = await analyzeProject()

    const tokens = reactFixture.documents.find(({ languageId }) => languageId === 'scss')

    if (!tokens) {
      throw new Error('Expected the SCSS fixture document')
    }

    expect(tokens.content).toContain('$spacing: 1rem;')
    expect(tokens.content).toContain('padding: $spacing;')
    expect(result.unsupportedDocuments).toEqual([tokens])
    expect(result.status).toBe('partial')
    expect(result.diagnostics).toMatchObject([
      {
        code: 'core-unsupported-project-language',
        severity: 'warning',
        source: 'core',
        message: 'No analysis adapter supports language: scss',
        location: {
          uri: tokens.uri,
          range: {
            start: { offset: 0 },
            end: { offset: 0 },
          },
        },
      },
      {
        code: 'core-resource-unsupported-language',
        severity: 'warning',
        source: 'core',
        message: 'Unsupported stylesheet language (scss): ./styles/tokens.scss',
        location: {
          uri: 'file:///tests/fixtures/projects/react/App.tsx',
        },
      },
    ])

    const relationship = result.resourceRelationships.find(
      ({ resource }) => resource.reference.specifier === './styles/tokens.scss',
    )

    if (!relationship) {
      throw new Error('Expected the SCSS resource relationship')
    }

    expect(result.diagnostics[1]?.location).toEqual(relationship.resource.reference.location)

    expect(readFixtureLocation(reactFixture, relationship.resource.reference.location)).toBe(
      "import './styles/tokens.scss'",
    )

    expect(result.documents.some(({ document }) => document.uri === tokens.uri)).toBe(false)
    expect(result.externalStyles.some(({ targetUri }) => targetUri === tokens.uri)).toBe(false)

    for (const findings of [result.findings, result.contextualFindings]) {
      expect(findings.styleRules.length).toBeGreaterThan(0)
      expect(findings.styleRules.some(({ location }) => location.uri === tokens.uri)).toBe(false)
      expect(findings.classes.definitions.some(({ name }) => name === 'panel')).toBe(false)
      expect(findings.classes.references).toEqual(
        expect.arrayContaining([
          expect.objectContaining({ kind: 'static', name: 'dashboard' }),
          expect.objectContaining({ kind: 'static', name: 'surface' }),
        ]),
      )
    }
  })

  it('preserves stylesheet relationships and distinguishes unsupported stylesheet languages', async () => {
    const result = await analyzeProject()
    const rootUri = 'file:///tests/fixtures/projects/react/'

    expect(result.resourceRelationships).toHaveLength(3)

    expect(result.resourceRelationships).toMatchObject([
      {
        importerUri: `${rootUri}App.tsx`,
        resource: {
          kind: 'external-style',
          reference: {
            specifier: './styles/theme.css',
            languageId: 'css',
            scopes: [{ kind: 'global' }],
          },
        },
        target: {
          kind: 'resolved',
          uri: `${rootUri}styles/theme.css`,
        },
      },
      {
        importerUri: `${rootUri}App.tsx`,
        resource: {
          kind: 'external-style',
          reference: {
            specifier: './styles/tokens.scss',
            languageId: 'scss',
            scopes: [{ kind: 'global' }],
          },
        },
        target: {
          kind: 'unsupported-language',
          uri: `${rootUri}styles/tokens.scss`,
        },
      },
      {
        importerUri: `${rootUri}components/StatusCard.tsx`,
        resource: {
          kind: 'external-style',
          reference: {
            specifier: '../styles/Card.module.css',
            languageId: 'css',
            scopes: [{ kind: 'unknown' }],
          },
        },
        target: {
          kind: 'resolved',
          uri: `${rootUri}styles/Card.module.css`,
        },
      },
    ])

    for (const { importerUri, resource } of result.resourceRelationships) {
      expect(resource.reference.location.uri).toBe(importerUri)
      expect(resource.reference.specifierLocation.uri).toBe(importerUri)

      expect(readFixtureLocation(reactFixture, resource.reference.specifierLocation)).toBe(
        resource.reference.specifier,
      )
    }
  })
})

describe('React project component findings', () => {
  it('discovers independent component declarations across JSX and TSX documents', async () => {
    const result = await analyzeProject()
    const { declarations } = result.findings.components

    expect(declarations.map(({ name }) => name).sort()).toEqual([
      'App',
      'CardFooter',
      'StatusBadge',
      'StatusCard',
    ])

    for (const declaration of declarations) {
      expect(declaration.evidence.kind).toBe('inferred')
      expect(declaration.evidence.locations.length).toBeGreaterThan(0)

      if (!declaration.nameLocation) {
        throw new Error('Expected a named component declaration')
      }

      expect(readFixtureLocation(reactFixture, declaration.nameLocation)).toBe(declaration.name)

      expect(declaration.nameLocation.uri).toBe(declaration.location.uri)

      for (const location of declaration.evidence.locations) {
        expect(location.uri).toBe(declaration.location.uri)
        expect(readFixtureLocation(reactFixture, location)).toMatch(/^</)
      }
    }

    const card = declarations.find(({ name }) => name === 'StatusCard')
    const footer = declarations.find(({ name }) => name === 'CardFooter')

    expect(card?.location.uri).toMatch(/\/components\/StatusCard\.tsx$/)
    expect(footer?.location.uri).toBe(card?.location.uri)
    expect(footer?.location).not.toEqual(card?.location)
  })

  it('preserves authored component references without claiming runtime relationships', async () => {
    const result = await analyzeProject()
    const { declarations, references } = result.findings.components
    const app = declarations.find(({ name }) => name === 'App')

    if (!app) {
      throw new Error('Expected the App component declaration')
    }

    expect(references).toMatchObject([
      {
        name: 'StatusCard',
        component: app.location,
        evidence: { kind: 'source' },
      },
      {
        name: 'StatusBadge',
        component: app.location,
        evidence: { kind: 'source' },
      },
    ])

    for (const reference of references) {
      expect(readFixtureLocation(reactFixture, reference.nameLocation)).toBe(reference.name)

      expect(readFixtureLocation(reactFixture, reference.location)).toBe(
        `<${reference.name} active={active} />`,
      )

      expect(reference.location.uri).toBe(app.location.uri)
      expect(reference.evidence.locations).toEqual([reference.nameLocation])
    }
  })

  it('associates authored markup with its individual component declaration', async () => {
    const result = await analyzeProject()

    const analysis = result.documents.find(({ document }) =>
      document.uri.endsWith('/components/StatusCard.tsx'),
    )

    if (analysis?.kind !== 'framework') {
      throw new Error('Expected the StatusCard framework analysis')
    }

    const declarations = analysis.result.componentDeclarations ?? []
    const card = declarations.find(({ name }) => name === 'StatusCard')
    const footer = declarations.find(({ name }) => name === 'CardFooter')

    if (!card || !footer) {
      throw new Error('Expected both component declarations')
    }

    expect(declarations).toHaveLength(2)

    expect(analysis.result.elements).toMatchObject([
      {
        tagName: 'section',
        origin: 'authored',
        structure: 'template',
        component: card.location,
        children: [
          {
            tagName: 'h2',
            structure: 'template',
            component: card.location,
          },
          {
            tagName: 'div',
            structure: 'template',
            component: card.location,
          },
        ],
      },
      {
        tagName: 'footer',
        origin: 'authored',
        structure: 'template',
        component: footer.location,
        children: [],
      },
    ])
  })

  it('preserves component findings without duplicating contextual interpretations', async () => {
    const result = await analyzeProject()

    expect(result.contextualFindings.components).toEqual(result.findings.components)
    expect(result.contextualFindings.components.declarations).toHaveLength(4)
    expect(result.contextualFindings.components.references).toHaveLength(2)
  })
})

describe('React project class findings', () => {
  it('distinguishes static, possible and unresolved class references', async () => {
    const result = await analyzeProject()
    const { references } = result.findings.classes

    const staticNames = references.flatMap((reference) =>
      reference.kind === 'static' ? [reference.name] : [],
    )

    const possibleNames = references.flatMap((reference) =>
      reference.kind === 'possible' ? [reference.name] : [],
    )

    const unresolved = references.filter((reference) => reference.kind === 'unresolved')

    expect(staticNames.sort()).toEqual([
      'card',
      'card-footer',
      'dashboard',
      'muted',
      'surface',
      'title',
    ])

    expect(possibleNames.sort()).toEqual([
      'active',
      'badge',
      'badge',
      'card',
      'card',
      'inactive',
      'offline',
      'online',
    ])

    expect(unresolved).toMatchObject([
      {
        kind: 'unresolved',
        expression: 'styles.content',
      },
    ])

    expect(references).toHaveLength(15)
  })

  it('preserves original class token locations across encoded string values', async () => {
    const result = await analyzeProject()

    const references = result.findings.classes.references.filter(
      (reference) => reference.kind === 'static',
    )

    const authoredTokens = references.map((reference) => ({
      name: reference.name,
      source: readFixtureLocation(reactFixture, reference.location),
    }))

    expect(authoredTokens).toEqual(
      expect.arrayContaining([
        { name: 'dashboard', source: 'dashboard' },
        { name: 'surface', source: 'surface' },
        { name: 'card', source: 'card' },
        { name: 'title', source: 'title' },
        { name: 'card-footer', source: 'card-footer' },
        { name: 'muted', source: 'muted' },
      ]),
    )

    for (const reference of result.findings.classes.references) {
      expect(readFixtureLocation(reactFixture, reference.location)).toBe(
        reference.kind === 'unresolved' ? reference.expression : reference.name,
      )
    }
  })

  it('associates class references with their individual source components', async () => {
    const result = await analyzeProject()
    const { declarations } = result.findings.components
    const { references } = result.findings.classes

    const expectedOwners = [
      ['App', ['dashboard', 'surface']],
      ['StatusCard', ['active', 'card', 'card', 'card', 'inactive', 'styles.content', 'title']],
      ['CardFooter', ['card-footer', 'muted']],
      ['StatusBadge', ['badge', 'badge', 'offline', 'online']],
    ] as const

    for (const [name, expectedReferences] of expectedOwners) {
      const declaration = declarations.find((candidate) => candidate.name === name)

      if (!declaration) {
        throw new Error(`Expected component declaration: ${name}`)
      }

      const owned = references.filter(
        (reference) =>
          reference.component?.uri === declaration.location.uri &&
          reference.component.range.start.offset === declaration.location.range.start.offset &&
          reference.component.range.end.offset === declaration.location.range.end.offset,
      )

      expect(
        owned
          .map((reference) =>
            reference.kind === 'unresolved' ? reference.expression : reference.name,
          )
          .sort(),
      ).toEqual([...expectedReferences].sort())
    }

    expect(references.every(({ component }) => component !== undefined)).toBe(true)
  })

  it('preserves authored class occurrences across contextual interpretations', async () => {
    const result = await analyzeProject()

    expect(result.contextualFindings.classes.references).toEqual(result.findings.classes.references)

    expect(result.contextualFindings.classes.references).toHaveLength(15)
  })
})

describe('React project inline style findings', () => {
  it('preserves static values and runtime-dependent expressions', async () => {
    const result = await analyzeProject()
    const { inlineStyles } = result.findings

    expect(inlineStyles).toHaveLength(2)

    expect(inlineStyles).toMatchObject([
      {
        entries: [
          {
            kind: 'static',
            property: 'color',
            value: 'var(--text-color)',
          },
          {
            kind: 'static',
            property: 'marginTop',
            value: 8,
          },
          {
            kind: 'unresolved',
            property: 'opacity',
            expression: 'active ? 1 : 0.5',
          },
          {
            kind: 'static',
            property: '--card-accent',
            value: '#2563eb',
          },
        ],
      },
      {
        entries: [
          {
            kind: 'static',
            property: 'fontWeight',
            value: 600,
          },
        ],
      },
    ])
  })

  it('preserves original inline style property and value locations', async () => {
    const result = await analyzeProject()

    const entries = result.findings.inlineStyles.flatMap(({ entries }) => entries)

    const authoredEntries = entries.map((entry) => {
      if (!('property' in entry)) {
        throw new Error('Expected an authored inline style property')
      }

      return {
        property: readFixtureLocation(reactFixture, entry.propertyLocation),
        value: readFixtureLocation(reactFixture, entry.valueLocation),
        source: readFixtureLocation(reactFixture, entry.location),
      }
    })

    expect(authoredEntries).toEqual([
      {
        property: 'color',
        value: "'var(--text-color)'",
        source: "color: 'var(--text-color)'",
      },
      {
        property: 'marginTop',
        value: '8',
        source: 'marginTop: 8',
      },
      {
        property: 'opacity',
        value: 'active ? 1 : 0.5',
        source: 'opacity: active ? 1 : 0.5',
      },
      {
        property: "'--card-accent'",
        value: "'#2563eb'",
        source: "'--card-accent': '#2563eb'",
      },
      {
        property: 'fontWeight',
        value: '600',
        source: 'fontWeight: 600',
      },
    ])
  })

  it('associates inline styles with their authored elements and components', async () => {
    const result = await analyzeProject()
    const { declarations } = result.findings.components
    const { inlineStyles } = result.findings

    const expectedOwners = [
      ['StatusCard', 'section'],
      ['StatusBadge', 'span'],
    ] as const

    for (const [index, [name, tagName]] of expectedOwners.entries()) {
      const declaration = declarations.find((candidate) => candidate.name === name)

      const finding = inlineStyles[index]

      if (!declaration || !finding) {
        throw new Error(`Expected inline styles for component: ${name}`)
      }

      expect(finding.component).toEqual(declaration.location)
      expect(finding.location.uri).toBe(declaration.location.uri)
      expect(finding.element.uri).toBe(declaration.location.uri)

      expect(readFixtureLocation(reactFixture, finding.location)).toMatch(/^style=\{\{/)

      const element = readFixtureLocation(reactFixture, finding.element)

      expect(element).toMatch(new RegExp(`^<${tagName}\\b`))
      expect(element.endsWith(`</${tagName}>`)).toBe(true)
      expect(element).toContain(readFixtureLocation(reactFixture, finding.location))

      for (const entry of finding.entries) {
        expect(entry.location.uri).toBe(finding.location.uri)
        expect(entry.location.range.start.offset).toBeGreaterThanOrEqual(
          finding.location.range.start.offset,
        )
        expect(entry.location.range.end.offset).toBeLessThanOrEqual(
          finding.location.range.end.offset,
        )
      }
    }
  })

  it('preserves inline style findings without duplicating contextual interpretations', async () => {
    const result = await analyzeProject()

    expect(result.contextualFindings.inlineStyles).toEqual(result.findings.inlineStyles)

    expect(result.contextualFindings.inlineStyles).toHaveLength(2)
  })

  it('does not convert authored inline styles into stylesheet declarations', async () => {
    const result = await analyzeProject()

    for (const findings of [result.findings, result.contextualFindings]) {
      expect(findings.styleRules.every(({ location }) => location.uri.endsWith('.css'))).toBe(true)

      expect(findings.customProperties.definitions.map(({ name }) => name).sort()).toEqual([
        '--surface-color',
        '--text-color',
      ])
    }
  })
})

describe('React contextual inheritance relationships', () => {
  it('distinguishes native ancestry from component boundaries', async () => {
    const name = 'react-contextual-inheritance'
    const rootUri = `file:///tests/fixtures/projects/${name}/`
    const documentUri = `${rootUri}App.tsx`

    const { analyzer } = createFixtureProjectAnalyzer({
      name,
      documents: [
        {
          uri: documentUri,
          languageId: 'typescriptreact',
          content: `
            import './style.css'

            function Wrapper({ children }) {
              return <section>{children}</section>
            }

            export function App() {
              return (
                <article className="card">
                  <p>Native child</p>
                  <Wrapper>
                    <span>Component child</span>
                  </Wrapper>
                </article>
              )
            }
          `,
        },
        {
          uri: `${rootUri}style.css`,
          languageId: 'css',
          content: '.card { color: navy; }',
        },
      ],
    })

    const update = await analyzer.analyze()

    if (update.kind !== 'updated') {
      throw new Error('Expected completed project analysis')
    }

    const project = update.result
    const contexts = collectMarkupContexts(project.effectiveDocuments, project.externalTemplates)
    const associations = collectContextualStylesheets(project, contexts)
    const association = associations.find(({ context }) => context.documentUri === documentUri)

    if (!association) {
      throw new Error('Expected React markup context')
    }

    const targets = collectMarkupTargets(association.context)
    const native = targets.find(({ element }) => element.tagName === 'p')
    const nested = targets.find(({ element }) => element.tagName === 'span')

    if (!native || !nested) {
      throw new Error('Expected React markup targets')
    }

    const nativeParent = native.path.at(-2)
    const componentParent = nested.path.at(-2)

    if (!nativeParent || !componentParent) {
      throw new Error('Expected authored parent elements')
    }

    expect(nativeParent.tagName).toBe('article')
    expect(nativeParent.identity).toBe('native')
    expect(evaluateMarkupParent(nativeParent, native.element)).toBe('established')

    expect(componentParent.tagName).toBe('Wrapper')
    expect(componentParent.identity).toBe('component')
    expect(evaluateMarkupParent(componentParent, nested.element)).toBe('uncertain')

    for (const target of [native, nested]) {
      const steps = traceContextualColorInheritance(
        target,
        association,
        project.componentStyleBoundaries,
        project,
      )

      expect(steps).toHaveLength(1)
      expect(steps[0]?.target).toBe(target)
      expect(steps[0]?.kind).toBe('unresolved')
      expect(steps[0]?.ranking.orderEstablished).toBe(false)
      expect(steps[0]?.ranking.status).toBe('uncertain')
      expect(steps[0]?.ranking.leading).toBeUndefined()
    }
  })
})
