import {
  getContextualCustomPropertyRegistrationEvidence,
  interpretCustomPropertyRegistrationDescriptors,
} from '@deansu/core'
import { describe, expect, it } from 'vitest'
import { createPlaygroundAnalyzer } from '../src/playground/analysis.js'
import { collectPlaygroundContextualTargets } from '../src/playground/contextual-cascade.js'
import { addPlaygroundFile, createPlaygroundWorkspace } from '../src/playground/workspace.js'

async function interpret(css: string) {
  const workspace = addPlaygroundFile(
    createPlaygroundWorkspace(),
    null,
    'index.html',
    `<!doctype html>
<html>
<head><style>
${css}
.card { padding: var(--spacing); }
</style></head>
<body><article class="card">Card</article></body>
</html>`,
  )

  const update = await createPlaygroundAnalyzer().analyze(workspace)

  if (update.kind !== 'updated') {
    throw new Error('Expected completed analysis')
  }

  const entry = collectPlaygroundContextualTargets(update.result).find(
    ({ target }) => target.element.tagName === 'article',
  )

  if (!entry) {
    throw new Error('Expected authored article')
  }

  const evidence = getContextualCustomPropertyRegistrationEvidence(entry.association, '--spacing')

  const candidate = evidence.candidates[0]

  if (!candidate) {
    throw new Error('Expected authored registration')
  }

  return interpretCustomPropertyRegistrationDescriptors(candidate.registration)
}

describe('Authored registration descriptor interpretation', () => {
  it('interprets a non-inherited absolute length registration', async () => {
    const result = await interpret(
      '@property --spacing { syntax: "<length>"; inherits: false; initial-value: 16px; }',
    )

    expect(result).toMatchObject({
      status: 'supported',
      syntax: '<length>',
      inherits: false,
      initialValue: {
        kind: 'authored-literal',
        value: '16px',
        descriptor: {
          name: 'initial-value',
          location: { uri: 'playground:///index.html' },
        },
      },
      registration: {
        placement: 'stylesheet-root',
        descriptorBlockComplete: true,
      },
    })
  })

  it('interprets universal syntax without an authored initial value', async () => {
    expect(await interpret('@property --spacing { syntax: "*"; inherits: true; }')).toMatchObject({
      status: 'supported',
      syntax: '*',
      inherits: true,
      initialValue: { kind: 'guaranteed-invalid' },
    })
  })

  it.each([
    ['<number>', '0.5'],
    ['<color>', '#2457a6'],
    ['*', '1rem'],
  ] as const)('interprets a supported %s initial value', async (syntax, value) => {
    expect(
      await interpret(
        `@property --spacing { syntax: "${syntax}"; inherits: true; initial-value: ${value}; }`,
      ),
    ).toMatchObject({
      status: 'supported',
      syntax,
      inherits: true,
      initialValue: {
        kind: 'authored-literal',
        value,
      },
    })
  })

  it('preserves unsupported computationally dependent typed values', async () => {
    expect(
      await interpret(
        '@property --spacing { syntax: "<length>"; inherits: false; initial-value: 1rem; }',
      ),
    ).toMatchObject({
      status: 'unsupported',
      reason: 'initial-value-unsupported',
    })
  })

  it('requires a supported initial value for non-universal syntax', async () => {
    expect(
      await interpret('@property --spacing { syntax: "<length>"; inherits: false; }'),
    ).toMatchObject({
      status: 'unsupported',
      reason: 'initial-value-required',
    })
  })

  it('preserves nested registration placement', async () => {
    expect(
      await interpret(
        '@media (min-width: 800px) { @property --spacing { syntax: "*"; inherits: true; } }',
      ),
    ).toMatchObject({
      status: 'unsupported',
      reason: 'nested-registration',
      registration: {
        placement: 'nested',
      },
    })
  })

  it('does not silently interpret duplicate descriptors', async () => {
    expect(
      await interpret('@property --spacing { syntax: "*"; inherits: false; inherits: true; }'),
    ).toMatchObject({
      status: 'unsupported',
      reason: 'descriptor-set-unsupported',
    })
  })

  it('preserves important descriptor evidence', async () => {
    expect(
      await interpret('@property --spacing { syntax: "*"; inherits: false !important; }'),
    ).toMatchObject({
      status: 'unsupported',
      reason: 'descriptor-set-unsupported',
      registration: {
        descriptors: expect.arrayContaining([
          expect.objectContaining({
            name: 'inherits',
            important: true,
          }),
        ]),
      },
    })
  })

  it('does not guess at unsupported syntax grammars', async () => {
    expect(
      await interpret(
        '@property --spacing { syntax: "<length> | <percentage>"; inherits: false; initial-value: 16px; }',
      ),
    ).toMatchObject({
      status: 'unsupported',
      reason: 'syntax-unsupported',
    })
  })
})
