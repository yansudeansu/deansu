import type { AnalysisStatus, ExternalTemplateReference, SourceDocument } from '@deansu/contracts'
import { describe, expect, it } from 'vitest'
import type { DocumentAnalysis } from '../src/document-analysis.js'
import type { ExternalTemplateAnalysis } from '../src/external-template-analysis.js'
import {
  selectProjectInterpretation,
  selectProjectResourceRelationships,
} from '../src/project-interpretation.js'
import type { ProjectResourceRelationship } from '../src/project-resources.js'
import { createSourceLocationResolver } from '../src/source.js'
import { createFrameworkResult, createStylingResult } from './fixtures/document-analysis.js'

const component: SourceDocument = {
  uri: 'file:///project/Card.vue',
  languageId: 'vue',
  content: 'card',
}

const template: SourceDocument = {
  uri: 'file:///project/card.html',
  languageId: 'html',
  content: 'card',
}

const stylesheet: SourceDocument = {
  uri: 'file:///project/card.css',
  languageId: 'css',
  content: 'card',
}

const componentAnalysis: DocumentAnalysis = {
  kind: 'framework',
  adapterId: 'test-vue',
  document: component,
  result: createFrameworkResult(component),
}

const templateAnalysis: DocumentAnalysis = {
  kind: 'framework',
  adapterId: 'test-html',
  document: template,
  result: createFrameworkResult(template),
}

const stylesheetAnalysis: DocumentAnalysis = {
  kind: 'styling',
  adapterId: 'test-css',
  document: stylesheet,
  result: createStylingResult(stylesheet),
}

const analyses = Object.freeze([componentAnalysis, templateAnalysis, stylesheetAnalysis])

function createExternalTemplate(
  status: AnalysisStatus = 'complete',
  owner: SourceDocument = component,
  target: SourceDocument = template,
): ExternalTemplateAnalysis {
  const location = createSourceLocationResolver(owner)(0, owner.content.length)

  const reference: ExternalTemplateReference = {
    specifier: './card.html',
    location,
    specifierLocation: location,
    component: location,
  }

  return {
    importerUri: owner.uri,
    reference,
    targetUri: target.uri,
    adapterId: 'test-vue',
    result: {
      documentUri: target.uri,
      status,
      diagnostics: [],
      classReferences: [],
    },
  }
}

describe('Project interpretation', () => {
  it('handles an empty project', () => {
    const result = selectProjectInterpretation([], [])

    expect(result.documents).toEqual([])
    expect(result.contextualTemplateUris.size).toBe(0)
  })

  it('retains standalone analyses without contextual templates', () => {
    const result = selectProjectInterpretation(analyses, [])

    expect(result.documents).toEqual(analyses)
    expect(result.contextualTemplateUris.size).toBe(0)
  })

  it.each(['complete', 'partial'] as const)(
    'prefers %s contextual template interpretations',
    (status) => {
      const result = selectProjectInterpretation(analyses, [createExternalTemplate(status)])

      expect(result.documents).toEqual([componentAnalysis, stylesheetAnalysis])
      expect([...result.contextualTemplateUris]).toEqual([template.uri])
    },
  )

  it('retains standalone interpretations when contextual analysis fails', () => {
    const result = selectProjectInterpretation(analyses, [createExternalTemplate('failed')])

    expect(result.documents).toEqual(analyses)
    expect(result.contextualTemplateUris.size).toBe(0)
  })

  it('excludes failed standalone interpretations when contextual analysis succeeds', () => {
    const failed: DocumentAnalysis = {
      ...templateAnalysis,
      kind: 'framework',
      result: createFrameworkResult(template, 'failed'),
    }

    const result = selectProjectInterpretation(
      [componentAnalysis, failed],
      [createExternalTemplate()],
    )

    expect(result.documents).toEqual([componentAnalysis])
    expect(result.contextualTemplateUris.has(template.uri)).toBe(true)
  })

  it('recognizes contextual templates without standalone analyses', () => {
    const result = selectProjectInterpretation([componentAnalysis], [createExternalTemplate()])

    expect(result.documents).toEqual([componentAnalysis])
    expect(result.contextualTemplateUris.has(template.uri)).toBe(true)
  })

  it('recognizes shared templates without duplicating target URIs', () => {
    const secondOwner = {
      ...component,
      uri: 'file:///project/Badge.vue',
    }

    const externalTemplates = Object.freeze([
      createExternalTemplate(),
      createExternalTemplate('complete', secondOwner),
    ])

    const result = selectProjectInterpretation(analyses, externalTemplates)

    expect(result.documents).toEqual([componentAnalysis, stylesheetAnalysis])
    expect([...result.contextualTemplateUris]).toEqual([template.uri])
    expect(externalTemplates.map(({ importerUri }) => importerUri)).toEqual([
      component.uri,
      secondOwner.uri,
    ])
  })

  it('prefers successful contextual interpretations when another owner fails', () => {
    const secondOwner = {
      ...component,
      uri: 'file:///project/Badge.vue',
    }

    const result = selectProjectInterpretation(analyses, [
      createExternalTemplate('failed'),
      createExternalTemplate('complete', secondOwner),
    ])

    expect(result.documents).toEqual([componentAnalysis, stylesheetAnalysis])
    expect(result.contextualTemplateUris.has(template.uri)).toBe(true)
  })

  it('retains styling analyses even when their URI has a contextual interpretation', () => {
    const result = selectProjectInterpretation(analyses, [
      createExternalTemplate('complete', component, stylesheet),
    ])

    expect(result.documents).toEqual(analyses)
    expect(result.contextualTemplateUris.has(stylesheet.uri)).toBe(true)
  })

  it('restores standalone interpretations without modifying previous selections', () => {
    const previous = selectProjectInterpretation(analyses, [createExternalTemplate()])

    const current = selectProjectInterpretation(analyses, [])

    expect(current.documents).toEqual(analyses)
    expect(current.contextualTemplateUris.size).toBe(0)
    expect(previous.documents).toEqual([componentAnalysis, stylesheetAnalysis])
    expect(previous.contextualTemplateUris.has(template.uri)).toBe(true)
    expect(Object.isFrozen(previous.documents)).toBe(true)
    expect(previous.documents[0]).toBe(componentAnalysis)
    expect(analyses).toHaveLength(3)
  })
})

describe('Project resource interpretation', () => {
  const externalTemplate = createExternalTemplate()
  const templateLocation = createSourceLocationResolver(template)(0, 4)
  const stylesheetLocation = createSourceLocationResolver(stylesheet)(0, 4)

  const templateRelationship: ProjectResourceRelationship = {
    importerUri: component.uri,
    resource: {
      kind: 'external-template',
      reference: externalTemplate.reference,
    },
    target: { kind: 'resolved', uri: template.uri },
  }

  const externalStyleRelationship: ProjectResourceRelationship = {
    importerUri: template.uri,
    resource: {
      kind: 'external-style',
      reference: {
        specifier: './card.css',
        location: templateLocation,
        specifierLocation: templateLocation,
        scopes: [{ kind: 'global' }],
      },
    },
    target: { kind: 'resolved', uri: stylesheet.uri },
  }

  const embeddedImportRelationship: ProjectResourceRelationship = {
    importerUri: template.uri,
    resource: {
      kind: 'stylesheet-import',
      reference: {
        specifier: './missing.css',
        location: templateLocation,
        specifierLocation: templateLocation,
        placement: 'leading',
      },
      scopes: [{ kind: 'global' }],
    },
    target: {
      kind: 'missing',
      uri: 'file:///project/missing.css',
    },
  }

  const standaloneImportRelationship: ProjectResourceRelationship = {
    importerUri: stylesheet.uri,
    resource: {
      kind: 'stylesheet-import',
      reference: {
        specifier: './shared.css',
        location: stylesheetLocation,
        specifierLocation: stylesheetLocation,
        placement: 'leading',
      },
      scopes: [{ kind: 'global' }],
    },
    target: {
      kind: 'resolved',
      uri: 'file:///project/shared.css',
    },
  }

  const relationships = Object.freeze([
    templateRelationship,
    externalStyleRelationship,
    embeddedImportRelationship,
    standaloneImportRelationship,
  ])

  it('handles empty resource relationships', () => {
    const interpretation = selectProjectInterpretation([], [])

    expect(selectProjectResourceRelationships(interpretation, [])).toEqual([])
  })

  it('retains all relationships without contextual interpretations', () => {
    const interpretation = selectProjectInterpretation(analyses, [])

    expect(selectProjectResourceRelationships(interpretation, relationships)).toEqual(relationships)
  })

  it.each(['complete', 'partial'] as const)(
    'excludes superseded stylesheet relationships after %s template analysis',
    (status) => {
      const interpretation = selectProjectInterpretation(analyses, [createExternalTemplate(status)])

      expect(selectProjectResourceRelationships(interpretation, relationships)).toEqual([
        templateRelationship,
        standaloneImportRelationship,
      ])
    },
  )

  it('retains standalone resources when contextual analysis fails', () => {
    const interpretation = selectProjectInterpretation(analyses, [createExternalTemplate('failed')])

    expect(selectProjectResourceRelationships(interpretation, relationships)).toEqual(relationships)
  })

  it('preserves nested external template discovery evidence', () => {
    const nestedRelationship: ProjectResourceRelationship = {
      importerUri: template.uri,
      resource: {
        kind: 'external-template',
        reference: {
          specifier: './nested.html',
          location: templateLocation,
          specifierLocation: templateLocation,
          component: templateLocation,
        },
      },
      target: {
        kind: 'resolved',
        uri: 'file:///project/nested.html',
      },
    }

    const interpretation = selectProjectInterpretation(analyses, [externalTemplate])

    expect(
      selectProjectResourceRelationships(interpretation, [...relationships, nestedRelationship]),
    ).toEqual([templateRelationship, standaloneImportRelationship, nestedRelationship])
  })

  it('retains stylesheet relationships for contextually interpreted styling documents', () => {
    const interpretation = selectProjectInterpretation(analyses, [
      createExternalTemplate('complete', component, stylesheet),
    ])

    expect(selectProjectResourceRelationships(interpretation, relationships)).toEqual(relationships)
  })

  it('preserves relationship identity and immutable previous selections', () => {
    const previous = selectProjectResourceRelationships(
      selectProjectInterpretation(analyses, [externalTemplate]),
      relationships,
    )

    const current = selectProjectResourceRelationships(
      selectProjectInterpretation(analyses, []),
      relationships,
    )

    expect(Object.isFrozen(previous)).toBe(true)
    expect(Object.isFrozen(current)).toBe(true)
    expect(previous).toHaveLength(2)
    expect(current).toHaveLength(4)
    expect(previous[0]).toBe(templateRelationship)
    expect(previous[1]).toBe(standaloneImportRelationship)
    expect(relationships).toHaveLength(4)
  })
})
