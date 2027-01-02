import { getContextualCustomPropertyRegistrationEvidence } from '@deansu/core'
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

const registration = `@property --spacing {
  syntax: "<length>";
  inherits: false;
  initial-value: 16px;
}`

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

  return {
    entry,
    project,
    evidence: getContextualCustomPropertyRegistrationEvidence(
      entry.association,
      '--spacing',
      profile,
    ),
  }
}

function html(styles: string, additionalHead = '') {
  return addPlaygroundFile(
    createPlaygroundWorkspace(),
    null,
    'index.html',
    `<!doctype html>
<html>
<head>
${additionalHead}
<style>
${styles}
article { color: black; }
.card { color: red; padding: var(--spacing); }
</style>
</head>
<body><article class="card">Card</article></body>
</html>`,
  )
}

describe('Contextual registration activation', () => {
  it('establishes ordinary declaration priority alongside a registration', async () => {
    const { entry, project, evidence } = await analyzeArticle(html(registration))

    expect(entry.association.order.status).toBe('complete')

    const { ranking } = inspectPlaygroundContextualProperty(project, entry, 'color')

    expect(ranking.status).toBe('established')
    expect(ranking.leading?.declaration.value.trim()).toBe('red')

    expect(evidence).toMatchObject({
      status: 'registered',
      interpretation: {
        inherits: false,
        initialValue: {
          kind: 'authored-literal',
          value: '16px',
        },
      },
    })
  })

  it('retains a registration candidate without an explicit profile', async () => {
    const { entry } = await analyzeArticle(html(registration))

    expect(
      getContextualCustomPropertyRegistrationEvidence(entry.association, '--spacing').status,
    ).toBe('candidate')
  })

  it('preserves conditional stylesheet activation', async () => {
    const { evidence } = await analyzeArticle(
      html('', `<style media="(min-width: 800px)">${registration}</style>`),
    )

    expect(evidence.status).toBe('candidate')
  })

  it('does not assume nested registration applicability', async () => {
    const { entry, evidence } = await analyzeArticle(
      html(`@media (min-width: 800px) { ${registration} }`),
    )

    expect(entry.association.order.status).toBe('complete')
    expect(evidence.status).toBe('candidate')
  })

  it('preserves competing registration occurrences', async () => {
    const { evidence } = await analyzeArticle(
      html(`${registration}
@property --spacing {
  syntax: "*";
  inherits: true;
}`),
    )

    expect(evidence.status).toBe('candidate')
    expect(evidence.candidates).toHaveLength(2)
  })

  it('does not establish registration precedence with missing stylesheets', async () => {
    const { evidence } = await analyzeArticle(
      html(registration, '<link rel="stylesheet" href="./missing.css">'),
    )

    expect(evidence.status).toBe('candidate')
  })

  it('keeps unsupported registration syntax separate from ordinary priority', async () => {
    const { project, entry, evidence } = await analyzeArticle(
      html(
        '@property --spacing { syntax: "<length> | <percentage>"; inherits: false; initial-value: 16px; }',
      ),
    )

    expect(evidence.status).toBe('candidate')

    const { ranking } = inspectPlaygroundContextualProperty(project, entry, 'color')

    expect(ranking.status).toBe('established')
    expect(ranking.leading?.declaration.value.trim()).toBe('red')
  })

  it('establishes a registration under the retained React stylesheet profile', async () => {
    let workspace = await loadPlaygroundExample('react')

    const file = getPlaygroundFiles(workspace).find(({ uri }) => uri.endsWith('/styles/tokens.css'))

    if (!file) {
      throw new Error('Expected existing Card token stylesheet')
    }

    workspace = updatePlaygroundFile(workspace, file.id, `${registration}\n${file.content}`)

    const { evidence } = await analyzeArticle(workspace, {
      moduleStylesheetProfile: 'retained-static-imports',
    })

    expect(evidence).toMatchObject({
      status: 'registered',
      candidate: {
        registration: {
          location: { uri: file.uri },
        },
      },
    })
  })
})
