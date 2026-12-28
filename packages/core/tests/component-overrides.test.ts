import type {
  PotentialStyleConflict,
  SourceDocument,
  StyleScope,
  StylingAnalysisResult,
} from '@deansu/contracts'
import { describe, expect, it } from 'vitest'
import type { AnalysisFindings } from '../src/analysis-findings.js'
import { findPotentialComponentStyleOverrides } from '../src/component-overrides.js'
import type { EmbeddedStyleAnalysis } from '../src/embedded-style-analysis.js'
import type { ProjectAnalysisResult } from '../src/project-analysis.js'
import { createSourceLocationResolver } from '../src/source.js'
import { detectPotentialStyleConflicts } from '../src/style-conflict.js'
import { createStylingResult } from './fixtures/document-analysis.js'

const document: SourceDocument = {
  uri: 'file:///project/components.ts',
  languageId: 'typescript',
  content: 'Card Badge',
}

const resolve = createSourceLocationResolver(document)
const card = resolve(0, 4)
const badge = resolve(5, 10)

function createStyle(
  uri: string,
  value: string,
  scopes: readonly StyleScope[] = [{ kind: 'global' }],
): StylingAnalysisResult {
  const result = createStylingResult({
    uri,
    languageId: 'css',
    content: 'card',
  })

  const rule = result.rules[0]
  if (!rule) {
    throw new Error('Expected a style rule in the fixture')
  }

  const declaration = rule.declarations[0]
  if (!declaration) {
    throw new Error('Expected a declaration in the fixture')
  }

  return {
    ...result,
    rules: [
      {
        ...rule,
        scopes,
        declarations: [
          {
            ...declaration,
            property: 'color',
            value,
          },
        ],
      },
    ],
    classDefinitions: [],
    customProperties: {
      definitions: [],
      references: [],
    },
  }
}

const associated = createStyle('file:///project/card.css', 'red', [
  { kind: 'component', owner: card },
])

const external = createStyle('file:///project/theme.css', 'blue')

function createResource(result: StylingAnalysisResult, component = card): EmbeddedStyleAnalysis {
  const rule = result.rules[0]
  if (!rule) {
    throw new Error('Expected a style rule in the fixture')
  }

  return {
    block: {
      languageId: 'css',
      location: component,
      component,
      scopes: rule.scopes,
    },
    adapterId: 'test-css',
    result,
  }
}

function createProject(
  styles: readonly StylingAnalysisResult[],
  resources: readonly EmbeddedStyleAnalysis[] = [createResource(associated)],
  conflicts?: readonly PotentialStyleConflict[],
): ProjectAnalysisResult {
  const styleRules = styles.flatMap(({ rules }) => rules)

  const findings: AnalysisFindings = {
    styleRules,
    embeddedStyleBlocks: [],
    classes: {
      definitions: [],
      references: [],
      relationships: [],
    },
    components: {
      declarations: [],
      references: [],
    },
    inlineStyles: [],
    customProperties: {
      definitions: [],
      references: [],
      dependencies: [],
      potentiallyUnresolvedReferences: [],
      potentialCycles: [],
    },
    potentialStyleConflicts: conflicts ?? detectPotentialStyleConflicts(styleRules),
  }

  return {
    status: 'complete',
    sourceDocuments: [],
    documents: [],
    effectiveDocuments: [],
    embeddedStyles: resources,
    effectiveEmbeddedStyles: resources,
    externalStyles: [],
    importedStyles: [],
    externalTemplates: [],
    unsupportedDocuments: [],
    diagnostics: [],
    findings,
    contextualFindings: findings,
    componentStyleBoundaries: [],
    resourceRelationships: [],
  }
}

describe('Potential component style overrides', () => {
  it('returns no overrides without competing declarations', () => {
    expect(findPotentialComponentStyleOverrides(createProject([associated]), card)).toEqual([])
  })

  it('identifies competing external declarations with original evidence', () => {
    const project = createProject([associated, external])
    const conflict = project.contextualFindings.potentialStyleConflicts[0]
    if (!conflict) {
      throw new Error('Expected a potential style conflict')
    }

    expect(findPotentialComponentStyleOverrides(project, card)).toEqual([
      {
        component: card,
        associated: conflict.first,
        external: conflict.second,
        compatibility: 'potential',
        conflict,
      },
    ])
  })

  it('identifies associated styling independently of conflict ordering', () => {
    const project = createProject([external, associated])
    const conflict = project.contextualFindings.potentialStyleConflicts[0]
    if (!conflict) {
      throw new Error('Expected a potential style conflict')
    }

    expect(findPotentialComponentStyleOverrides(project, card)).toEqual([
      {
        component: card,
        associated: conflict.second,
        external: conflict.first,
        compatibility: 'potential',
        conflict,
      },
    ])
  })

  it('excludes conflicts unrelated to the component', () => {
    expect(
      findPotentialComponentStyleOverrides(createProject([associated, external], []), card),
    ).toEqual([])
  })

  it('excludes conflicts entirely within associated styling resources', () => {
    const project = createProject(
      [associated, external],
      [createResource(associated), createResource(external)],
    )

    expect(findPotentialComponentStyleOverrides(project, card)).toEqual([])
  })

  it('does not treat shared associated resources as external', () => {
    const project = createProject(
      [associated, external],
      [createResource(associated), createResource(external, card), createResource(external, badge)],
    )

    expect(findPotentialComponentStyleOverrides(project, card)).toEqual([])
  })

  it('matches associated rules independently of object identity', () => {
    const copied = {
      ...associated,
      rules: associated.rules.map((rule) => ({ ...rule })),
    }

    const project = createProject([associated, external], [createResource(copied)])

    expect(findPotentialComponentStyleOverrides(project, resolve(0, 4))).toHaveLength(1)
  })

  it('deduplicates equivalent and reversed conflict occurrences', () => {
    const conflict = detectPotentialStyleConflicts([...associated.rules, ...external.rules])[0]
    const reversed = detectPotentialStyleConflicts([...external.rules, ...associated.rules])[0]

    if (!conflict || !reversed) {
      throw new Error('Expected potential style conflicts in both orders')
    }

    const project = createProject(
      [associated, external],
      [createResource(associated)],
      [conflict, conflict, reversed],
    )

    expect(findPotentialComponentStyleOverrides(project, card)).toHaveLength(1)
  })

  const scopeCases: readonly {
    scopes: readonly StyleScope[]
    expected: 'potential' | 'restricted' | 'uncertain'
  }[] = [
    {
      scopes: [{ kind: 'global' }],
      expected: 'potential',
    },
    {
      scopes: [{ kind: 'component', owner: card }],
      expected: 'potential',
    },
    {
      scopes: [{ kind: 'component', owner: badge }],
      expected: 'restricted',
    },
    {
      scopes: [{ kind: 'shadow-root', owner: badge }],
      expected: 'uncertain',
    },
    {
      scopes: [{ kind: 'unknown' }],
      expected: 'uncertain',
    },
    {
      scopes: [{ kind: 'css-module', moduleUri: 'file:///theme.css' }],
      expected: 'uncertain',
    },
  ]

  it.each(scopeCases)(
    'preserves external candidates with $expected compatibility',
    ({ scopes, expected }) => {
      const scoped = createStyle('file:///project/theme.css', 'blue', scopes)

      expect(
        findPotentialComponentStyleOverrides(createProject([associated, scoped]), card)[0]
          ?.compatibility,
      ).toBe(expected)
    },
  )

  it('accounts for explicitly supplied shadow-root context', () => {
    expect(
      findPotentialComponentStyleOverrides(createProject([associated, external]), card, card)[0]
        ?.compatibility,
    ).toBe('restricted')
  })

  it('preserves distinct contextual interpretations of external styling', () => {
    const scoped = createStyle('file:///project/theme.css', 'blue', [
      { kind: 'component', owner: badge },
    ])

    const overrides = findPotentialComponentStyleOverrides(
      createProject([associated, external, scoped]),
      card,
    )

    expect(overrides.map(({ compatibility }) => compatibility)).toEqual(['potential', 'restricted'])
  })

  it('does not introduce conflicts for equivalent declaration values', () => {
    const sameValue = createStyle('file:///project/theme.css', 'red')

    expect(
      findPotentialComponentStyleOverrides(createProject([associated, sameValue]), card),
    ).toEqual([])
  })
})
