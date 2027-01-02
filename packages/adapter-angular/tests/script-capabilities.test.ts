import { describe, expect, it } from 'vitest'
import { createAngularAdapter } from '../src/adapter.js'
import { createAngularScriptInterpreter } from '../src/script-interpreter.js'

describe('Angular script interpreter capabilities', () => {
  it('preserves external template language support', () => {
    const standalone = createAngularAdapter()
    const interpreter = createAngularScriptInterpreter()

    expect(interpreter.externalTemplates).toBeDefined()
    expect(interpreter.externalTemplates?.supportedLanguageIds).toEqual(
      standalone.externalTemplates?.supportedLanguageIds,
    )
  })

  it('uses the existing Angular style boundary implementation', () => {
    const standalone = createAngularAdapter()
    const interpreter = createAngularScriptInterpreter()

    expect(interpreter.analyzeStyleBoundaries).toBeDefined()
    expect(interpreter.analyzeStyleBoundaries).toBe(standalone.analyzeStyleBoundaries)
  })

  it('creates independent external template capability instances', () => {
    const first = createAngularScriptInterpreter()
    const second = createAngularScriptInterpreter()

    expect(first.externalTemplates).toBeDefined()
    expect(second.externalTemplates).toBeDefined()
    expect(first.externalTemplates).not.toBe(second.externalTemplates)
  })
})
