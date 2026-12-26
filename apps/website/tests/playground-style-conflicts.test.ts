import { detectPotentialStyleConflicts } from '@deansu/core'
import { describe, expect, it } from 'vitest'
import { createPlaygroundAnalysis } from '../src/playground/analysis.js'

async function analyze(html: string, css: string) {
  const update = await createPlaygroundAnalysis().analyze({ html, css })

  if (update.kind !== 'completed') {
    throw new Error('Expected completed playground analysis')
  }

  return update.result.findings
}

describe('Playground style conflicts', () => {
  it('excludes declarations matching different elements', async () => {
    const findings = await analyze(
      '<article class="settings-card">Settings</article>',
      `
        body { background: white; }
        .settings-card { background: blue; }
      `,
    )

    expect(detectPotentialStyleConflicts(findings.styleRules)).toHaveLength(1)
    expect(findings.potentialStyleConflicts).toHaveLength(0)
  })

  it('excludes selectors without a matching element', async () => {
    const findings = await analyze(
      '<button class="button">Save</button>',
      `
        .button { color: white; }
        .missing { color: red; }
      `,
    )

    expect(detectPotentialStyleConflicts(findings.styleRules)).toHaveLength(1)
    expect(findings.potentialStyleConflicts).toHaveLength(0)
  })

  it('preserves declarations matching the same element', async () => {
    const findings = await analyze(
      '<button class="button primary">Save</button>',
      `
        .button { color: white; }
        .button.primary { color: blue; }
      `,
    )

    expect(findings.potentialStyleConflicts).toHaveLength(1)

    const [conflict] = findings.potentialStyleConflicts

    expect(conflict?.first.selector.text).toBe('.button')
    expect(conflict?.second.selector.text).toBe('.button.primary')
    expect(conflict?.overlappingProperties).toEqual(['color'])
    expect(conflict?.evidence.kind).toBe('inferred')
  })

  it('preserves conditional matches on the same element', async () => {
    const findings = await analyze(
      '<button class="button">Save</button>',
      `
        .button { color: white; }
        .button:hover { color: blue; }
      `,
    )

    expect(findings.potentialStyleConflicts).toHaveLength(1)
  })

  it('excludes conditional selectors matching different elements', async () => {
    const findings = await analyze(
      `
        <button class="save">Save</button>
        <button class="cancel">Cancel</button>
      `,
      `
        .save { color: white; }
        .cancel:hover { color: blue; }
      `,
    )

    expect(detectPotentialStyleConflicts(findings.styleRules)).toHaveLength(1)
    expect(findings.potentialStyleConflicts).toHaveLength(0)
  })

  it('respects ancestor relationships', async () => {
    const findings = await analyze(
      `
        <article class="card">
          <p>Card description</p>
        </article>
        <p class="notification">Saved</p>
      `,
      `
        .card p { color: red; }
        .notification { color: green; }
      `,
    )

    expect(detectPotentialStyleConflicts(findings.styleRules)).toHaveLength(1)
    expect(findings.potentialStyleConflicts).toHaveLength(0)
  })

  it('evaluates individual selectors in a selector list', async () => {
    const findings = await analyze(
      '<button class="button primary">Save</button>',
      `
        .button, .missing { color: white; }
        .primary { color: blue; }
      `,
    )

    expect(detectPotentialStyleConflicts(findings.styleRules)).toHaveLength(2)
    expect(findings.potentialStyleConflicts).toHaveLength(1)
    expect(findings.potentialStyleConflicts[0]?.first.selector.text).toBe('.button')
  })

  it('preserves conflicts involving implicit document ancestors', async () => {
    const findings = await analyze(
      '<article>Settings</article>',
      `
        body { color: red; }
        body { color: blue; }
      `,
    )

    expect(findings.potentialStyleConflicts).toHaveLength(1)
  })

  it('updates findings when only the HTML changes', async () => {
    const analysis = createPlaygroundAnalysis()

    const css = `
      .button { color: white; }
      .primary { color: blue; }
    `

    const initial = await analysis.analyze({
      html: '<button class="button primary">Save</button>',
      css,
    })

    const updated = await analysis.analyze({
      html: `
        <button class="button">Save</button>
        <button class="primary">Continue</button>
      `,
      css,
    })

    if (initial.kind !== 'completed' || updated.kind !== 'completed') {
      throw new Error('Expected completed playground analyses')
    }

    expect(initial.result.findings.potentialStyleConflicts).toHaveLength(1)
    expect(updated.result.findings.potentialStyleConflicts).toHaveLength(0)
  })
})

describe('Playground style conflict uncertainty', () => {
  it('preserves CSS findings when HTML is empty', async () => {
    const findings = await analyze(
      '',
      `
        .button { color: white; }
        .primary { color: blue; }
      `,
    )

    expect(findings.potentialStyleConflicts).toHaveLength(1)
  })

  it('preserves findings when traversal encounters SVG content', async () => {
    const findings = await analyze(
      '<svg><rect class="shape highlighted" /></svg>',
      `
        .shape { fill: red; }
        .highlighted { fill: blue; }
      `,
    )

    expect(detectPotentialStyleConflicts(findings.styleRules)).toHaveLength(1)
    expect(findings.potentialStyleConflicts).toHaveLength(1)
  })

  it('preserves findings involving unsupported selector patterns', async () => {
    const findings = await analyze(
      '<button class="button">Save</button>',
      `
        .button { color: white; }
        .button:not(.disabled) { color: blue; }
      `,
    )

    const original = detectPotentialStyleConflicts(findings.styleRules)

    expect(original).toHaveLength(1)
    expect(original[0]?.second.selector.pattern).toBeUndefined()
    expect(findings.potentialStyleConflicts).toEqual(original)
  })

  it('preserves multiple overlapping properties on a shared element', async () => {
    const findings = await analyze(
      '<button class="button primary">Save</button>',
      `
        .button {
          color: white;
          background-color: black;
        }

        .primary {
          color: black;
          background-color: white;
        }
      `,
    )

    expect(findings.potentialStyleConflicts).toHaveLength(2)

    expect(
      findings.potentialStyleConflicts.flatMap((conflict) => conflict.overlappingProperties),
    ).toEqual(['color', 'background-color'])
  })

  it('returns no conflicts for unrelated properties', async () => {
    const findings = await analyze(
      '<button class="button primary">Save</button>',
      `
        .button { color: white; }
        .primary { padding: 12px; }
      `,
    )

    expect(findings.potentialStyleConflicts).toEqual([])
  })
})
