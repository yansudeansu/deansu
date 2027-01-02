import {
  getContextualCustomPropertyRegistrationEvidence,
  substituteContextualPropertyValue,
} from '@deansu/core'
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
  type PlaygroundWorkspace,
} from '../src/playground/workspace.js'

const profile = {
  registrationProfile: 'authored-stylesheets-only',
} as const

async function analyzeArticle(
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

  return { project, entry }
}

describe('Authored custom property registration profile', () => {
  it('does not assume unregistered semantics without a profile', async () => {
    const { entry } = await analyzeArticle(await loadPlaygroundExample('html'))

    expect(
      getContextualCustomPropertyRegistrationEvidence(entry.association, '--card-spacing'),
    ).toMatchObject({
      status: 'unavailable',
      reason: 'profile-unavailable',
    })
  })

  it('automatically substitutes the actual HTML Card spacing token', async () => {
    const { project, entry } = await analyzeArticle(await loadPlaygroundExample('html'))

    const { ranking } = inspectPlaygroundContextualProperty(project, entry, 'padding')

    const result = substituteContextualPropertyValue(
      entry.target,
      entry.association,
      ranking,
      project,
      profile,
    )

    expect(result).toMatchObject({
      status: 'substituted',
      value: '1rem',
      references: [
        {
          status: 'substituted',
          source: 'definition',
          value: '1rem',
          registration: {
            name: '--card-spacing',
            status: 'unregistered',
            source: 'authored-stylesheets-only',
          },
        },
      ],
    })
  })

  it('establishes registration absence under the retained React profile', async () => {
    const { entry } = await analyzeArticle(await loadPlaygroundExample('react'), {
      moduleStylesheetProfile: 'retained-static-imports',
    })

    expect(
      getContextualCustomPropertyRegistrationEvidence(entry.association, '--card-spacing', profile),
    ).toMatchObject({
      status: 'unregistered',
      source: 'authored-stylesheets-only',
    })
  })

  it.each(['vue', 'angular', 'svelte'] as const)(
    'preserves incomplete stylesheet coverage in %s',
    async (framework) => {
      const { entry } = await analyzeArticle(await loadPlaygroundExample(framework))

      expect(
        getContextualCustomPropertyRegistrationEvidence(
          entry.association,
          '--card-spacing',
          profile,
        ),
      ).toMatchObject({
        status: 'unavailable',
        reason: 'stylesheet-coverage-incomplete',
      })
    },
  )

  it('does not establish absence when a stylesheet is missing', async () => {
    const workspace = addPlaygroundFile(
      createPlaygroundWorkspace(),
      null,
      'index.html',
      `<!doctype html>
<html>
<head>
<link rel="stylesheet" href="./missing.css">
<style>.card { padding: var(--card-spacing); }</style>
</head>
<body><article class="card">Card</article></body>
</html>`,
    )

    const { entry } = await analyzeArticle(workspace)

    expect(
      getContextualCustomPropertyRegistrationEvidence(entry.association, '--card-spacing', profile),
    ).toMatchObject({
      status: 'unavailable',
      reason: 'stylesheet-coverage-incomplete',
    })
  })

  it('establishes a supported registration and retains original evidence', async () => {
    const workspace = addPlaygroundFile(
      createPlaygroundWorkspace(),
      null,
      'index.html',
      `<!doctype html>
<html>
<head><style>
@property --card-spacing {
  syntax: "<length>";
  inherits: false;
  initial-value: 16px;
}
.card { padding: var(--card-spacing); }
</style></head>
<body><article class="card">Card</article></body>
</html>`,
    )

    const { entry } = await analyzeArticle(workspace)

    const result = getContextualCustomPropertyRegistrationEvidence(
      entry.association,
      '--card-spacing',
      profile,
    )

    expect(result).toMatchObject({
      status: 'registered',
      source: 'authored-stylesheets-only',
      interpretation: {
        status: 'supported',
        syntax: '<length>',
        inherits: false,
        initialValue: {
          kind: 'authored-literal',
          value: '16px',
        },
      },
      candidates: [
        {
          registration: {
            name: '--card-spacing',
            location: {
              uri: 'playground:///index.html',
            },
            descriptors: expect.arrayContaining([
              expect.objectContaining({
                name: 'inherits',
                value: 'false',
              }),
            ]),
          },
        },
      ],
    })

    expect(
      getContextualCustomPropertyRegistrationEvidence(entry.association, '--CARD-spacing', profile)
        .candidates,
    ).toHaveLength(0)

    expect(
      getContextualCustomPropertyRegistrationEvidence(entry.association, '--card-spacing', {
        unregisteredCustomProperties: ['--card-spacing'],
      }).status,
    ).toBe('candidate')
  })
})
