import type { SourceDocument } from '@deansu/contracts'
import { describe, expect, it } from 'vitest'
import { createReactScriptInterpreter } from '@deansu/adapter-react'
import { createAngularScriptInterpreter } from '@deansu/adapter-angular'
import { createSourceLocationResolver } from '@deansu/contracts'
import { composeScriptAnalysis } from '@deansu/script-analysis'
import { getPlaygroundAdapterKey } from '../src/playground/adapters.js'

const document: SourceDocument = {
  uri: 'file:///mixed-components.tsx',
  languageId: 'typescriptreact',
  content: `
import { Component } from '@angular/core'
import './theme.css'
import Child from './Child'

@Component({
  template: '<article class="angular-card"></article>',
  styleUrl: './angular-card.css'
})
class AngularCard {}

export function ReactCard() {
  return <section className="react-card"><Child /></section>
}
`,
}

function createSource(document: SourceDocument) {
  return {
    location: createSourceLocationResolver(document),
    read(start: number, end: number) {
      return document.content.slice(start, end)
    },
  }
}

describe('Playground script adapter configuration', () => {
  it.each(['javascript', 'typescript', 'javascriptreact', 'typescriptreact'] as const)(
    'uses the shared script configuration for %s',
    (languageId) => {
      expect(getPlaygroundAdapterKey([languageId])).toBe('script')
    },
  )

  it('uses one stable configuration for mixed script languages', () => {
    expect(
      getPlaygroundAdapterKey(['typescriptreact', 'javascript', 'typescript', 'javascriptreact']),
    ).toBe('script')
  })

  it('preserves independent non-script adapter configuration', () => {
    expect(getPlaygroundAdapterKey(['css', 'typescriptreact', 'vue', 'html', 'svelte'])).toBe(
      'html,vue,script,svelte,css',
    )
  })
})

describe('framework-owned script composition', () => {
  it('retains independent React and Angular findings in one script', () => {
    const result = composeScriptAnalysis(document, createSource(document), [
      createReactScriptInterpreter(),
      createAngularScriptInterpreter(),
    ])

    expect(result.diagnostics).toEqual([])
    expect(result.interpretations.map((entry) => entry.frameworkId)).toEqual(['react', 'angular'])

    const react = result.interpretations.find((entry) => entry.frameworkId === 'react')?.result

    const angular = result.interpretations.find((entry) => entry.frameworkId === 'angular')?.result

    expect(react?.status).toBe('complete')
    expect(angular?.status).toBe('complete')

    expect(react?.classReferences).toMatchObject([{ kind: 'static', name: 'react-card' }])
    expect(angular?.classReferences).toMatchObject([{ kind: 'static', name: 'angular-card' }])

    expect(react?.moduleImports).toBeUndefined()
    expect(angular?.moduleImports).toBeUndefined()

    expect(react?.externalStyleReferences).toEqual([])
    expect(angular?.externalStyleReferences?.map((entry) => entry.specifier)).toEqual([
      './angular-card.css',
    ])

    expect(result.importEvidence?.externalStyleReferences.map((entry) => entry.specifier)).toEqual([
      './theme.css',
    ])

    expect(result.importEvidence?.moduleImports.map((entry) => entry.specifier)).toEqual([
      './Child',
    ])
  })

  it('does not impose framework precedence through interpreter ordering', () => {
    const source = createSource(document)
    const react = createReactScriptInterpreter()
    const angular = createAngularScriptInterpreter()

    const forward = composeScriptAnalysis(document, source, [react, angular])
    const reverse = composeScriptAnalysis(document, source, [angular, react])

    expect(reverse.importEvidence).toEqual(forward.importEvidence)
    expect(reverse.diagnostics).toEqual(forward.diagnostics)
    expect(reverse.interpretations).toEqual([...forward.interpretations].reverse())
  })
})
