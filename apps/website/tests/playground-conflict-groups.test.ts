import { describe, expect, it } from 'vitest'
import { createPlaygroundAnalysis } from '../src/playground/analysis.js'
import { groupPlaygroundConflicts } from '../src/playground/conflict-groups.js'

async function analyze(html: string, css: string) {
  const update = await createPlaygroundAnalysis().analyze({ html, css })

  if (update.kind !== 'completed') {
    throw new Error('Expected completed playground analysis')
  }

  return update.result.findings.potentialStyleConflicts
}

describe('Playground conflict groups', () => {
  it('returns no groups without conflicts', () => {
    expect(groupPlaygroundConflicts([])).toEqual([])
  })

  it('groups related declarations without duplicating candidates', async () => {
    const conflicts = await analyze(
      '<button class="button primary">Save</button>',
      `
        .button { background-color: gray; }
        .button.primary { background-color: blue; }
        .button.primary:hover { background-color: navy; }
      `,
    )

    expect(conflicts).toHaveLength(3)

    const groups = groupPlaygroundConflicts(conflicts)

    expect(groups).toHaveLength(1)
    expect(groups[0]?.properties).toEqual(['background-color'])
    expect(groups[0]?.candidates).toHaveLength(3)
    expect(groups[0]?.conflicts).toHaveLength(3)

    expect(groups[0]?.candidates.map(({ selector }) => selector.text)).toEqual([
      '.button',
      '.button.primary',
      '.button.primary:hover',
    ])

    expect(groups[0]?.conflicts).toEqual(expect.arrayContaining([...conflicts]))
  })

  it('keeps independent groups with the same property separate', async () => {
    const conflicts = await analyze(
      `
        <button class="button primary">Save</button>
        <p class="notification success">Saved</p>
      `,
      `
        .button { color: white; }
        .button.primary { color: blue; }
        .notification { color: black; }
        .notification.success { color: green; }
      `,
    )

    const groups = groupPlaygroundConflicts(conflicts)

    expect(groups).toHaveLength(2)

    expect(groups.map((group) => group.candidates.map(({ selector }) => selector.text))).toEqual([
      ['.button', '.button.primary'],
      ['.notification', '.notification.success'],
    ])
  })

  it('keeps different properties separate', async () => {
    const conflicts = await analyze(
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

    const groups = groupPlaygroundConflicts(conflicts)

    expect(groups).toHaveLength(2)
    expect(groups.map((group) => group.properties)).toEqual([['color'], ['background-color']])
  })

  it('preserves shorthand and longhand overlap', async () => {
    const conflicts = await analyze(
      '<button class="button">Save</button>',
      `
        .button {
          font: inherit;
          font-weight: 600;
        }
      `,
    )

    const groups = groupPlaygroundConflicts(conflicts)

    expect(groups).toHaveLength(1)
    expect(groups[0]?.properties).toEqual(['font-weight'])

    expect(groups[0]?.candidates.map(({ declaration }) => declaration.property)).toEqual([
      'font',
      'font-weight',
    ])
  })

  it('preserves distinct declarations with identical selector text', async () => {
    const conflicts = await analyze(
      '<p class="message">Example</p>',
      `
        .message { color: red; }
        .message { color: blue; }
        .message { color: green; }
      `,
    )

    const groups = groupPlaygroundConflicts(conflicts)

    expect(groups).toHaveLength(1)
    expect(groups[0]?.candidates).toHaveLength(3)

    expect(groups[0]?.candidates.map(({ declaration }) => declaration.value.trim())).toEqual([
      'red',
      'blue',
      'green',
    ])
  })
})
