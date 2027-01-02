import { createAngularScriptInterpreter } from '@deansu/adapter-angular'
import { createReactScriptInterpreter } from '@deansu/adapter-react'
import type { SourceDocument } from '@deansu/contracts'
import { createAdapterRegistry, createProjectAnalyzer } from '@deansu/core'
import { createScriptAdapter } from '@deansu/script-analysis'
import { describe, expect, it } from 'vitest'

const template: SourceDocument = {
  uri: 'file:///project/card.html',
  languageId: 'html',
  content: '<div class="card" ngClass="active"></div>',
}

function createImporter(languageId = 'typescript'): SourceDocument {
  return Object.freeze({
    uri:
      languageId === 'typescriptreact'
        ? 'file:///project/components.tsx'
        : 'file:///project/components.ts',
    languageId,
    content: `
import { Component } from '@angular/core'
import { NgClass } from '@angular/common'

@Component({
  standalone: true,
  imports: [],
  templateUrl: './card.html',
})
class NativeComponent {}

@Component({
  standalone: true,
  imports: [NgClass],
  templateUrl: './card.html',
})
class NgClassComponent {}

@Component({
  standalone: false,
  templateUrl: './card.html',
})
class UnknownComponent {}
`,
  })
}

async function analyzeDocument(
  importer: SourceDocument,
  adapter: ReturnType<typeof createScriptAdapter>,
) {
  const documents = [importer, template]

  const project = createProjectAnalyzer({
    registry: createAdapterRegistry([adapter]),
    provider: {
      get: (uri) => documents.find((document) => document.uri === uri),
      list: () => documents,
    },
    resolveSpecifier: () => ({
      kind: 'resolved',
      uri: template.uri,
    }),
  })

  const update = await project.analyze()

  if (update.kind !== 'updated') {
    throw new Error('Expected updated project analysis')
  }

  const analysis = update.result.documents.find(
    (candidate) => candidate.document.uri === importer.uri,
  )

  if (!analysis || analysis.kind !== 'framework') {
    throw new Error('Expected framework document analysis')
  }

  expect(update.result.externalTemplates).toHaveLength(3)

  return {
    ...analysis,
    externalTemplates: update.result.externalTemplates,
  }
}

function createFixture() {
  const adapter = createScriptAdapter([
    createReactScriptInterpreter(),
    createAngularScriptInterpreter(),
  ])

  const analyzer = adapter.getFrameworkCapabilities?.('angular')?.externalTemplates

  if (!analyzer) {
    throw new Error('Expected Angular external template capability')
  }

  return { adapter, analyzer }
}

const nativeEvidence = {
  established: ['card'],
  possible: [],
  complete: true,
}

const ngClassEvidence = {
  established: ['card', 'active'],
  possible: [],
  complete: true,
}

const unknownEvidence = {
  established: [],
  possible: expect.arrayContaining(['card', 'active']),
  complete: false,
}

describe('Composed Angular external template scope evidence', () => {
  it.each(['typescript', 'typescriptreact'])(
    'retains independent component interpretations for %s',
    async (languageId) => {
      const { adapter, analyzer } = createFixture()
      const importer = createImporter(languageId)
      const analysis = await analyzeDocument(importer, adapter)

      expect(analysis.document.content).toBe(importer.content)
      expect(analysis.adapterId).toBe('script')
      expect(analysis.result.status).toBe('complete')

      const references = analysis.result.externalTemplateReferences ?? []

      expect(references).toHaveLength(3)

      const results = await Promise.all(
        references.map(async (reference) => {
          expect(reference.frameworkId).toBe('angular')

          const result = await analyzer.analyze(template, reference, {
            importer: analysis.document,
          })

          expect(result.status).toBe('complete')
          expect(result.elements?.[0]?.component).toEqual(reference.component)

          return result.elements?.[0]?.classEvidence
        }),
      )

      expect(results).toEqual([nativeEvidence, ngClassEvidence, unknownEvidence])

      for (const [index, reference] of references.entries()) {
        const interpretation = analysis.externalTemplates.find(
          (candidate) =>
            candidate.reference.component.range.start.offset ===
            reference.component.range.start.offset,
        )

        expect(interpretation?.adapterId).toBe('script')
        expect(interpretation?.reference.frameworkId).toBe('angular')
        expect(interpretation?.result.status).toBe('complete')
        expect(interpretation?.result.elements?.[0]?.frameworkId).toBe('angular')
        expect(interpretation?.result.elements?.[0]?.classEvidence).toEqual(results[index])
      }
    },
  )

  it('isolates retained evidence across document revisions', async () => {
    const { adapter, analyzer } = createFixture()
    const original = createImporter()

    const revised = Object.freeze({
      ...original,
      content: original.content.replace('imports: [NgClass]', 'imports: [       ]'),
    })

    const first = await analyzeDocument(original, adapter)
    const second = await analyzeDocument(revised, adapter)

    const firstReference = first.result.externalTemplateReferences?.[1]
    const secondReference = second.result.externalTemplateReferences?.[1]

    if (!firstReference || !secondReference) {
      throw new Error('Expected external template references')
    }

    expect(firstReference).toEqual(secondReference)

    const originalResult = await analyzer.analyze(template, firstReference, {
      importer: first.document,
    })

    const revisedResult = await analyzer.analyze(template, secondReference, {
      importer: second.document,
    })

    expect(originalResult.elements?.[0]?.classEvidence).toEqual(ngClassEvidence)
    expect(revisedResult.elements?.[0]?.classEvidence).toEqual(nativeEvidence)
  })

  it('does not reparse an importer without retained evidence', async () => {
    const { adapter, analyzer } = createFixture()
    const importer = createImporter()
    const analysis = await analyzeDocument(importer, adapter)
    const reference = analysis.result.externalTemplateReferences?.[1]

    if (!reference) {
      throw new Error('Expected an external template reference')
    }

    const result = await analyzer.analyze(template, reference, {
      importer: Object.freeze({ ...importer }),
    })

    expect(result.elements?.[0]?.classEvidence).toEqual(unknownEvidence)
  })

  it('rejects mismatched authored template references', async () => {
    const { adapter, analyzer } = createFixture()
    const importer = createImporter()
    const analysis = await analyzeDocument(importer, adapter)
    const reference = analysis.result.externalTemplateReferences?.[1]

    if (!reference) {
      throw new Error('Expected an external template reference')
    }

    const result = await analyzer.analyze(
      template,
      { ...reference, specifier: './different.html' },
      { importer: analysis.document },
    )

    expect(result.elements?.[0]?.classEvidence).toEqual(unknownEvidence)
  })

  it('does not share retained evidence between adapter instances', async () => {
    const first = createFixture()
    const second = createFixture()
    const importer = createImporter()
    const analysis = await analyzeDocument(importer, first.adapter)
    const reference = analysis.result.externalTemplateReferences?.[1]

    if (!reference) {
      throw new Error('Expected an external template reference')
    }

    const result = await second.analyzer.analyze(template, reference, {
      importer: analysis.document,
    })

    expect(result.elements?.[0]?.classEvidence).toEqual(unknownEvidence)
  })
})
