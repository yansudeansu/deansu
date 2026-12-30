import { describe, expect, it } from 'vitest'
import { createPlaygroundAnalyzer } from '../src/playground/analysis.js'
import { presentPlaygroundExplorer } from '../src/playground/explorer-presentation.js'
import { formatPlaygroundLocation, groupPlaygroundOccurrences } from '../src/playground/findings.js'
import { addPlaygroundFile, createPlaygroundWorkspace } from '../src/playground/workspace.js'

async function analyze() {
  let workspace = createPlaygroundWorkspace()

  workspace = addPlaygroundFile(
    workspace,
    null,
    'index.html',
    `<!doctype html>
<html>
<head>
  <title>Example</title>
  <link rel="stylesheet" href="styles.css">
</head>
<body>
  <button class="button missing">Save</button>
  <button class="button">Continue</button>
</body>
</html>`,
  )

  workspace = addPlaygroundFile(
    workspace,
    null,
    'styles.css',
    `
      :root { --brand: blue; }
      .button { color: var(--brand); }
      .unused { color: var(--missing); }
    `,
  )

  const update = await createPlaygroundAnalyzer().analyze(workspace)

  if (update.kind !== 'updated') {
    throw new Error('Expected updated analysis')
  }

  return presentPlaygroundExplorer(update.result)
}

describe('Playground findings', () => {
  it('presents authored stylesheet references', async () => {
    const categories = await analyze()
    const stylesheets = categories.find(({ id }) => id === 'stylesheet-references')

    expect(stylesheets?.label).toBe('Stylesheet references')
    expect(stylesheets?.findings).toHaveLength(1)

    const finding = stylesheets?.findings[0]

    expect(finding?.label).toBe('styles.css')

    expect(finding?.summary).toBe('Resolution: resolved')

    const target = finding?.sections.find(({ id }) => id === 'target')

    expect(target?.sources).toEqual([
      {
        documentUri: 'playground:///styles.css',
        label: 'styles.css',
      },
    ])

    const authored = finding?.sections.find(({ id }) => id === 'reference')

    expect(authored?.sources).toHaveLength(1)
    expect(authored?.sources[0]?.documentUri).toBe('playground:///index.html')
  })

  it('preserves independent stylesheet applicability evidence', async () => {
    let workspace = createPlaygroundWorkspace()

    workspace = addPlaygroundFile(
      workspace,
      null,
      'index.html',
      `<!doctype html>
<html>
<head>
  <title>Example</title>
  <link rel="stylesheet" href="styles.css" media="print">
  <link rel="alternate stylesheet" href="styles.css" disabled>
</head>
<body></body>
</html>`,
    )

    workspace = addPlaygroundFile(workspace, null, 'styles.css', '.card { color: red; }')

    const update = await createPlaygroundAnalyzer().analyze(workspace)

    if (update.kind !== 'updated') {
      throw new Error('Expected updated analysis')
    }

    const findings = presentPlaygroundExplorer(update.result).find(
      ({ id }) => id === 'stylesheet-references',
    )?.findings

    expect(findings).toHaveLength(2)
    expect(findings?.[0]?.id).not.toBe(findings?.[1]?.id)
    expect(findings?.map(({ summary }) => summary)).toEqual([
      'Resolution: resolved',
      'Resolution: resolved',
    ])

    const conditions = findings?.[0]?.sections.find(({ id }) => id === 'conditions')
    const limitations = findings?.[1]?.sections.find(({ id }) => id === 'limitations')

    expect(conditions?.sources.map(({ context }) => context)).toEqual(['print'])
    expect(limitations?.sources).toHaveLength(2)
  })

  it.each([
    ['missing.css', 'missing'],
    ['https://example.com/styles.css', 'unsupported'],
  ])('preserves authored navigation for %s', async (specifier, status) => {
    const html = `<!doctype html>
<html>
<head>
  <title>Example</title>
  <link rel="stylesheet" href="${specifier}">
</head>
<body></body>
</html>`

    const workspace = addPlaygroundFile(createPlaygroundWorkspace(), null, 'index.html', html)

    const update = await createPlaygroundAnalyzer().analyze(workspace)

    if (update.kind !== 'updated') {
      throw new Error('Expected updated analysis')
    }

    const findings = presentPlaygroundExplorer(update.result).find(
      ({ id }) => id === 'stylesheet-references',
    )?.findings

    expect(findings).toHaveLength(1)

    const finding = findings?.[0]
    expect(finding?.label).toBe(specifier)
    expect(finding?.summary).toBe(`Resolution: ${status}`)
    expect(finding?.sections.find(({ id }) => id === 'target')).toBeUndefined()

    const authored = finding?.sections.find(({ id }) => id === 'reference')
    expect(authored?.sources).toHaveLength(1)

    const location = authored?.sources[0]
    expect(location?.documentUri).toBe('playground:///index.html')
    expect(html.slice(location?.start, location?.end)).toBe(specifier)
  })

  it('presents shared CSS import relationships', async () => {
    let workspace = createPlaygroundWorkspace()

    for (const [name, content] of [
      ['main.css', "@import './shared.css';"],
      ['shared.css', "@import './tokens.css';"],
      ['tokens.css', ':root { --brand: blue; }'],
      ['unrelated.css', '.unused { color: red; }'],
    ] as const) {
      workspace = addPlaygroundFile(workspace, null, name, content)
    }

    const update = await createPlaygroundAnalyzer().analyze(workspace)

    if (update.kind !== 'updated') {
      throw new Error('Expected updated analysis')
    }

    const findings = presentPlaygroundExplorer(update.result).find(
      ({ id }) => id === 'stylesheet-references',
    )?.findings

    expect(findings).toHaveLength(2)

    for (const [specifier, importer, target] of [
      ['./shared.css', 'main.css', 'shared.css'],
      ['./tokens.css', 'shared.css', 'tokens.css'],
    ]) {
      const finding = findings?.find(({ label }) => label === specifier)

      expect(finding?.summary).toBe('Resolution: resolved')
      expect(finding?.sections.find(({ id }) => id === 'reference')?.sources[0]?.documentUri).toBe(
        `playground:///${importer}`,
      )
      expect(finding?.sections.find(({ id }) => id === 'target')?.sources[0]?.documentUri).toBe(
        `playground:///${target}`,
      )
    }
  })

  it('presents class definitions and static references', async () => {
    const categories = await analyze()
    const classes = categories.find(({ id }) => id === 'classes')
    const button = classes?.findings.find(({ id }) => id === 'button')

    expect(button?.label).toBe('.button')

    const definitions = button?.sections.find(({ id }) => id === 'definitions')
    const references = button?.sections.find(({ id }) => id === 'references')

    expect(definitions?.sources).toHaveLength(1)
    expect(references?.sources).toHaveLength(2)

    expect(definitions?.sources[0]?.documentUri).toBe('playground:///styles.css')
    expect(references?.sources[0]?.documentUri).toBe('playground:///index.html')
  })

  it('preserves classes without definitions or references', async () => {
    const categories = await analyze()
    const classes = categories.find(({ id }) => id === 'classes')
    const missing = classes?.findings.find(({ id }) => id === 'missing')
    const unused = classes?.findings.find(({ id }) => id === 'unused')

    expect(missing?.sections.find(({ id }) => id === 'definitions')?.sources).toEqual([])
    expect(missing?.sections.find(({ id }) => id === 'references')?.sources).toHaveLength(1)
    expect(unused?.sections.find(({ id }) => id === 'definitions')?.sources).toHaveLength(1)
    expect(unused?.sections.find(({ id }) => id === 'references')?.sources).toEqual([])
  })

  it('presents custom property definitions and references', async () => {
    const categories = await analyze()
    const properties = categories.find(({ id }) => id === 'custom-properties')
    const brand = properties?.findings.find(({ id }) => id === '--brand')
    const missing = properties?.findings.find(({ id }) => id === '--missing')

    expect(brand?.sections.find(({ id }) => id === 'definitions')?.sources).toHaveLength(1)
    expect(brand?.sections.find(({ id }) => id === 'references')?.sources).toHaveLength(1)
    expect(missing?.sections.find(({ id }) => id === 'definitions')?.sources).toEqual([])
    expect(missing?.sections.find(({ id }) => id === 'references')?.sources).toHaveLength(1)
  })

  it('omits empty categories', async () => {
    const categories = await analyze()

    expect(categories.every(({ findings }) => findings.length > 0)).toBe(true)
  })

  it('retains independent occurrences when grouping names', () => {
    const location = {
      uri: 'playground:///index.html',
      range: {
        start: { line: 2, column: 4, offset: 10 },
        end: { line: 2, column: 10, offset: 16 },
      },
    }

    expect(
      groupPlaygroundOccurrences([{ name: 'unused', location }], [{ name: 'missing', location }]),
    ).toEqual([
      { name: 'missing', definitions: [], references: [location] },
      { name: 'unused', definitions: [location], references: [] },
    ])
  })

  it('formats zero-based source positions as human-readable locations', () => {
    expect(
      formatPlaygroundLocation({
        uri: 'playground:///styles.css',
        range: {
          start: { line: 4, column: 2, offset: 20 },
          end: { line: 4, column: 8, offset: 26 },
        },
      }),
    ).toBe('styles.css:5:3')
  })
})

async function analyzeFindings(files: readonly (readonly [string, string])[]) {
  let workspace = createPlaygroundWorkspace()

  for (const [name, content] of files) {
    workspace = addPlaygroundFile(workspace, null, name, content)
  }

  const update = await createPlaygroundAnalyzer().analyze(workspace)

  if (update.kind !== 'updated') {
    throw new Error('Expected updated analysis')
  }

  return {
    project: update.result,
    categories: presentPlaygroundExplorer(update.result),
  }
}

describe('Framework class reference presentation', () => {
  it('keeps static and possible class references in separate sections', async () => {
    const { categories } = await analyzeFindings([
      [
        'Card.vue',
        `<template>
          <article class="card" :class="{ card: active }">
            Saved
          </article>
        </template>

        <style scoped>
          .card { color: green; }
        </style>`,
      ],
    ])

    const card = categories
      .find(({ id }) => id === 'classes')
      ?.findings.find(({ id }) => id === 'card')

    expect(card?.label).toBe('.card')

    expect(card?.sections).toEqual([
      expect.objectContaining({
        id: 'definitions',
        count: 1,
      }),
      expect.objectContaining({
        id: 'references',
        label: 'Static references',
        count: 1,
      }),
      expect.objectContaining({
        id: 'possible',
        label: 'Possible references',
        count: 1,
      }),
    ])
  })

  it('preserves possible references without static references or definitions', async () => {
    const { categories } = await analyzeFindings([
      [
        'Card.vue',
        `<template>
          <article :class="{ selected: active }">
            Saved
          </article>
        </template>`,
      ],
    ])

    const selected = categories
      .find(({ id }) => id === 'classes')
      ?.findings.find(({ id }) => id === 'selected')

    expect(selected?.sections).toEqual([
      expect.objectContaining({
        id: 'definitions',
        count: 0,
        sources: [],
      }),
      expect.objectContaining({
        id: 'references',
        count: 0,
        sources: [],
      }),
      expect.objectContaining({
        id: 'possible',
        count: 1,
        sources: [
          expect.objectContaining({
            documentUri: 'playground:///Card.vue',
          }),
        ],
      }),
    ])
  })

  it('presents unresolved expressions separately from named classes', async () => {
    const { categories } = await analyzeFindings([
      [
        'Card.vue',
        `<template>
          <article class="card" :class="dynamicClass">
            Saved
          </article>
        </template>`,
      ],
    ])

    const classes = categories.find(({ id }) => id === 'classes')

    const unresolved = categories.find(({ id }) => id === 'unresolved-classes')

    expect(classes?.findings.map(({ id }) => id)).toEqual(['card'])

    expect(unresolved?.label).toBe('Unresolved class expressions')

    expect(unresolved?.findings).toHaveLength(1)

    expect(unresolved?.findings[0]).toEqual(
      expect.objectContaining({
        label: 'dynamicClass',
        sections: [
          expect.objectContaining({
            id: 'expression',
            label: 'Source',
            count: 1,
            sources: [
              expect.objectContaining({
                documentUri: 'playground:///Card.vue',
              }),
            ],
          }),
        ],
      }),
    )
  })

  it('preserves the original source range of an unresolved expression', async () => {
    const content = `<template>
  <article :class="dynamicClass">Saved</article>
</template>`

    const { categories } = await analyzeFindings([['Card.vue', content]])

    const source = categories.find(({ id }) => id === 'unresolved-classes')?.findings[0]
      ?.sections[0]?.sources[0]

    if (!source || source.start === undefined || source.end === undefined) {
      throw new Error('Expected unresolved expression source range')
    }

    expect(source.documentUri).toBe('playground:///Card.vue')

    expect(content.slice(source.start, source.end)).toContain('dynamicClass')

    expect(source.label).toMatch(/^Card\.vue:2:\d+$/)
  })

  it('preserves distinct unresolved expressions in the same document', async () => {
    const { categories } = await analyzeFindings([
      [
        'Card.vue',
        `<template>
          <article :class="firstClass">First</article>
          <article :class="secondClass">Second</article>
        </template>`,
      ],
    ])

    const findings = categories.find(({ id }) => id === 'unresolved-classes')?.findings

    expect(findings).toHaveLength(2)

    expect(findings?.map(({ label }) => label)).toEqual(['firstClass', 'secondClass'])

    expect(new Set(findings?.map(({ id }) => id)).size).toBe(2)
  })

  it('omits all finding categories for an empty workspace', async () => {
    const { categories } = await analyzeFindings([])

    expect(categories).toEqual([])
  })
})

describe('Component and finding source identity', () => {
  it('presents component declarations and their associated embedded styles', async () => {
    const { categories } = await analyzeFindings([
      [
        'Card.vue',
        `<script setup lang="ts">
          defineProps<{ title: string }>()
        </script>

        <template>
          <article class="card">{{ title }}</article>
        </template>

        <style scoped>
          .card { color: green; }
        </style>`,
      ],
    ])

    const components = categories.find(({ id }) => id === 'components')

    expect(components?.findings).toHaveLength(1)

    const component = components?.findings[0]

    expect(component?.sections.map(({ id }) => id)).toEqual([
      'declaration',
      'components',
      'classes',
      'styles',
      'templates',
    ])

    expect(component?.sections.find(({ id }) => id === 'declaration')).toEqual(
      expect.objectContaining({
        count: 1,
        sources: [
          expect.objectContaining({
            documentUri: 'playground:///Card.vue',
          }),
        ],
      }),
    )

    expect(component?.sections.find(({ id }) => id === 'classes')).toEqual(
      expect.objectContaining({
        count: 1,
        sources: [
          expect.objectContaining({
            documentUri: 'playground:///Card.vue',
          }),
        ],
      }),
    )

    expect(component?.sections.find(({ id }) => id === 'styles')).toEqual(
      expect.objectContaining({
        count: 1,
        sources: [
          expect.objectContaining({
            documentUri: 'playground:///Card.vue',
          }),
        ],
      }),
    )

    expect(component?.sections.find(({ id }) => id === 'templates')).toEqual(
      expect.objectContaining({
        count: 0,
        sources: [],
      }),
    )
  })

  it('preserves independent authored component references', async () => {
    const { categories } = await analyzeFindings([
      [
        'App.vue',
        `<script setup>
          import Card from './Card.vue'
        </script>

        <template>
          <Card />
          <Card />
        </template>`,
      ],
      ['Card.vue', '<template><article>Saved</article></template>'],
    ])

    const card = categories
      .find(({ id }) => id === 'component-references')
      ?.findings.find(({ id }) => id === 'Card')

    expect(card?.label).toBe('Card')

    const references = card?.sections.find(({ id }) => id === 'references')

    expect(references?.count).toBe(2)

    expect(references?.sources.map(({ documentUri }) => documentUri)).toEqual([
      'playground:///App.vue',
      'playground:///App.vue',
    ])

    expect(new Set(references?.sources.map(({ start }) => start)).size).toBe(2)
  })

  it('deduplicates repeated evidence for the same authored source range', async () => {
    const { project } = await analyzeFindings([
      ['styles.css', '.card { color: green; }'],
      ['index.html', '<p class="card">Saved</p>'],
    ])

    const { classes } = project.findings

    expect(classes.definitions).toHaveLength(1)
    expect(classes.references).toHaveLength(1)

    const categories = presentPlaygroundExplorer({
      ...project,
      findings: {
        ...project.findings,
        classes: {
          ...classes,
          definitions: [...classes.definitions, ...classes.definitions],
          references: [...classes.references, ...classes.references],
        },
      },
    })

    const card = categories
      .find(({ id }) => id === 'classes')
      ?.findings.find(({ id }) => id === 'card')

    expect(card?.sections.find(({ id }) => id === 'definitions')).toEqual(
      expect.objectContaining({
        count: 1,
        sources: [expect.any(Object)],
      }),
    )

    expect(card?.sections.find(({ id }) => id === 'references')).toEqual(
      expect.objectContaining({
        count: 1,
        sources: [expect.any(Object)],
      }),
    )
  })

  it('does not merge equal source offsets from different documents', async () => {
    const { categories } = await analyzeFindings([
      ['first.css', '.card { color: green; }'],
      ['second.css', '.card { color: green; }'],
    ])

    const definitions = categories
      .find(({ id }) => id === 'classes')
      ?.findings.find(({ id }) => id === 'card')
      ?.sections.find(({ id }) => id === 'definitions')

    expect(definitions?.count).toBe(2)

    expect(definitions?.sources.map(({ documentUri }) => documentUri)).toEqual([
      'playground:///first.css',
      'playground:///second.css',
    ])

    expect(definitions?.sources[0]?.start).toBe(definitions?.sources[1]?.start)

    expect(definitions?.sources[0]?.end).toBe(definitions?.sources[1]?.end)
  })

  it('preserves distinct occurrences within the same document', async () => {
    const { categories } = await analyzeFindings([
      ['styles.css', '.card { color: green; } .card { width: 10px; }'],
    ])

    const definitions = categories
      .find(({ id }) => id === 'classes')
      ?.findings.find(({ id }) => id === 'card')
      ?.sections.find(({ id }) => id === 'definitions')

    expect(definitions?.count).toBe(2)

    expect(new Set(definitions?.sources.map(({ start }) => start)).size).toBe(2)
  })

  it('keeps section counts consistent with distinct source occurrences', async () => {
    const { categories } = await analyzeFindings([
      [
        'Card.vue',
        `<template>
          <article class="card" :class="{ active: selected }">
            Saved
          </article>
        </template>

        <style scoped>
          .card { --brand: green; color: var(--brand); }
          .active { color: blue; }
        </style>`,
      ],
    ])

    expect(categories.length).toBeGreaterThan(0)

    for (const category of categories) {
      for (const finding of category.findings) {
        for (const section of finding.sections) {
          expect(section.count).toBe(section.sources.length)
        }
      }
    }
  })
})

describe('Unresolved class expression fallback presentation', () => {
  it('provides a readable fallback label when expression text is empty', async () => {
    const { project } = await analyzeFindings([
      ['Card.vue', '<template><article :class="dynamicClass">Saved</article></template>'],
    ])

    const { classes } = project.findings

    const reference = classes.references.find(({ kind }) => kind === 'unresolved')

    if (!reference || reference.kind !== 'unresolved') {
      throw new Error('Expected unresolved class reference')
    }

    const categories = presentPlaygroundExplorer({
      ...project,
      findings: {
        ...project.findings,
        classes: {
          ...classes,
          references: [
            {
              ...reference,
              expression: '',
            },
          ],
        },
      },
    })

    const unresolved = categories.find(({ id }) => id === 'unresolved-classes')

    expect(unresolved?.findings).toHaveLength(1)

    expect(unresolved?.findings[0]).toEqual({
      id: JSON.stringify(reference.location),
      label: 'Unresolved class expression',
      sections: [
        {
          id: 'expression',
          label: 'Source',
          count: 1,
          sources: [
            expect.objectContaining({
              documentUri: reference.location.uri,
              start: reference.location.range.start.offset,
              end: reference.location.range.end.offset,
            }),
          ],
        },
      ],
    })

    expect(categories.some(({ id }) => id === 'classes')).toBe(false)
  })
})
