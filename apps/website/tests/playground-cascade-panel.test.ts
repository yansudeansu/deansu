import { describe, expect, it } from 'vitest'
import { createPlaygroundAnalyzer } from '../src/playground/analysis.js'
import {
  presentPlaygroundCascade,
  selectPlaygroundCascadeTarget,
} from '../src/playground/cascade-presentation.js'
import { addPlaygroundFile, createPlaygroundWorkspace } from '../src/playground/workspace.js'

async function present(html: string, css: string) {
  let workspace = createPlaygroundWorkspace()

  workspace = addPlaygroundFile(
    workspace,
    null,
    'index.html',
    `<!doctype html><html><head><title>Test</title><link rel="stylesheet" href="./styles.css"></head><body>${html}</body></html>`,
  )

  workspace = addPlaygroundFile(workspace, null, 'styles.css', css)

  const update = await createPlaygroundAnalyzer().analyze(workspace)

  if (update.kind !== 'updated') {
    throw new Error('Expected updated playground analysis')
  }

  return presentPlaygroundCascade(update.result)
}

describe('Playground cascade presentation', () => {
  it('preserves stylesheet media conditions through nested imports', async () => {
    let workspace = createPlaygroundWorkspace()

    workspace = addPlaygroundFile(
      workspace,
      null,
      'index.html',
      '<!doctype html><html><head><title>Test</title>' +
        '<link rel="stylesheet" href="./styles.css" media="print">' +
        '</head><body><p class="notice">Saved</p></body></html>',
    )
    workspace = addPlaygroundFile(workspace, null, 'styles.css', "@import './tokens.css';")
    workspace = addPlaygroundFile(workspace, null, 'tokens.css', '.notice { width: 20px; }')

    const update = await createPlaygroundAnalyzer().analyze(workspace)

    if (update.kind !== 'updated') {
      throw new Error('Expected updated analysis')
    }

    const target = presentPlaygroundCascade(update.result).find(({ label }) => label === 'p.notice')

    expect(target?.properties.find(({ name }) => name === 'width')?.declarations).toEqual([
      expect.objectContaining({
        value: '20px',
        reason: 'Conditional',
        kind: 'neutral',
      }),
    ])
  })

  it('establishes priority for associated external stylesheets only', async () => {
    let workspace = createPlaygroundWorkspace()

    workspace = addPlaygroundFile(
      workspace,
      null,
      'index.html',
      '<!doctype html><html><head><title>Test</title>' +
        '<link rel="stylesheet" href="./styles.css">' +
        '</head><body><p class="notice">Saved</p></body></html>',
    )
    workspace = addPlaygroundFile(workspace, null, 'styles.css', "@import './tokens.css';")
    workspace = addPlaygroundFile(workspace, null, 'tokens.css', '.notice { width: 20px; }')
    workspace = addPlaygroundFile(workspace, null, 'unrelated.css', '.notice { width: 99px; }')

    const update = await createPlaygroundAnalyzer().analyze(workspace)

    if (update.kind !== 'updated') {
      throw new Error('Expected updated analysis')
    }

    const target = presentPlaygroundCascade(update.result).find(({ label }) => label === 'p.notice')
    const property = target?.properties.find(({ name }) => name === 'width')

    expect(property?.declarations).toEqual([
      expect.objectContaining({
        value: '20px',
        kind: 'leading',
        source: expect.objectContaining({
          documentUri: 'playground:///tokens.css',
        }),
      }),
    ])
  })

  it('preserves provisional external priority when a conditional competitor can override', async () => {
    const targets = await present(
      '<button class="button primary">Save</button>',
      `
        .button { background: blue; }
        .button.primary { background: red; }
        .button.primary:hover { background: green; }
      `,
    )

    const target = targets.find(({ label }) => label.includes('button.button.primary'))
    const property = target?.properties.find(({ name }) => name === 'background')

    expect(property?.declarations).toHaveLength(3)
    expect(property?.declarations.every(({ kind }) => kind === 'neutral')).toBe(true)
    expect(property?.explanation).toContain('conditional')

    expect(property?.declarations).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          value: 'blue',
          kind: 'neutral',
          reason: 'Provisional — Lower specificity',
        }),
        expect.objectContaining({
          value: 'red',
          kind: 'neutral',
          reason: 'Base declaration',
        }),
        expect.objectContaining({ value: 'green', reason: 'Conditional' }),
      ]),
    )

    expect(
      property?.declarations.every(
        ({ source }) =>
          source?.documentUri === 'playground:///styles.css' && source.end > source.start,
      ),
    ).toBe(true)

    expect(target?.source?.documentUri).toBe('playground:///index.html')
  })

  it('keeps element-specific findings separate', async () => {
    const targets = await present(
      '<button class="first">Save</button><button class="second">Cancel</button>',
      '.first { width: 10px; } .second { height: 20px; }',
    )

    const first = targets.find(({ label }) => label.includes('button.first'))
    const second = targets.find(({ label }) => label.includes('button.second'))

    expect(first?.properties.map(({ name }) => name)).toEqual(['width'])
    expect(second?.properties.map(({ name }) => name)).toEqual(['height'])
  })

  it('presents established external color inheritance', async () => {
    const targets = await present('<article><p>Saved</p></article>', 'body { color: #141c25; }')

    const target =
      targets.find(({ label }) => label.startsWith('p ')) ??
      targets.find(({ label }) => label === 'p')
    const property = target?.properties.find(({ name }) => name === 'color')

    expect(property?.explanation).toContain('<body>')
    expect(property?.declarations).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          value: '#141c25',
          kind: 'leading',
          reason: 'Inherited from body',
        }),
      ]),
    )
  })

  it('prioritizes competing properties and excludes unrelated selectors', async () => {
    const targets = await present(
      '<div class="notice success">Saved</div>',
      `
        .notice { display: flex; border-radius: 4px; }
        .notice.success { WIDTH: 12rem; width: 15rem; border-radius: 12px; }
        .notice:hover { opacity: 0.8; }
        .unused { height: 20px; }
      `,
    )

    const target = targets.find(({ label }) => label.includes('div.notice.success'))

    expect(target?.properties.map(({ name }) => name)).toEqual([
      'border-radius',
      'width',
      'display',
      'opacity',
    ])
  })

  it('preserves custom property case and ranks padding for the left side', async () => {
    const targets = await present(
      '<div class="notice">Saved</div>',
      '.notice { --Accent: red; --accent: blue; padding: 8px; padding-left: 4px; }',
    )

    const target = targets.find(({ label }) => label.includes('div.notice'))

    expect(target?.properties.map(({ name }) => name)).toEqual([
      'padding-left',
      '--Accent',
      '--accent',
      'padding',
    ])

    expect(target?.properties.find(({ name }) => name === 'padding-left')?.declarations).toEqual([
      expect.objectContaining({
        property: 'padding-left',
        value: '4px',
        kind: 'leading',
        reason: 'Highest priority',
      }),
      expect.objectContaining({
        property: 'padding',
        value: '8px',
        kind: 'neutral',
        reason: 'Lower priority for padding-left',
      }),
    ])
  })

  it('preserves a shorthand that still contributes to other properties', async () => {
    const targets = await present(
      '<p class="notice">Saved</p>',
      '.notice { margin: 8px; margin-left: 12px; }',
    )

    const target = targets.find(({ label }) => label === 'p.notice')
    const property = target?.properties.find(({ name }) => name === 'margin-left')

    expect(property?.declarations).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          property: 'margin-left',
          value: '12px',
          kind: 'leading',
        }),
        expect.objectContaining({
          property: 'margin',
          value: '8px',
          kind: 'neutral',
          reason: 'Lower priority for margin-left',
        }),
      ]),
    )
  })

  it('preserves unsupported shorthand values as unevaluated evidence', async () => {
    const targets = await present(
      '<div class="notice">Saved</div>',
      '.notice { padding: var(--spacing); padding-left: 4px; }',
    )

    const property = targets
      .find(({ label }) => label === 'div.notice')
      ?.properties.find(({ name }) => name === 'padding-left')

    expect(property?.declarations).toContainEqual(
      expect.objectContaining({
        property: 'padding',
        value: 'var(--spacing)',
        kind: 'neutral',
        reason: 'Not evaluated',
      }),
    )
  })

  it('prefers targets with competing evidence', async () => {
    const targets = await present(
      '<button class="first">Save</button><div class="second">Saved</div>',
      '.first { opacity: 1; } .second { width: 10px; width: 20px; }',
    )

    const selected = selectPlaygroundCascadeTarget(targets, null)

    expect(targets.find(({ id }) => id === selected)?.label).toContain('div.second')
  })

  it('preserves a valid manual selection after stylesheet edits', async () => {
    const html = '<button class="first">Save</button><div class="second">Saved</div>'

    const before = await present(html, '.first { color: red; }')
    const manual = before.find(({ label }) => label.includes('button.first'))

    if (!manual) {
      throw new Error('Expected authored button target')
    }

    const after = await present(html, '.second { width: 10px; width: 20px; }')

    expect(selectPlaygroundCascadeTarget(after, manual.id)).toBe(manual.id)
  })

  it('returns no selection when no targets are available', () => {
    expect(selectPlaygroundCascadeTarget([], null)).toBeNull()
  })
})

async function presentEmbedded(html: string, css: string) {
  const content = `<!doctype html>
<html>
  <head>
    <title>Cascade evidence</title>
    <style>${css}</style>
  </head>
  <body>${html}</body>
</html>`

  const workspace = addPlaygroundFile(createPlaygroundWorkspace(), null, 'index.html', content)

  const update = await createPlaygroundAnalyzer().analyze(workspace)

  if (update.kind !== 'updated') {
    throw new Error('Expected updated playground analysis')
  }

  return {
    content,
    targets: presentPlaygroundCascade(update.result),
  }
}

describe('Authored cascade presentation', () => {
  it('keeps declaration priority neutral when stylesheet ordering is incomplete', async () => {
    const content = `<!doctype html>
<html>
  <head>
    <title>Test</title>
    <style>.notice { width: 20px; }</style>
    <link rel="stylesheet" href="./missing.css">
  </head>
  <body><p class="notice">Saved</p></body>
</html>`

    const workspace = addPlaygroundFile(createPlaygroundWorkspace(), null, 'index.html', content)
    const update = await createPlaygroundAnalyzer().analyze(workspace)

    if (update.kind !== 'updated') {
      throw new Error('Expected updated analysis')
    }

    const target = presentPlaygroundCascade(update.result).find(({ label }) => label === 'p.notice')
    const property = target?.properties.find(({ name }) => name === 'width')

    expect(property?.declarations).toEqual([
      expect.objectContaining({ value: '20px', kind: 'neutral' }),
    ])
    expect(property?.status).toBe('Provisional')
    expect(property?.explanation).toContain('a stylesheet interpretation is unavailable')
  })

  it('keeps inert embedded stylesheet declarations neutral', async () => {
    const content = `<!doctype html>
<html>
  <head><title>Test</title></head>
  <body>
    <template><style>.notice { width: 99px; }</style></template>
    <style>.notice { width: 20px; }</style>
    <p class="notice">Saved</p>
  </body>
</html>`

    const workspace = addPlaygroundFile(createPlaygroundWorkspace(), null, 'index.html', content)
    const update = await createPlaygroundAnalyzer().analyze(workspace)

    if (update.kind !== 'updated') {
      throw new Error('Expected updated analysis')
    }

    const target = presentPlaygroundCascade(update.result).find(({ label }) => label === 'p.notice')
    const declarations = target?.properties.find(({ name }) => name === 'width')?.declarations

    expect(declarations).toEqual([
      expect.objectContaining({
        value: '20px',
        kind: 'leading',
        reason: 'Highest priority',
      }),
      expect.objectContaining({
        value: '99px',
        kind: 'neutral',
        reason: 'Inactive stylesheet',
      }),
    ])
  })

  it('preserves established declaration priority within an authored document', async () => {
    const { targets } = await presentEmbedded(
      '<p class="notice">Saved</p>',
      'p { width: 10px; } .notice { width: 20px; }',
    )

    const target = targets.find(({ label }) => label === 'p.notice')
    const property = target?.properties.find(({ name }) => name === 'width')

    expect(property).toBeDefined()
    expect(property?.status).toBe('Established priority')
    expect(property?.explanation).toContain('width: 20px')

    expect(property?.declarations).toEqual([
      expect.objectContaining({
        selector: '.notice',
        property: 'width',
        value: '20px',
        specificity: '0,1,0',
        important: false,
        reason: 'Highest priority',
        kind: 'leading',
      }),
      expect.objectContaining({
        selector: 'p',
        property: 'width',
        value: '10px',
        specificity: '0,0,1',
        important: false,
        reason: 'Lower specificity',
        kind: 'lower',
      }),
    ])
  })

  it('preserves importance and the reason for overriding a declaration', async () => {
    const { targets } = await presentEmbedded(
      '<p id="status">Saved</p>',
      '#status { width: 20px; } p { width: 10px !important; }',
    )

    const property = targets
      .find(({ label }) => label === 'p#status')
      ?.properties.find(({ name }) => name === 'width')

    expect(property?.declarations).toEqual([
      expect.objectContaining({
        value: '10px',
        important: true,
        reason: 'Highest priority',
        kind: 'leading',
      }),
      expect.objectContaining({
        value: '20px',
        important: false,
        reason: 'Overridden by !important',
        kind: 'lower',
      }),
    ])
  })

  it('presents the authored color inheritance trail', async () => {
    const { targets } = await presentEmbedded(
      '<article><p>Saved</p></article>',
      'article { color: green; }',
    )

    const property = targets
      .find(({ label }) => label === 'p')
      ?.properties.find(({ name }) => name === 'color')

    expect(property?.explanation).toContain('on <p>')
    expect(property?.explanation).toContain('inherits from its parent <article>')

    expect(property?.declarations).toEqual([
      expect.objectContaining({
        selector: 'article',
        value: 'green',
        reason: 'Inherited from article',
        kind: 'leading',
      }),
    ])
  })

  it('stops at explicit initial color and preserves the parent declaration separately', async () => {
    const { targets } = await presentEmbedded(
      '<article><p>Saved</p></article>',
      'article { color: green; } p { color: initial; }',
    )

    const property = targets
      .find(({ label }) => label === 'p')
      ?.properties.find(({ name }) => name === 'color')

    expect(property?.summary).toBe('This declaration requests the initial color.')
    expect(property?.explanation).toContain('instead of inheriting from its parent')

    expect(property?.declarations).toEqual([
      expect.objectContaining({
        selector: 'p',
        value: 'initial',
        reason: 'Initial color',
        kind: 'leading',
      }),
    ])

    const parentColor = targets
      .find(({ label }) => label === 'article')
      ?.properties.find(({ name }) => name === 'color')

    expect(parentColor?.declarations).toEqual([
      expect.objectContaining({
        selector: 'article',
        value: 'green',
        kind: 'leading',
      }),
    ])
  })

  it('preserves conditional evidence without assigning established priority', async () => {
    const { targets } = await presentEmbedded(
      '<p>Saved</p>',
      'p { width: 10px; } p:hover { width: 20px; }',
    )

    const property = targets
      .find(({ label }) => label === 'p')
      ?.properties.find(({ name }) => name === 'width')

    expect(property?.declarations).toEqual([
      expect.objectContaining({
        value: '10px',
        reason: 'Base declaration',
        kind: 'neutral',
      }),
      expect.objectContaining({
        value: '20px',
        reason: 'Conditional',
        kind: 'neutral',
      }),
    ])
  })

  it('preserves authored target hierarchy and original source ranges', async () => {
    const { content, targets } = await presentEmbedded(
      '<article><p class="notice">Saved</p></article>',
      '.notice { width: 20px; }',
    )

    const article = targets.find(({ label }) => label === 'article')
    const paragraph = targets.find(({ label }) => label === 'p.notice')

    if (!article || !paragraph?.source) {
      throw new Error('Expected authored article and paragraph targets')
    }

    expect(paragraph.parentId).toBe(article.id)
    expect(paragraph.source.documentUri).toBe('playground:///index.html')

    expect(content.slice(paragraph.source.start, paragraph.source.end)).toBe('<p class="notice">')

    const declaration = paragraph.properties.find(({ name }) => name === 'width')?.declarations[0]

    if (!declaration?.source) {
      throw new Error('Expected authored declaration source')
    }

    expect(declaration.source.documentUri).toBe('playground:///index.html')

    expect(content.slice(declaration.source.start, declaration.source.end)).toContain('width: 20px')

    expect(declaration.contextualTargetId).toBe(paragraph.id)
    expect(declaration.id).toMatch(/.+/)
  })
})

async function presentScopedComponents(firstStyles: string, secondStyles: string) {
  const first = `<template>
  <article class="card first">First</article>
</template>

<style scoped>
${firstStyles}
</style>`

  const second = `<template>
  <article class="card second">Second</article>
</template>

<style scoped>
${secondStyles}
</style>`

  let workspace = createPlaygroundWorkspace()

  workspace = addPlaygroundFile(workspace, null, 'First.vue', first)

  workspace = addPlaygroundFile(workspace, null, 'Second.vue', second)

  const update = await createPlaygroundAnalyzer().analyze(workspace)

  if (update.kind !== 'updated') {
    throw new Error('Expected updated playground analysis')
  }

  return {
    project: update.result,
    targets: presentPlaygroundCascade(update.result),
    first,
    second,
  }
}

describe('Component cascade presentation', () => {
  it('keeps ordinary scoped declarations within their owning component', async () => {
    const { targets } = await presentScopedComponents(
      '.card { width: 10px; }',
      '.card { width: 20px; }',
    )

    const first = targets.find(({ label }) => label === 'article.card.first')

    const second = targets.find(({ label }) => label === 'article.card.second')

    expect(first?.properties.find(({ name }) => name === 'width')?.declarations).toEqual([
      expect.objectContaining({
        value: '10px',
        source: expect.objectContaining({
          documentUri: 'playground:///First.vue',
        }),
      }),
    ])

    expect(second?.properties.find(({ name }) => name === 'width')?.declarations).toEqual([
      expect.objectContaining({
        value: '20px',
        source: expect.objectContaining({
          documentUri: 'playground:///Second.vue',
        }),
      }),
    ])
  })

  it('excludes properties declared only in an unrelated scoped component', async () => {
    const { targets } = await presentScopedComponents(
      '.card { width: 10px; }',
      '.card { height: 20px; }',
    )

    const first = targets.find(({ label }) => label === 'article.card.first')

    const second = targets.find(({ label }) => label === 'article.card.second')

    expect(first?.properties.map(({ name }) => name)).toEqual(['width'])

    expect(second?.properties.map(({ name }) => name)).toEqual(['height'])
  })

  it('preserves original scoped declaration source ranges', async () => {
    const { targets, first, second } = await presentScopedComponents(
      '.card { width: 10px; }',
      '.card { width: 20px; }',
    )

    const cases = [
      {
        label: 'article.card.first',
        uri: 'playground:///First.vue',
        content: first,
        value: '10px',
      },
      {
        label: 'article.card.second',
        uri: 'playground:///Second.vue',
        content: second,
        value: '20px',
      },
    ]

    for (const { label, uri, content, value } of cases) {
      const declaration = targets
        .find((target) => target.label === label)
        ?.properties.find(({ name }) => name === 'width')?.declarations[0]

      if (!declaration?.source) {
        throw new Error('Expected scoped declaration source')
      }

      expect(declaration.source.documentUri).toBe(uri)
      expect(declaration.value).toBe(value)

      expect(content.slice(declaration.source.start, declaration.source.end)).toContain(
        `width: ${value}`,
      )
    }
  })

  it('detects a deep boundary without applying it to an unrelated Vue component', async () => {
    const { project, targets } = await presentScopedComponents(
      ':deep(.card) { width: 10px; }',
      '.card { width: 20px; }',
    )

    expect(
      project.componentStyleBoundaries.some(({ findings }) =>
        findings.boundaries.some(
          ({ kind, location }) => kind === 'deep' && location.uri === 'playground:///First.vue',
        ),
      ),
    ).toBe(true)

    const property = targets
      .find(({ label }) => label === 'article.card.second')
      ?.properties.find(({ name }) => name === 'width')

    expect(property?.status).toBe('Provisional')
    expect(property?.explanation).toContain('runtime stylesheet order is unavailable')

    expect(property?.declarations).toEqual([
      expect.objectContaining({
        selector: '.card',
        value: '20px',
        kind: 'neutral',
        source: expect.objectContaining({
          documentUri: 'playground:///Second.vue',
        }),
      }),
    ])
  })
})

describe('Automatic cascade target selection', () => {
  it('returns no selection when there are no targets', () => {
    expect(selectPlaygroundCascadeTarget([], null)).toBeNull()
    expect(selectPlaygroundCascadeTarget([], 'removed')).toBeNull()
  })

  it('preserves an existing selection despite stronger competing evidence', async () => {
    const { targets } = await presentEmbedded(
      '<p class="plain">Plain</p><p class="competing">Competing</p>',
      'p { width: 10px; } .competing { width: 20px; }',
    )

    const plain = targets.find(({ label }) => label === 'p.plain')

    if (!plain) {
      throw new Error('Expected plain target')
    }

    expect(selectPlaygroundCascadeTarget(targets, plain.id)).toBe(plain.id)
  })

  it('replaces an obsolete selection with the strongest available target', async () => {
    const { targets } = await presentEmbedded(
      '<p class="plain">Plain</p><p class="competing">Competing</p>',
      'p { width: 10px; } .competing { width: 20px; }',
    )

    const competing = targets.find(({ label }) => label === 'p.competing')

    if (!competing) {
      throw new Error('Expected competing target')
    }

    expect(selectPlaygroundCascadeTarget(targets, 'removed')).toBe(competing.id)
  })

  it('prioritizes conditional evidence over ordinary declarations', async () => {
    const { targets } = await presentEmbedded(
      '<p class="plain">Plain</p><p class="conditional">Conditional</p>',
      `
        .plain { width: 10px; }
        .conditional:hover { width: 20px; }
      `,
    )

    const conditional = targets.find(({ label }) => label === 'p.conditional')

    if (!conditional) {
      throw new Error('Expected conditional target')
    }

    expect(selectPlaygroundCascadeTarget(targets, null)).toBe(conditional.id)
  })

  it('prioritizes inherited evidence over ordinary declarations', async () => {
    const { targets } = await presentEmbedded(
      '<article><p>Inherited</p></article>',
      'article { color: green; }',
    )

    const paragraph = targets.find(({ label }) => label === 'p')

    if (!paragraph) {
      throw new Error('Expected inherited target')
    }

    expect(selectPlaygroundCascadeTarget(targets, null)).toBe(paragraph.id)
  })

  it('prefers more competing properties over fewer competing properties', async () => {
    const { targets } = await presentEmbedded(
      '<p class="first">First</p><p class="second">Second</p>',
      `
        p { width: 10px; }
        .first { width: 20px; }
        .second { width: 30px; height: 20px; }
        p.second { height: 30px; }
      `,
    )

    const second = targets.find(({ label }) => label === 'p.second')

    if (!second) {
      throw new Error('Expected second target')
    }

    expect(selectPlaygroundCascadeTarget(targets, null)).toBe(second.id)
  })

  it('preserves traversal order when evidence scores are equal', async () => {
    const { targets } = await presentEmbedded(
      '<p class="first">First</p><p class="second">Second</p>',
      'p { width: 10px; }',
    )

    const first = targets.find(({ label }) => label === 'p.first')

    if (!first) {
      throw new Error('Expected first target')
    }

    expect(selectPlaygroundCascadeTarget(targets, null)).toBe(first.id)
  })

  it('prefers an authored target when no declaration evidence exists', async () => {
    const { targets } = await presentEmbedded('<p>Plain</p>', '')

    const authored = targets.find(({ source }) => source)

    if (!authored) {
      throw new Error('Expected authored target')
    }

    expect(selectPlaygroundCascadeTarget(targets, null)).toBe(authored.id)
  })

  it('falls back to the first implicit target when no authored target exists', () => {
    const targets = [
      {
        id: 'implicit-html',
        label: 'html',
        properties: [],
      },
      {
        id: 'implicit-body',
        label: 'body',
        parentId: 'implicit-html',
        properties: [],
      },
    ]

    expect(selectPlaygroundCascadeTarget(targets, null)).toBe('implicit-html')
  })
})
