import { describe, expect, it } from 'vitest'

import {
  summarizeProjectAnalysis,
  type ProjectAnalysisDiagnostic,
  type ProjectAnalysisFindings,
  type ProjectDocumentAnalysis,
} from '../src/project-analysis-result.js'

const emptyFindings: ProjectAnalysisFindings = {
  styleRules: [],
  embeddedStyleBlocks: [],
  classes: {
    definitions: [],
    references: [],
    relationships: [],
  },
  components: {
    declarations: [],
    references: [],
  },
  inlineStyles: [],
  customProperties: {
    definitions: [],
    references: [],
    dependencies: [],
    potentiallyUnresolvedReferences: [],
    potentialCycles: [],
  },
  potentialStyleConflicts: [],
}

describe('summarizeProjectAnalysis', () => {
  it('summarizes an empty project', () => {
    expect(summarizeProjectAnalysis([], [], emptyFindings)).toEqual({
      documents: {
        total: 0,
        complete: 0,
        partial: 0,
        failed: 0,
      },
      diagnostics: {
        total: 0,
        error: 0,
        warning: 0,
        info: 0,
        hint: 0,
      },
      styleRules: 0,
      embeddedStyleBlocks: 0,
      classes: {
        definitions: 0,
        references: 0,
        relationships: {
          total: 0,
          source: 0,
          inferred: 0,
          runtime: 0,
        },
      },
      customProperties: {
        definitions: 0,
        references: 0,
        dependencies: 0,
        potentiallyUnresolvedReferences: 0,
        potentialCycles: 0,
      },
      potentialStyleConflicts: 0,
    })
  })

  it('counts document analysis statuses separately', () => {
    const documents: readonly ProjectDocumentAnalysis[] = [
      {
        uri: 'file:///styles.css',
        languageId: 'css',
        adapterId: 'css',
        kind: 'styling',
        status: 'complete',
      },
      {
        uri: 'file:///index.html',
        languageId: 'html',
        adapterId: 'html',
        kind: 'framework',
        status: 'complete',
      },
      {
        uri: 'file:///partial.css',
        languageId: 'css',
        adapterId: 'css',
        kind: 'styling',
        status: 'partial',
      },
      {
        uri: 'file:///failed.css',
        languageId: 'css',
        adapterId: 'css',
        kind: 'styling',
        status: 'failed',
      },
    ]

    expect(summarizeProjectAnalysis(documents, [], emptyFindings).documents).toEqual({
      total: 4,
      complete: 2,
      partial: 1,
      failed: 1,
    })
  })

  it('counts diagnostics by severity', () => {
    const diagnostics: readonly ProjectAnalysisDiagnostic[] = [
      {
        uri: 'file:///styles.css',
        code: 'example-error',
        severity: 'error',
        message: 'Example error',
        source: 'test',
      },
      {
        uri: 'file:///styles.css',
        code: 'example-warning',
        severity: 'warning',
        message: 'Example warning',
        source: 'test',
      },
      {
        uri: 'file:///index.html',
        code: 'example-info',
        severity: 'info',
        message: 'Example information',
        source: 'test',
      },
      {
        uri: 'file:///index.html',
        code: 'example-hint',
        severity: 'hint',
        message: 'Example hint',
        source: 'test',
      },
    ]

    expect(summarizeProjectAnalysis([], diagnostics, emptyFindings).diagnostics).toEqual({
      total: 4,
      error: 1,
      warning: 1,
      info: 1,
      hint: 1,
    })
  })
})
