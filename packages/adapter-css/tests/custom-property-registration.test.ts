import { describe, expect, it } from 'vitest'
import { cssAdapter } from '../src/adapter.js'

async function analyze(content: string) {
  return cssAdapter.analyze({
    uri: 'file:///styles.css',
    languageId: 'css',
    content,
  })
}

describe('Authored custom property registration discovery', () => {
  it('distinguishes complete discovery without registrations', async () => {
    const result = await analyze(':root { --spacing: 1rem; }')

    expect(result.customPropertyRegistrations).toEqual({
      complete: true,
      registrations: [],
    })
  })

  it('preserves a registration name and authored descriptors', async () => {
    const content = `@property --Spacing {
  syntax: "<length>";
  inherits: false;
  initial-value: 16px;
}
:root { --Spacing: 1rem; }`

    const result = await analyze(content)
    const discovery = result.customPropertyRegistrations
    const registration = discovery?.registrations[0]

    expect(result.status).toBe('complete')
    expect(result.diagnostics).toEqual([])
    expect(discovery?.complete).toBe(true)
    expect(registration?.name).toBe('--Spacing')

    expect(
      registration?.descriptors.map(({ name, value }) => ({
        name,
        value: value.trim(),
      })),
    ).toEqual([
      { name: 'syntax', value: '"<length>"' },
      { name: 'inherits', value: 'false' },
      { name: 'initial-value', value: '16px' },
    ])

    expect(registration?.location.uri).toBe('file:///styles.css')
    expect(registration?.location.range.start.offset).toBe(0)
    expect(Object.isFrozen(discovery)).toBe(true)

    // Registration descriptors must not become ordinary cascade declarations.
    expect(
      result.rules.flatMap(({ declarations }) => declarations.map(({ property }) => property)),
    ).toEqual(['--Spacing'])
  })

  it('preserves distinct case-sensitive registration names', async () => {
    const result = await analyze(`
      @property --Spacing { syntax: "*"; inherits: true; }
      @property --spacing { syntax: "*"; inherits: false; }
    `)

    expect(result.customPropertyRegistrations?.registrations.map(({ name }) => name)).toEqual([
      '--Spacing',
      '--spacing',
    ])
  })

  it('decodes escaped custom property identifiers', async () => {
    const result = await analyze(
      String.raw`@property --\53 pacing { syntax: "*"; inherits: true; }`,
    )

    expect(result.customPropertyRegistrations?.registrations[0]?.name).toBe('--Spacing')
  })

  it('retains a registration inside a conditional grouping rule', async () => {
    const result = await analyze(`
      @media (min-width: 800px) {
        @property --spacing { syntax: "<length>"; inherits: false; initial-value: 1rem; }
      }
    `)

    expect(result.status).toBe('complete')
    expect(result.customPropertyRegistrations?.registrations[0]).toMatchObject({
      name: '--spacing',
      placement: 'nested',
    })
  })

  it('does not interpret comments or string contents as registrations', async () => {
    const result = await analyze(`
      /* @property --comment */
      .card::before { content: "@property --string"; }
    `)

    expect(result.customPropertyRegistrations?.registrations).toEqual([])
  })

  it('does not claim complete discovery for an unsupported at-rule', async () => {
    const result = await analyze('@unknown { anything: 1; }')

    expect(result.status).toBe('partial')
    expect(result.customPropertyRegistrations?.complete).toBe(false)
  })

  it('does not establish registration absence from a malformed name', async () => {
    const result = await analyze('@property -- { syntax: "*"; inherits: true; }')

    expect(result.customPropertyRegistrations?.complete).not.toBe(true)
  })
})
