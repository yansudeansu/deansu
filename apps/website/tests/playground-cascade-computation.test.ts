import { describe, expect, it } from 'vitest'
import { createPlaygroundAnalyzer } from '../src/playground/analysis.js'
import { cascadeReports, cascadeTargets, inspectCascade } from '../src/playground/cascade.js'
import { addPlaygroundFile, createPlaygroundWorkspace } from '../src/playground/workspace.js'

async function prepare(css: string) {
  let workspace = createPlaygroundWorkspace()

  workspace = addPlaygroundFile(
    workspace,
    null,
    'index.html',
    `<!doctype html>
<html>
  <head>
    <title>Cascade evidence</title>
    <style>${css}</style>
  </head>
  <body>
    <article>
      <p id="status" class="notice">Saved</p>
    </article>
  </body>
</html>`,
  )

  const update = await createPlaygroundAnalyzer().analyze(workspace)

  if (update.kind !== 'updated') {
    throw new Error('Expected updated playground analysis')
  }

  const target = cascadeTargets(update.result).find(({ name }) => name === 'p#status.notice')

  if (!target) {
    throw new Error('Expected authored paragraph target')
  }

  return {
    target,
    rules: update.result.contextualFindings.styleRules,
  }
}

async function inspect(css: string, property = 'color') {
  const { rules, target } = await prepare(css)

  return inspectCascade(rules, target, property)
}

describe('Playground cascade computation', () => {
  it('distinguishes direct color from ancestor-only declarations', async () => {
    const report = await inspect(`
      body { color: red; }
      article { color: green; }
      p { color: blue; }
    `)

    expect(report.rows).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          candidate: expect.objectContaining({
            declaration: expect.objectContaining({ value: 'blue' }),
          }),
          label: 'Highest priority',
          kind: 'leading',
        }),
        expect.objectContaining({
          candidate: expect.objectContaining({
            declaration: expect.objectContaining({ value: 'green' }),
          }),
          label: 'Ancestor only',
          kind: 'other',
        }),
      ]),
    )

    expect(report.rows.filter(({ kind }) => kind === 'leading')).toHaveLength(1)
  })

  it('identifies inherited color when the element has no direct declaration', async () => {
    const report = await inspect(`
      article { color: green; }
    `)

    expect(report.rows).toEqual([
      expect.objectContaining({
        candidate: expect.objectContaining({
          declaration: expect.objectContaining({ value: 'green' }),
        }),
        label: 'Inherited from article',
        kind: 'leading',
      }),
    ])

    expect(report.trail).toContain('p')
    expect(report.trail).toContain('article')
  })

  it('preserves explicit inheritance and its ancestor declaration', async () => {
    const report = await inspect(`
      article { color: green; }
      p { color: inherit; }
    `)

    expect(report.rows).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          candidate: expect.objectContaining({
            declaration: expect.objectContaining({ value: 'inherit' }),
          }),
          label: 'Inherits color',
          kind: 'leading',
        }),
        expect.objectContaining({
          candidate: expect.objectContaining({
            declaration: expect.objectContaining({ value: 'green' }),
          }),
          label: 'Inherited from article',
          kind: 'leading',
        }),
      ]),
    )
  })

  it('identifies an explicit initial color without treating the ancestor as its value', async () => {
    const report = await inspect(`
      article { color: green; }
      p { color: initial; }
    `)

    expect(report.rows).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          candidate: expect.objectContaining({
            declaration: expect.objectContaining({ value: 'initial' }),
          }),
          label: 'Initial color',
          kind: 'leading',
        }),
      ]),
    )

    expect(report.note).toBe('The author trace ends at the initial color.')

    expect(report.rows.some(({ label }) => label === 'Inherited from article')).toBe(false)
  })

  it('preserves uncertainty when conditional color declarations exist', async () => {
    const report = await inspect(`
      article { color: green; }
      p { color: blue; }
      p:hover { color: red; }
    `)

    expect(
      report.rows.map(({ candidate, label, kind }) => ({
        value: candidate.declaration.value.trim(),
        label,
        kind,
      })),
    ).toEqual([
      {
        value: 'blue',
        label: 'Leading supported rule',
        kind: 'leading',
      },
      {
        value: 'red',
        label: 'Conditional',
        kind: 'other',
      },
    ])

    expect(report.trail).toEqual(['p'])
  })

  it('keeps conditional width declarations separate from the base rule', async () => {
    const report = await inspect(
      `
        p { width: 10px; }
        p:hover { width: 20px; }
      `,
      'width',
    )

    expect(
      report.rows.map(({ candidate, label, kind }) => ({
        value: candidate.declaration.value.trim(),
        label,
        kind,
      })),
    ).toEqual([
      {
        value: '10px',
        label: 'Base rule',
        kind: 'leading',
      },
      {
        value: '20px',
        label: 'Conditional',
        kind: 'other',
      },
    ])

    expect(report.trail).toEqual(['p'])
  })

  it('does not present unsupported selector evidence as established priority', async () => {
    const report = await inspect(`
      p { color: blue; }
      p:not(.hidden) { color: red; }
    `)

    expect(report.rows).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          label: 'Leading supported rule',
          kind: 'leading',
        }),
        expect.objectContaining({
          label: 'Not evaluated',
          kind: 'other',
        }),
      ]),
    )
  })

  it('preserves the reasons for lower-priority declarations', async () => {
    const report = await inspect(
      `
        p { width: 10px; }
        .notice { width: 20px; }
        .notice { width: 30px; }
      `,
      'width',
    )

    expect(
      report.rows.map(({ candidate, label, kind }) => ({
        value: candidate.declaration.value.trim(),
        label,
        kind,
      })),
    ).toEqual([
      {
        value: '30px',
        label: 'Highest priority',
        kind: 'leading',
      },
      {
        value: '20px',
        label: 'Earlier in source',
        kind: 'lower',
      },
      {
        value: '10px',
        label: 'Lower specificity',
        kind: 'lower',
      },
    ])
  })

  it('preserves importance as the reason for overriding a more specific declaration', async () => {
    const report = await inspect(
      `
        #status { width: 20px; }
        p { width: 10px !important; }
      `,
      'width',
    )

    expect(
      report.rows.map(({ candidate, label, kind }) => ({
        value: candidate.declaration.value.trim(),
        label,
        kind,
      })),
    ).toEqual([
      {
        value: '10px',
        label: 'Highest priority',
        kind: 'leading',
      },
      {
        value: '20px',
        label: 'Overridden by !important',
        kind: 'lower',
      },
    ])
  })

  it('does not apply ancestor width declarations to the inspected element', async () => {
    const report = await inspect('article { width: 100px; }', 'width')

    expect(report.rows).toEqual([])
    expect(report.trail).toEqual(['p'])
  })

  it('does not create property reports without relevant declaration evidence', async () => {
    const { rules, target } = await prepare(`
      .missing { width: 10px; }
      article { height: 20px; }
    `)

    expect(cascadeReports(rules, target)).toEqual([])
  })

  it('discovers inherited color alongside directly authored properties', async () => {
    const { rules, target } = await prepare(`
      article { color: green; }
      p { width: 10px; }
    `)

    const reports = cascadeReports(rules, target)

    expect(reports.map(({ name }) => name)).toEqual(['color', 'width'])

    expect(reports.every(({ competing }) => !competing)).toBe(true)
  })

  it('prioritizes competing properties while preserving remaining property order', async () => {
    const { rules, target } = await prepare(`
      p {
        display: block;
        width: 10px;
        height: 20px;
        width: 30px;
        opacity: 1;
      }
    `)

    expect(
      cascadeReports(rules, target).map(({ name, competing }) => ({
        name,
        competing,
      })),
    ).toEqual([
      { name: 'width', competing: true },
      { name: 'display', competing: false },
      { name: 'height', competing: false },
      { name: 'opacity', competing: false },
    ])
  })
})
