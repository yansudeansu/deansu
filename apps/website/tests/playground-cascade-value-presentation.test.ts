import { describe, expect, it } from 'vitest'
import { createPlaygroundAnalyzer } from '../src/playground/analysis.js'
import {
  focusPlaygroundCascade,
  presentPlaygroundCascade,
} from '../src/playground/cascade-presentation.js'
import { loadPlaygroundExample } from '../src/playground/examples.js'
import {
  addPlaygroundFile,
  createPlaygroundWorkspace,
  type PlaygroundWorkspace,
} from '../src/playground/workspace.js'

async function present(
  workspace: PlaygroundWorkspace,
  options: Parameters<typeof createPlaygroundAnalyzer>[0] = {},
) {
  const update = await createPlaygroundAnalyzer(options).analyze(workspace)

  if (update.kind !== 'updated') {
    throw new Error('Expected completed analysis')
  }

  return presentPlaygroundCascade(update.result)
}

describe('Playground substituted value presentation', () => {
  it('presents the actual Card spacing and its original definition', async () => {
    const targets = await present(await loadPlaygroundExample('html'))

    const padding = targets
      .find(({ label }) => label === 'article.card')
      ?.properties.find(({ name }) => name === 'padding')

    expect(padding?.valueResolution).toMatchObject({
      value: '1rem',
      origins: [
        {
          name: '--card-spacing',
          label: 'Inherited definition',
          value: '1rem',
          source: {
            documentUri: 'playground:///styles/tokens.css',
          },
        },
      ],
    })

    expect(padding?.declarations).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          kind: 'leading',
          value: 'var(--card-spacing)',
        }),
        expect.objectContaining({
          kind: 'lower',
          value: '0',
        }),
      ]),
    )

    const focused = focusPlaygroundCascade(targets, 'playground:///styles/tokens.css')

    expect(
      focused
        .find(({ label }) => label === 'article.card')
        ?.properties.some(({ name }) => name === 'padding'),
    ).toBe(true)
  })

  it('presents card-status color without a contradictory unresolved-value message', async () => {
    const targets = await present(await loadPlaygroundExample('html'))

    const color = targets
      .find(({ label }) => label === 'span.card-status')
      ?.properties.find(({ name }) => name === 'color')

    expect(color?.valueResolution?.value).toBe('#2457a6')
    expect(color?.summary).toBeUndefined()
    expect([color?.explanation, ...(color?.details ?? [])].join(' ')).not.toContain(
      'cannot be resolved',
    )
  })

  it('presents registered initial values with exact descriptor navigation', async () => {
    const content = `<!doctype html>
<html>
<head><style>
@property --spacing {
  syntax: "<length>";
  inherits: false;
  initial-value: 16px;
}
.card { padding: var(--spacing); }
</style></head>
<body><article class="card">Card</article></body>
</html>`

    const targets = await present(
      addPlaygroundFile(createPlaygroundWorkspace(), null, 'index.html', content),
    )

    expect(
      targets
        .find(({ label }) => label === 'article.card')
        ?.properties.find(({ name }) => name === 'padding')?.valueResolution,
    ).toMatchObject({
      value: '16px',
      origins: [
        {
          name: '--spacing',
          label: 'Registered initial value',
          source: {
            documentUri: 'playground:///index.html',
            start: content.indexOf('initial-value: 16px'),
          },
        },
      ],
    })
  })

  it('does not present a guessed value for unresolved React root inheritance', async () => {
    const targets = await present(await loadPlaygroundExample('react'), {
      moduleStylesheetProfile: 'retained-static-imports',
    })

    const padding = targets
      .find(({ label }) => label === 'article.card')
      ?.properties.find(({ name }) => name === 'padding')

    expect(padding).toBeDefined()
    expect(padding?.valueResolution).toBeUndefined()
    expect(padding?.status).toBe('Established priority')
  })
})
