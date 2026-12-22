import { describe, expect, it } from 'vitest'

import { cssAdapter } from '../../packages/adapter-css/src/index.js'
import { detectPotentialStyleConflicts } from '../../packages/core/src/index.js'

async function analyze(content: string, uri = 'file:///styles.css') {
  const result = await cssAdapter.analyze({
    uri,
    languageId: 'css',
    content,
  })

  expect(result.status).toBe('complete')
  expect(result.diagnostics).toEqual([])

  return result.rules
}

describe('Potential style conflict detection', () => {
  it('identifies competing declarations across documents with precise source evidence', async () => {
    const firstUri = 'file:///base.css'
    const secondUri = 'file:///theme.css'

    const first = '.button { color: red; margin: 1rem; }'
    const second = '#submit.primary { COLOR: blue !important; margin-left: 2rem; }'

    const rules = [...(await analyze(first, firstUri)), ...(await analyze(second, secondUri))]

    const documents = new Map([
      [firstUri, first],
      [secondUri, second],
    ])

    const conflicts = detectPotentialStyleConflicts(rules)

    expect(
      conflicts.map((conflict) => ({
        properties: conflict.overlappingProperties,
        importance: conflict.importance,
        specificity: conflict.specificity,
        evidence: conflict.evidence.kind,
        locations: conflict.evidence.locations.map((location) => ({
          uri: location.uri,
          text: documents
            .get(location.uri)
            ?.slice(location.range.start.offset, location.range.end.offset),
        })),
      })),
    ).toEqual([
      {
        properties: ['color'],
        importance: 'second',
        specificity: 'second',
        evidence: 'inferred',
        locations: [
          { uri: firstUri, text: '.button' },
          { uri: firstUri, text: 'color: red' },
          { uri: secondUri, text: '#submit.primary' },
          { uri: secondUri, text: 'COLOR: blue !important' },
        ],
      },
      {
        properties: ['margin-left'],
        importance: 'equal',
        specificity: 'second',
        evidence: 'inferred',
        locations: [
          { uri: firstUri, text: '.button' },
          { uri: firstUri, text: 'margin: 1rem' },
          { uri: secondUri, text: '#submit.primary' },
          { uri: secondUri, text: 'margin-left: 2rem' },
        ],
      },
    ])
  })

  it.each([
    'button.primary { color: red; } input.primary { color: blue; }',
    '#first { color: red; } #second { color: blue; }',
    '.card::before { color: red; } .card::after { color: blue; }',
    '.card { color: red; } .card::before { color: blue; }',
    '@media screen { .card { color: red; } } @media print { .card { color: blue; } }',
    '.card { COLOR: red; } .active { color: red; }',
    '.card { color: red; } .active { background-color: blue; }',
    '.card { --Brand: red; } .active { --brand: blue; }',
  ])('does not report a conflict for %s', async (content) => {
    expect(detectPotentialStyleConflicts(await analyze(content))).toEqual([])
  })

  it('retains potential conflicts with unconditional rules across exclusive media contexts', async () => {
    const rules = await analyze(`
@media screen and (min-width: 600px) {
  .card { color: red; }
}

@media print {
  .card { color: blue; }
}

.card { color: green; }
`)

    const conflicts = detectPotentialStyleConflicts(rules)

    expect(conflicts).toHaveLength(2)

    expect(
      conflicts.map((conflict) => ({
        mediaType: conflict.first.rule.conditions[0]?.mediaType,
        secondValue: conflict.second.declaration.value,
        conditionOverlap: conflict.conditionOverlap,
      })),
    ).toEqual([
      {
        mediaType: 'screen',
        secondValue: 'green',
        conditionOverlap: 'potentially-overlapping',
      },
      {
        mediaType: 'print',
        secondValue: 'green',
        conditionOverlap: 'potentially-overlapping',
      },
    ])
  })

  it('retains shared conditions and distinct cascade layer contexts', async () => {
    const rules = await analyze(`
@layer base {
  @media screen {
    .card { color: red; }
  }
}

@layer theme {
  @media screen {
    .active { color: blue; }
  }
}
`)

    const [conflict] = detectPotentialStyleConflicts(rules)

    expect(conflict).toMatchObject({
      conditionOverlap: 'shared-conditions',
      first: {
        rule: {
          layers: [{ name: 'base' }],
          conditions: [{ kind: 'media', mediaType: 'screen' }],
        },
      },
      second: {
        rule: {
          layers: [{ name: 'theme' }],
          conditions: [{ kind: 'media', mediaType: 'screen' }],
        },
      },
      evidence: { kind: 'inferred' },
    })
  })

  it('preserves uncertainty for media query alternatives', async () => {
    const rules = await analyze(`
@media screen, print {
  .card { color: red; }
}

@media print {
  .active { color: blue; }
}
`)

    expect(detectPotentialStyleConflicts(rules)).toMatchObject([
      {
        conditionOverlap: 'potentially-overlapping',
        overlappingProperties: ['color'],
      },
    ])
  })

  it('compares escaped property names without changing their source spelling', async () => {
    const rules = await analyze(String.raw`
.card {
  c\6f lor: red;
  --Brand: red;
}

.active {
  COLOR: blue;
  --brand: blue;
}
`)

    const conflicts = detectPotentialStyleConflicts(rules)

    expect(conflicts).toHaveLength(1)

    expect(conflicts[0]).toMatchObject({
      overlappingProperties: ['color'],
      first: {
        declaration: {
          property: String.raw`c\6f lor`,
          normalizedProperty: 'color',
        },
      },
      second: {
        declaration: {
          property: 'COLOR',
          normalizedProperty: 'color',
        },
      },
    })
  })

  it('identifies overlap with reset-only border image properties', async () => {
    const rules = await analyze(`
.card {
  border: 1px solid red;
}

.decorated {
  border-image-source: url(frame.png);
}
`)

    expect(detectPotentialStyleConflicts(rules)).toMatchObject([
      {
        overlappingProperties: ['border-image-source'],
        evidence: { kind: 'inferred' },
      },
    ])
  })

  it('preserves inherited declaration groups when detecting potential conflicts', async () => {
    const rules = await analyze(`
.card {
  color: red;

  @media screen {
    color: blue;
  }

  color: green;
}
`)

    const conflicts = detectPotentialStyleConflicts(rules)

    expect(
      conflicts.map((conflict) => ({
        first: conflict.first.declaration.value,
        second: conflict.second.declaration.value,
        origins: [conflict.first.rule.selectorOrigin, conflict.second.rule.selectorOrigin],
      })),
    ).toEqual([
      {
        first: 'red',
        second: 'blue',
        origins: ['authored', 'inherited'],
      },
      {
        first: 'red',
        second: 'green',
        origins: ['authored', 'inherited'],
      },
      {
        first: 'blue',
        second: 'green',
        origins: ['inherited', 'inherited'],
      },
    ])

    expect(
      conflicts.every(
        (conflict) =>
          conflict.first.declaration.location.range.start.offset !==
          conflict.second.declaration.location.range.start.offset,
      ),
    ).toBe(true)
  })

  it('does not fabricate conflicts for unsupported selector subjects', async () => {
    const result = await cssAdapter.analyze({
      uri: 'file:///styles.css',
      languageId: 'css',
      content: ':custom(.card) { color: red; } .active { color: blue; }',
    })

    expect(result.status).toBe('partial')
    expect(result.rules[0]?.selectors[0]?.subject).toBeUndefined()

    expect(detectPotentialStyleConflicts(result.rules)).toEqual([])
  })

  it('compares selector list entries independently without self-conflicts', async () => {
    const rules = await analyze(`
.button, #button {
  color: red;
}

.primary {
  color: blue;
}
`)

    expect(
      detectPotentialStyleConflicts(rules).map((conflict) => ({
        first: conflict.first.selector.text,
        second: conflict.second.selector.text,
        specificity: conflict.specificity,
      })),
    ).toEqual([
      {
        first: '.button',
        second: '.primary',
        specificity: 'equal',
      },
      {
        first: '#button',
        second: '.primary',
        specificity: 'first',
      },
    ])
  })
})
