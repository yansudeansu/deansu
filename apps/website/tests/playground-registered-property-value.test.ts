import { substituteContextualPropertyValue } from '@deansu/core'
import { describe, expect, it } from 'vitest'
import { createPlaygroundAnalyzer } from '../src/playground/analysis.js'
import {
  collectPlaygroundContextualTargets,
  inspectPlaygroundContextualProperty,
} from '../src/playground/contextual-cascade.js'
import { loadPlaygroundExample } from '../src/playground/examples.js'
import {
  addPlaygroundFile,
  createPlaygroundWorkspace,
  getPlaygroundFiles,
  updatePlaygroundFile,
  type PlaygroundWorkspace,
} from '../src/playground/workspace.js'

const profile = {
  registrationProfile: 'authored-stylesheets-only',
} as const

function registration(inherits: boolean): string {
  return `@property --spacing {
  syntax: "<length>";
  inherits: ${inherits};
  initial-value: 16px;
}`
}

function html(css: string, consumer = 'var(--spacing, 4px)'): PlaygroundWorkspace {
  return addPlaygroundFile(
    createPlaygroundWorkspace(),
    null,
    'index.html',
    `<!doctype html>
<html>
<head><style>
${css}
.card { padding: ${consumer}; }
</style></head>
<body><article class="card">Card</article></body>
</html>`,
  )
}

async function resolve(
  workspace: PlaygroundWorkspace,
  options: Parameters<typeof createPlaygroundAnalyzer>[0] = {},
) {
  const update = await createPlaygroundAnalyzer(options).analyze(workspace)

  if (update.kind !== 'updated') {
    throw new Error('Expected completed analysis')
  }

  const project = update.result
  const entry = collectPlaygroundContextualTargets(project).find(
    ({ target }) => target.element.tagName === 'article',
  )

  if (!entry) {
    throw new Error('Expected authored article')
  }

  const { ranking } = inspectPlaygroundContextualProperty(project, entry, 'padding')

  return substituteContextualPropertyValue(
    entry.target,
    entry.association,
    ranking,
    project,
    profile,
  )
}

describe('Registered custom property value substitution', () => {
  it('uses the registration initial value instead of default inheritance', async () => {
    const result = await resolve(html(`${registration(false)} :root { --spacing: 40px; }`))

    expect(result).toMatchObject({
      status: 'substituted',
      value: '16px',
      references: [
        {
          status: 'substituted',
          source: 'registration-initial',
          value: '16px',
          registration: {
            status: 'registered',
            interpretation: {
              inherits: false,
              initialValue: {
                kind: 'authored-literal',
                value: '16px',
              },
            },
          },
        },
      ],
    })

    expect(result.references[0]?.trace).toHaveLength(1)
    expect(result.references[0]?.trace[0]?.reason).toBe('registration-initial')
  })

  it('inherits a registered definition when inheritance is enabled', async () => {
    const result = await resolve(html(`${registration(true)} :root { --spacing: 40px; }`))

    expect(result).toMatchObject({
      status: 'substituted',
      value: '40px',
      references: [
        {
          source: 'definition',
          value: '40px',
        },
      ],
    })

    expect(result.references[0]?.trace.at(-1)?.target.element.tagName).toBe('html')
    expect(result.references[0]?.trace.every((step) => step.pathEvidence === 'established')).toBe(
      true,
    )
  })

  it('preserves a supported local definition', async () => {
    expect(await resolve(html(`${registration(false)} .card { --spacing: 24px; }`))).toMatchObject({
      status: 'substituted',
      value: '24px',
      references: [{ source: 'definition' }],
    })
  })

  it('honors explicit inheritance for a non-inherited registration', async () => {
    expect(
      await resolve(
        html(`${registration(false)}
body { --spacing: 32px; }
.card { --spacing: inherit; }`),
      ),
    ).toMatchObject({
      status: 'substituted',
      value: '32px',
      references: [{ source: 'definition' }],
    })
  })

  it.each([
    ['initial', false, '16px'],
    ['initial', true, '16px'],
    ['unset', false, '16px'],
    ['unset', true, '40px'],
  ] as const)('interprets %s with inherits: %s', async (keyword, inherits, expected) => {
    expect(
      await resolve(
        html(`${registration(inherits)}
:root { --spacing: 40px; }
.card { --spacing: ${keyword}; }`),
      ),
    ).toMatchObject({
      status: 'substituted',
      value: expected,
    })
  })

  it('uses the registered initial value at the document root', async () => {
    const result = await resolve(html(registration(true)))

    expect(result).toMatchObject({
      status: 'substituted',
      value: '16px',
      references: [{ source: 'registration-initial' }],
    })

    expect(result.references[0]?.trace.at(-1)?.reason).toBe('document-root-initial')
  })

  it('uses a fallback for a universal guaranteed-invalid initial value', async () => {
    expect(
      await resolve(html('@property --spacing { syntax: "*"; inherits: false; }')),
    ).toMatchObject({
      status: 'substituted',
      value: '4px',
      references: [{ source: 'fallback' }],
    })
  })

  it('preserves a missing fallback for a guaranteed-invalid initial value', async () => {
    expect(
      await resolve(
        html('@property --spacing { syntax: "*"; inherits: false; }', 'var(--spacing)'),
      ),
    ).toMatchObject({
      status: 'unresolved',
      reason: 'reference-unresolved',
      references: [
        {
          status: 'unresolved',
          reason: 'missing-definition-and-fallback',
        },
      ],
    })
  })

  it('does not replace unsupported typed definitions with the initial value', async () => {
    expect(await resolve(html(`${registration(false)} .card { --spacing: 1rem; }`))).toMatchObject({
      status: 'unresolved',
      reason: 'reference-unresolved',
      references: [
        {
          status: 'unresolved',
          reason: 'unsupported-definition-value',
        },
      ],
    })
  })

  it('does not use an initial value to bypass conditional priority', async () => {
    expect(
      await resolve(
        html(`${registration(false)}
@media (min-width: 800px) {
  .card { --spacing: 32px; }
}`),
      ),
    ).toMatchObject({
      status: 'unresolved',
      reason: 'reference-unresolved',
      references: [
        {
          status: 'unresolved',
          reason: 'definition-unresolved',
        },
      ],
    })
  })

  it('preserves unsupported registration semantics', async () => {
    expect(
      await resolve(
        html(
          '@property --spacing { syntax: "<length> | <percentage>"; inherits: false; initial-value: 16px; }',
        ),
      ),
    ).toMatchObject({
      status: 'unresolved',
      references: [
        {
          status: 'unresolved',
          reason: 'registration-unavailable',
        },
      ],
    })
  })

  it('resolves a non-inherited React registration without runtime ancestry', async () => {
    let workspace = await loadPlaygroundExample('react')

    const file = getPlaygroundFiles(workspace).find(({ uri }) =>
      uri.endsWith('/src/components/card.css'),
    )

    if (!file) {
      throw new Error('Expected existing component stylesheet')
    }

    workspace = updatePlaygroundFile(
      workspace,
      file.id,
      `${file.content}
${registration(false)}
article.card { padding: var(--spacing); }`,
    )

    expect(
      await resolve(workspace, {
        moduleStylesheetProfile: 'retained-static-imports',
      }),
    ).toMatchObject({
      status: 'substituted',
      value: '16px',
      references: [{ source: 'registration-initial' }],
    })
  })
})
