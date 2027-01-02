import type { FrameworkAdapter, FrameworkCapabilities } from '@deansu/contracts'
import { describe, expect, it, vi } from 'vitest'
import { resolveFrameworkCapabilities } from '../src/framework-capabilities.js'

function adapter(id: string, capabilities: FrameworkCapabilities = {}): FrameworkAdapter {
  return {
    id,
    kind: 'framework',
    supportedLanguageIds: ['typescript'],
    ...capabilities,
    analyze(document) {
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

describe('framework capability resolution', () => {
  it('preserves standalone capabilities without finding provenance', () => {
    const standalone = adapter('angular', {
      analyzeStyleBoundaries: vi.fn(),
    })

    expect(resolveFrameworkCapabilities(standalone)).toBe(standalone)
  })

  it('preserves standalone capabilities for matching provenance', () => {
    const standalone = adapter('angular')

    expect(resolveFrameworkCapabilities(standalone, 'angular')).toBe(standalone)
  })

  it('does not use standalone capabilities for another framework', () => {
    const standalone = adapter('angular', {
      analyzeStyleBoundaries: vi.fn(),
    })

    expect(resolveFrameworkCapabilities(standalone, 'react')).toBeUndefined()
  })

  it('selects capabilities by originating framework', () => {
    const angular = { analyzeStyleBoundaries: vi.fn() }
    const react = { analyzeStyleBoundaries: vi.fn() }

    const composed: FrameworkAdapter = {
      ...adapter('script'),
      getFrameworkCapabilities(id) {
        if (id === 'angular') return angular
        if (id === 'react') return react
        return undefined
      },
    }

    expect(resolveFrameworkCapabilities(composed, 'angular')).toBe(angular)

    expect(resolveFrameworkCapabilities(composed, 'react')).toBe(react)
  })

  it('does not fall back for an unknown composed framework', () => {
    const composed: FrameworkAdapter = {
      ...adapter('script', {
        analyzeStyleBoundaries: vi.fn(),
      }),
      getFrameworkCapabilities: vi.fn(() => undefined),
    }

    expect(resolveFrameworkCapabilities(composed, 'unknown')).toBeUndefined()
  })

  it('does not assign framework capabilities to shared findings', () => {
    const lookup = vi.fn(() => ({
      analyzeStyleBoundaries: vi.fn(),
    }))

    const composed: FrameworkAdapter = {
      ...adapter('script'),
      getFrameworkCapabilities: lookup,
    }

    expect(resolveFrameworkCapabilities(composed)).toBeUndefined()

    expect(lookup).not.toHaveBeenCalled()
  })
})
