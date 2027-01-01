import type { FrameworkCapabilities } from '@deansu/contracts'
import { describe, expect, it, vi } from 'vitest'
import { createScriptAdapter } from '../src/adapter.js'
import type { ScriptInterpreter } from '../src/composition.js'

function interpreter(id: string, capabilities: FrameworkCapabilities = {}): ScriptInterpreter {
  return {
    id,
    supportedLanguageIds: ['typescript'],
    ...capabilities,
    interpret(document) {
      return {
        documentUri: document.uri,
        status: 'complete',
        diagnostics: [],
        classReferences: [],
        styleBlocks: [],
      }
    },
  }
}

describe('composed framework capabilities', () => {
  it('resolves capabilities belonging to the requested framework', () => {
    const angularBoundaries = vi.fn()
    const reactBoundaries = vi.fn()

    const adapter = createScriptAdapter([
      interpreter('angular', {
        analyzeStyleBoundaries: angularBoundaries,
      }),
      interpreter('react', {
        analyzeStyleBoundaries: reactBoundaries,
      }),
    ])

    expect(adapter.getFrameworkCapabilities?.('angular')?.analyzeStyleBoundaries).toBe(
      angularBoundaries,
    )

    expect(adapter.getFrameworkCapabilities?.('react')?.analyzeStyleBoundaries).toBe(
      reactBoundaries,
    )
  })

  it('retains framework-specific external template capabilities', () => {
    const externalTemplates = {
      supportedLanguageIds: ['html'] as const,
      analyze: vi.fn(),
    }

    const adapter = createScriptAdapter([
      interpreter('angular', { externalTemplates }),
      interpreter('react'),
    ])

    expect(adapter.getFrameworkCapabilities?.('angular')?.externalTemplates).toBe(externalTemplates)

    expect(adapter.getFrameworkCapabilities?.('react')?.externalTemplates).toBeUndefined()
  })

  it('does not substitute capabilities from another framework', () => {
    const adapter = createScriptAdapter([
      interpreter('angular', {
        analyzeStyleBoundaries: vi.fn(),
      }),
    ])

    expect(adapter.getFrameworkCapabilities?.('react')).toBeUndefined()

    expect(adapter.getFrameworkCapabilities?.('script')).toBeUndefined()

    expect(adapter.analyzeStyleBoundaries).toBeUndefined()
    expect(adapter.externalTemplates).toBeUndefined()
  })

  it('does not expose capabilities from subsequently added interpreters', () => {
    const interpreters = [interpreter('react')]
    const adapter = createScriptAdapter(interpreters)

    interpreters.push(
      interpreter('angular', {
        analyzeStyleBoundaries: vi.fn(),
      }),
    )

    expect(adapter.getFrameworkCapabilities?.('angular')).toBeUndefined()
  })
})
