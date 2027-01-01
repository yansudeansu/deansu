import { describe, expect, it } from 'vitest'
import { createPlaygroundAnalyzer } from '../src/playground/analysis.js'
import { presentPlaygroundCascade } from '../src/playground/cascade-presentation.js'
import {
  collectPlaygroundContextualTargets,
  inspectPlaygroundContextualProperty,
} from '../src/playground/contextual-cascade.js'
import { addPlaygroundFile, createPlaygroundWorkspace } from '../src/playground/workspace.js'

async function inspect(css: string, name = 'color') {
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

  const project = update.result

  const entry = collectPlaygroundContextualTargets(project).find(
    ({ target }) => target.element.tagName === 'p',
  )

  if (!entry) {
    throw new Error('Expected contextual paragraph')
  }

  const targets = presentPlaygroundCascade(project)
  const paragraph = targets.find(({ id }) => id === entry.id)

  if (paragraph?.label !== 'p#status.notice') {
    throw new Error('Expected authored paragraph')
  }

  const { ranking, inheritance } = inspectPlaygroundContextualProperty(project, entry, name)

  const property = paragraph.properties.find((item) => item.name === name)

  return {
    targets,
    properties: paragraph.properties,
    property,
    ranking,
    inheritance,
  }
}

describe('Playground cascade computation', () => {
  it('distinguishes direct color from ancestor-only declarations', async () => {
    const report = await inspect(`
      body { color: red; }
      article { color: green; }
      p { color: blue; }
    `)

    expect(report.property?.declarations).toMatchObject([
      {
        selector: 'p',
        value: 'blue',
        reason: 'Highest priority',
        kind: 'leading',
      },
    ])

    expect(report.inheritance.map(({ reason }) => reason)).toEqual(['authored-declaration'])

    const article = report.targets.find(({ label }) => label === 'article')

    expect(article?.properties.find(({ name }) => name === 'color')?.declarations).toMatchObject([
      { selector: 'article', value: 'green', kind: 'leading' },
    ])
  })

  it('identifies inherited color when the element has no direct declaration', async () => {
    const report = await inspect(`
      article { color: green; }
    `)

    expect(report.property?.declarations).toMatchObject([
      {
        value: 'green',
        reason: 'Inherited from article',
        kind: 'leading',
      },
    ])

    expect(report.inheritance.map(({ target }) => target.element.tagName)).toEqual(['p', 'article'])

    expect(report.inheritance.map(({ reason }) => reason)).toEqual([
      'default-inheritance',
      'authored-declaration',
    ])
  })

  it('preserves explicit inheritance and its ancestor declaration', async () => {
    const report = await inspect(`
      article { color: green; }
      p { color: inherit; }
    `)

    expect(report.inheritance.map(({ reason }) => reason)).toEqual([
      'explicit-inheritance',
      'authored-declaration',
    ])

    expect(report.property?.declarations).toMatchObject([
      {
        value: 'inherit',
        reason: 'Inherits color',
        kind: 'leading',
      },
      {
        value: 'green',
        reason: 'Inherited from article',
        kind: 'leading',
      },
    ])
  })

  it('identifies an explicit initial color without treating the ancestor as its value', async () => {
    const report = await inspect(`
      article { color: green; }
      p { color: initial; }
    `)

    expect(report.inheritance.map(({ reason }) => reason)).toEqual(['explicit-initial'])

    expect(report.property?.summary).toBe('This declaration requests the initial color.')

    expect(report.property?.declarations).toMatchObject([
      {
        value: 'initial',
        reason: 'Initial color',
        kind: 'leading',
      },
    ])
  })

  it('preserves uncertainty when conditional color declarations exist', async () => {
    const report = await inspect(`
      article { color: green; }
      p { color: blue; }
      p:hover { color: red; }
    `)

    expect(report.ranking.status).toBe('conditional')

    expect(report.inheritance.map(({ target }) => target.element.tagName)).toEqual(['p'])

    expect(report.property?.declarations).toMatchObject([
      {
        value: 'blue',
        reason: 'Base declaration',
        kind: 'neutral',
      },
      {
        value: 'red',
        reason: 'Conditional',
        kind: 'neutral',
      },
    ])
  })

  it('keeps conditional width declarations separate from the base rule', async () => {
    const report = await inspect(
      `
        p { width: 10px; }
        p:hover { width: 20px; }
      `,
      'width',
    )

    expect(report.ranking.status).toBe('conditional')
    expect(report.inheritance).toEqual([])

    expect(report.property?.declarations).toMatchObject([
      {
        selector: 'p',
        value: '10px',
        reason: 'Base declaration',
        kind: 'neutral',
      },
      {
        selector: 'p:hover',
        value: '20px',
        reason: 'Conditional',
        kind: 'neutral',
      },
    ])
  })

  it('ranks supported negation selectors by specificity', async () => {
    const report = await inspect(`
      p { color: blue; }
      p:not(.hidden) { color: red; }
    `)

    expect(report.property?.declarations).toMatchObject([
      {
        selector: 'p:not(.hidden)',
        value: 'red',
        reason: 'Highest priority',
        kind: 'leading',
      },
      {
        selector: 'p',
        value: 'blue',
        reason: 'Lower specificity',
        kind: 'lower',
      },
    ])
  })

  it('does not present unsupported selector evidence as established priority', async () => {
    const report = await inspect(`
      p { color: blue; }
      p:has(span) { color: red; }
    `)

    expect(report.ranking.status).toBe('unsupported')

    expect(report.property?.declarations).toMatchObject([
      {
        selector: 'p',
        value: 'blue',
        reason: 'Provisional leading declaration',
        kind: 'neutral',
      },
      {
        selector: 'p:has(span)',
        value: 'red',
        reason: 'Not evaluated',
        kind: 'neutral',
      },
    ])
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

    expect(report.property?.declarations).toMatchObject([
      {
        value: '30px',
        reason: 'Highest priority',
        kind: 'leading',
      },
      {
        value: '20px',
        reason: 'Earlier in source',
        kind: 'lower',
      },
      {
        value: '10px',
        reason: 'Lower specificity',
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

    expect(report.property?.declarations).toMatchObject([
      {
        value: '10px',
        important: true,
        reason: 'Highest priority',
        kind: 'leading',
      },
      {
        value: '20px',
        important: false,
        reason: 'Overridden by !important',
        kind: 'lower',
      },
    ])
  })

  it('does not apply ancestor width declarations to the inspected element', async () => {
    const report = await inspect('article { width: 100px; }', 'width')

    expect(report.ranking.status).toBe('empty')
    expect(report.inheritance).toEqual([])
    expect(report.property).toBeUndefined()
  })

  it('does not create property reports without relevant declaration evidence', async () => {
    const report = await inspect(`
      .missing { width: 10px; }
      article { height: 20px; }
    `)

    expect(report.properties).toEqual([])
  })

  it('discovers inherited color alongside directly authored properties', async () => {
    const report = await inspect(`
      article { color: green; }
      p { width: 10px; }
    `)

    expect(report.properties).toMatchObject([
      {
        name: 'color',
        declarations: [{ value: 'green', reason: 'Inherited from article' }],
      },
      {
        name: 'width',
        declarations: [{ value: '10px', kind: 'leading' }],
      },
    ])
  })

  it('prioritizes competing properties while preserving remaining property order', async () => {
    const report = await inspect(`
      p {
        display: block;
        width: 10px;
        height: 20px;
        width: 30px;
        opacity: 1;
      }
    `)

    expect(report.properties).toMatchObject([
      {
        name: 'width',
        declarations: [
          { value: '30px', kind: 'leading' },
          { value: '10px', kind: 'lower' },
        ],
      },
      {
        name: 'display',
        declarations: [{ value: 'block' }],
      },
      {
        name: 'height',
        declarations: [{ value: '20px' }],
      },
      {
        name: 'opacity',
        declarations: [{ value: '1' }],
      },
    ])
  })
})
