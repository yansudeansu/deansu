import { describe, expect, it } from 'vitest'

import { cssAdapter } from '../../packages/adapter-css/src/index.js'
import {
  analyzeCustomPropertyDependencies,
  createCustomPropertyIndex,
  traceCustomPropertyDependencies,
  type CustomPropertyIndex,
} from '../../packages/core/src/index.js'

async function registerCss(index: CustomPropertyIndex, uri: string, content: string) {
  const result = await cssAdapter.analyze({
    uri,
    languageId: 'css',
    content,
  })

  expect(result.status).toBe('complete')
  expect(result.diagnostics).toEqual([])

  if (!result.customProperties) {
    throw new Error('Expected custom property findings')
  }

  index.register({
    documentUri: result.documentUri,
    ...result.customProperties,
  })

  return result.customProperties
}

describe('Cross-document custom property dependency tracing', () => {
  it('traces custom property dependencies with original source locations', async () => {
    const index = createCustomPropertyIndex()

    const themeUri = 'file:///theme.css'
    const componentUri = 'file:///component.css'

    const theme = `
:root {
  --primary: #3498db;
  --accent: var(--primary);
}
`

    const component = `
.button {
  --button-background: var(--accent, blue);
  background: var(--button-background);
}
`

    await registerCss(index, themeUri, theme)
    const findings = await registerCss(index, componentUri, component)

    const consumer = findings.references.find(
      (reference) => reference.declaration.property === 'background',
    )

    if (!consumer) {
      throw new Error('Expected a background declaration reference')
    }

    const documents = new Map([
      [themeUri, theme],
      [componentUri, component],
    ])

    const trace = traceCustomPropertyDependencies(index, consumer)

    expect(
      trace.dependencies.map(({ definition, reference, evidence }) => ({
        definition: documents
          .get(definition.location.uri)
          ?.slice(definition.location.range.start.offset, definition.location.range.end.offset),
        definitionUri: definition.location.uri,
        reference: documents
          .get(reference.functionLocation.uri)
          ?.slice(
            reference.functionLocation.range.start.offset,
            reference.functionLocation.range.end.offset,
          ),
        evidence: evidence.kind,
      })),
    ).toEqual([
      {
        definition: '--button-background',
        definitionUri: componentUri,
        reference: 'var(--button-background)',
        evidence: 'inferred',
      },
      {
        definition: '--accent',
        definitionUri: themeUri,
        reference: 'var(--accent, blue)',
        evidence: 'inferred',
      },
      {
        definition: '--primary',
        definitionUri: themeUri,
        reference: 'var(--primary)',
        evidence: 'inferred',
      },
    ])

    expect(trace.potentiallyUnresolvedReferences).toEqual([])
    expect(trace.potentialCycles).toEqual([])
  })

  it('connects escaped names and preserves case-sensitive property identity', async () => {
    const index = createCustomPropertyIndex()

    const theme = String.raw`
:root {
  --\63 olor: red;
  --Color: blue;
}
`

    const component = `
.button {
  color: var(--color);
  background: var(--Color);
  border-color: var(--COLOR);
}
`

    await registerCss(index, 'file:///theme.css', theme)
    await registerCss(index, 'file:///component.css', component)

    expect(index.findDefinitions('--color').map((definition) => definition.name)).toEqual([
      '--color',
    ])

    expect(
      index
        .findDefinitions('--color')
        .map((definition) =>
          theme.slice(definition.location.range.start.offset, definition.location.range.end.offset),
        ),
    ).toEqual([String.raw`--\63 olor`])

    expect(
      analyzeCustomPropertyDependencies(index).dependencies.map(
        (dependency) => dependency.definition.name,
      ),
    ).toEqual(['--color', '--Color'])

    expect(index.findPotentiallyUnresolvedReferences().map((reference) => reference.name)).toEqual([
      '--COLOR',
    ])
  })

  it('traces nested fallbacks without claiming that they are used at runtime', async () => {
    const index = createCustomPropertyIndex()

    await registerCss(index, 'file:///theme.css', ':root { --secondary: blue; }')

    const content = '.button { color: var(--missing, var(--secondary,)); }'
    const findings = await registerCss(index, 'file:///component.css', content)

    const [reference, nested] = findings.references

    if (!reference || !nested) {
      throw new Error('Expected outer and nested custom property references')
    }

    const trace = traceCustomPropertyDependencies(index, reference)

    expect(trace.potentiallyUnresolvedReferences).toEqual([reference])

    expect(trace.dependencies).toMatchObject([
      {
        definition: { name: '--secondary' },
        reference: {
          name: '--secondary',
          fallback: { text: '' },
        },
        evidence: { kind: 'inferred' },
      },
    ])

    expect(reference.fallback?.text).toBe(' var(--secondary,)')
    expect(nested.fallback?.text).toBe('')

    expect(trace.potentialCycles).toEqual([])
  })

  it('retains global, conditional, layered and scoped dependency candidates', async () => {
    const index = createCustomPropertyIndex()

    await registerCss(
      index,
      'file:///theme.css',
      `
:root {
  --color: red;
  --accent: blue;
}
`,
    )

    await registerCss(
      index,
      'file:///scoped.css',
      `
@layer components {
  @media screen {
    @scope (.card) {
      .button {
        --color: var(--accent);
      }
    }
  }
}
`,
    )

    const findings = await registerCss(
      index,
      'file:///component.css',
      '.button { color: var(--color); }',
    )

    const [reference] = findings.references

    if (!reference) {
      throw new Error('Expected a custom property reference')
    }

    const trace = traceCustomPropertyDependencies(index, reference)

    expect(trace.dependencies.map((dependency) => dependency.definition.name)).toEqual([
      '--color',
      '--color',
      '--accent',
    ])

    expect(trace.dependencies[0]?.definition.context.scopes).toEqual([{ kind: 'global' }])

    expect(trace.dependencies[1]?.definition.context).toMatchObject({
      selectors: [{ text: '.button' }],
      conditions: [{ kind: 'media' }],
      scopes: [{ kind: 'css-scope' }],
      layers: [{ name: 'components' }],
    })

    expect(trace.dependencies.every((dependency) => dependency.evidence.kind === 'inferred')).toBe(
      true,
    )

    expect(trace.potentialCycles).toEqual([])
  })

  it('identifies potential cycles while retaining conditional definition context', async () => {
    const index = createCustomPropertyIndex()

    await registerCss(index, 'file:///theme.css', ':root { --first: var(--second, red); }')

    await registerCss(
      index,
      'file:///conditional.css',
      '@media screen { :root { --second: var(--first); } }',
    )

    const findings = await registerCss(
      index,
      'file:///component.css',
      '.button { color: var(--first); }',
    )

    const [reference] = findings.references

    if (!reference) {
      throw new Error('Expected a custom property reference')
    }

    const trace = traceCustomPropertyDependencies(index, reference)

    expect(trace.potentialCycles).toHaveLength(1)

    expect(trace.potentialCycles[0]?.definitions.map((definition) => definition.name)).toEqual([
      '--first',
      '--second',
    ])

    expect(trace.potentialCycles[0]?.definitions[1]?.context.conditions).toMatchObject([
      { kind: 'media' },
    ])

    expect(
      trace.potentialCycles[0]?.dependencies.every(
        (dependency) => dependency.evidence.kind === 'inferred',
      ),
    ).toBe(true)

    expect(trace.potentiallyUnresolvedReferences).toEqual([])
  })

  it('updates dependency relationships when stylesheets change or are removed', async () => {
    const index = createCustomPropertyIndex()

    const themeUri = 'file:///theme.css'
    const stylesUri = 'file:///styles.css'
    const componentUri = 'file:///component.css'

    await registerCss(index, themeUri, ':root { --primary: red; }')
    await registerCss(index, stylesUri, ':root { --accent: var(--primary); }')

    const findings = await registerCss(index, componentUri, '.button { color: var(--accent); }')

    const [reference] = findings.references

    if (!reference) {
      throw new Error('Expected a custom property reference')
    }

    expect(traceCustomPropertyDependencies(index, reference).dependencies).toHaveLength(2)

    await registerCss(index, themeUri, ':root { --secondary: blue; }')

    expect(index.findDefinitions('--primary')).toEqual([])

    expect(
      traceCustomPropertyDependencies(index, reference).potentiallyUnresolvedReferences.map(
        (unresolved) => unresolved.name,
      ),
    ).toEqual(['--primary'])

    await registerCss(index, stylesUri, ':root { --accent: var(--secondary); }')

    const updated = traceCustomPropertyDependencies(index, reference)

    expect(updated.dependencies.map((dependency) => dependency.definition.name)).toEqual([
      '--accent',
      '--secondary',
    ])

    expect(updated.potentiallyUnresolvedReferences).toEqual([])
    expect(index.findReferences('--primary')).toEqual([])

    index.remove(stylesUri)

    const removed = traceCustomPropertyDependencies(index, reference)

    expect(removed.dependencies).toEqual([])
    expect(removed.potentiallyUnresolvedReferences).toEqual([reference])
    expect(index.size).toBe(2)
  })
})
