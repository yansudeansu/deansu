import { describe, expect, it } from 'vitest'
import { parseProjectConfiguration } from '../src/project-configuration.js'

describe('portable project configuration', () => {
  it('accepts empty project configuration', () => {
    expect(parseProjectConfiguration('{}')).toEqual({})
  })

  it('preserves independent discovery and resource configuration', () => {
    const configuration = {
      discovery: {
        include: ['src/**'],
        maxFileBytes: 1024,
      },
      resources: {
        dependencies: false,
      },
    }

    expect(parseProjectConfiguration(JSON.stringify(configuration))).toEqual(configuration)
  })

  it('preserves supported language and workspace resource settings', () => {
    expect(
      parseProjectConfiguration(
        '{"discovery":{"languages":["typescriptreact"]},"resources":{"workspace":true}}',
      ),
    ).toEqual({
      discovery: { languages: ['typescriptreact'] },
      resources: { workspace: true },
    })
  })

  it.each([
    {},
    { moduleStylesheetProfile: 'retained-static-imports' },
    null,
    [],
    true,
    'retained-static-imports',
    1,
  ])('rejects unsupported analysis configuration: %j', (analysis) => {
    expect(() => parseProjectConfiguration(JSON.stringify({ analysis }))).toThrow(
      'Unknown configuration property: analysis',
    )
  })

  it('rejects unsupported analysis configuration alongside supported settings', () => {
    expect(() =>
      parseProjectConfiguration(
        '{"discovery":{"languages":["css"]},"resources":{"dependencies":false},"analysis":{}}',
      ),
    ).toThrow('Unknown configuration property: analysis')
  })

  it('rejects a stylesheet profile as a configuration property', () => {
    expect(() =>
      parseProjectConfiguration('{"moduleStylesheetProfile":"retained-static-imports"}'),
    ).toThrow('Unknown configuration property: moduleStylesheetProfile')
  })

  it('rejects malformed JSON', () => {
    expect(() => parseProjectConfiguration('{"discovery":')).toThrow()
  })

  it('rejects invalid discovery settings alongside valid resource settings', () => {
    expect(() =>
      parseProjectConfiguration(
        '{"discovery":{"maxFileBytes":0},"resources":{"dependencies":false}}',
      ),
    ).toThrow('discovery.maxFileBytes')
  })
})
