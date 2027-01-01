import { describe, expect, it } from 'vitest'
import type { SourceDocument } from '../../packages/contracts/src/index.js'
import { collectContextualInlineStyles } from '../../packages/core/src/contextual-inline-styles.js'
import { rankContextualPropertyDeclarations } from '../../packages/core/src/contextual-declaration-priority.js'
import { collectContextualStylesheets } from '../../packages/core/src/contextual-stylesheets.js'
import {
  collectMarkupContexts,
  collectMarkupTargets,
} from '../../packages/core/src/markup-context.js'
import { createFixtureProjectAnalyzer } from './helpers/fixture-project.js'

const root = 'file:///tests/fixtures/projects/angular-inline-style/'
const uri = `${root}Card.ts`
const templateUri = `${root}card.html`

function component(template: string): string {
  return `
    import { Component } from '@angular/core'

    @Component({
      selector: 'app-card',
      standalone: true,
      template: ${JSON.stringify(template)},
    })
    class Card {}
  `
}

async function analyzeDocuments(documents: readonly SourceDocument[]) {
  const { analyzer } = createFixtureProjectAnalyzer({
    name: 'angular-inline-style',
    documents,
  })

  const update = await analyzer.analyze()

  if (update.kind !== 'updated') {
    throw new Error('Expected completed project analysis')
  }

  return update.result
}

async function analyze(template: string) {
  return analyzeDocuments([{ uri, languageId: 'typescript', content: component(template) }])
}

describe('Angular project inline style interpretation', () => {
  it('interprets static declaration lists through the CSS adapter', async () => {
    const project = await analyze('<p style="color: red; margin: 8px"></p>')
    const inline = project.inlineStyles?.[0]

    expect(project.inlineStyles).toHaveLength(1)
    expect(inline?.status).toBe('complete')
    expect(inline?.declarations.map(({ property, value }) => [property, value])).toEqual([
      ['color', 'red'],
      ['margin', '8px'],
    ])
    expect(inline?.finding.component?.uri).toBe(uri)
  })

  it('projects declaration locations through TypeScript string escapes', async () => {
    const content = component('<p style="color: &#114;ed"></p>')
    const project = await analyzeDocuments([{ uri, languageId: 'typescript', content }])

    const declaration = project.inlineStyles?.[0]?.declarations[0]

    expect(declaration?.value).toBe('red')
    expect(declaration?.valueLocation?.uri).toBe(uri)
    expect(
      content.slice(
        declaration?.valueLocation?.range.start.offset,
        declaration?.valueLocation?.range.end.offset,
      ),
    ).toBe('&#114;ed')
  })

  it('composes JavaScript and HTML entity mappings', async () => {
    const content = String.raw`
      import { Component } from '@angular/core'

      @Component({
        standalone: true,
        template: '<p style="color: \x26#114;ed"></p>',
      })
      class Card {}
    `

    const project = await analyzeDocuments([{ uri, languageId: 'typescript', content }])

    const declaration = project.inlineStyles?.[0]?.declarations[0]

    expect(declaration?.value).toBe('red')
    expect(
      content.slice(
        declaration?.valueLocation?.range.start.offset,
        declaration?.valueLocation?.range.end.offset,
      ),
    ).toBe(String.raw`\x26#114;ed`)
  })

  it('interprets explicit Angular units using shared declaration interpretation', async () => {
    const project = await analyze('<div [style.width.px]="120"></div>')
    const inline = project.inlineStyles?.[0]

    expect(inline?.status).toBe('complete')
    expect(inline?.declarations[0]).toMatchObject({
      property: 'width',
      value: '120px',
      important: false,
    })
    expect(inline?.finding.entries[0]).toMatchObject({
      kind: 'static',
      property: 'width',
      value: 120,
    })
  })

  it('preserves case-sensitive custom properties', async () => {
    const project = await analyze(`<div [style.--Size]="'8px'"></div>`)

    expect(project.inlineStyles?.[0]?.declarations[0]).toMatchObject({
      property: '--Size',
      normalizedProperty: '--Size',
    })
  })

  it('interprets a supported static style map', async () => {
    const project = await analyze(`<div [style]="{ color: 'red' }"></div>`)

    expect(project.inlineStyles?.[0]?.status).toBe('complete')
    expect(project.inlineStyles?.[0]?.declarations[0]).toMatchObject({
      property: 'color',
      value: 'red',
    })
  })

  it('retains supported evidence alongside unresolved map members', async () => {
    const project = await analyze(`<div [style]="{ color: 'red', width: size }"></div>`)

    expect(project.inlineStyles?.[0]?.status).toBe('incomplete')
    expect(project.inlineStyles?.[0]?.declarations).toHaveLength(1)
  })

  it('retains literal style strings without asserting full runtime equivalence', async () => {
    const project = await analyze(`<div [style]="'color: red'"></div>`)

    expect(project.inlineStyles?.[0]?.status).toBe('incomplete')
    expect(project.inlineStyles?.[0]?.declarations[0]).toMatchObject({
      property: 'color',
      value: 'red',
    })
  })

  it('preserves unsupported dynamic bindings without fabricated declarations', async () => {
    const project = await analyze('<div [style]="styles"></div>')

    expect(project.inlineStyles).toHaveLength(1)
    expect(project.inlineStyles?.[0]?.status).not.toBe('complete')
    expect(project.inlineStyles?.[0]?.declarations).toEqual([])
  })

  it('preserves uncertainty across competing Angular styling assignments', async () => {
    const project = await analyze(`<div style="color: red" [style.color]="'blue'"></div>`)

    expect(project.inlineStyles).toHaveLength(2)
    expect(project.inlineStyles?.map(({ status }) => status)).toEqual(['incomplete', 'incomplete'])
  })

  it('retains empty native style objects', async () => {
    const project = await analyze('<div [style]="{}"></div>')

    expect(project.inlineStyles?.[0]?.status).toBe('complete')
    expect(project.inlineStyles?.[0]?.declarations).toEqual([])
  })

  it('does not introduce synthetic contextual stylesheet rules', async () => {
    const project = await analyze('<p style="color: red"></p>')

    expect(project.findings.styleRules).toEqual([])
    expect(project.contextualFindings.styleRules).toEqual([])
  })

  it('preserves separate component ownership within one source document', async () => {
    const content = `
      import { Component } from '@angular/core'

      @Component({
        standalone: true,
        template: '<p style="color: red"></p>',
      })
      class First {}

      @Component({
        standalone: true,
        template: '<p style="color: blue"></p>',
      })
      class Second {}
    `

    const project = await analyzeDocuments([{ uri, languageId: 'typescript', content }])

    expect(project.inlineStyles).toHaveLength(2)
    expect(project.inlineStyles?.[0]?.finding.component).not.toEqual(
      project.inlineStyles?.[1]?.finding.component,
    )
  })

  it('keeps separate authored element attachments', async () => {
    const project = await analyze('<p style="color: red"></p><p style="color: blue"></p>')

    expect(project.inlineStyles).toHaveLength(2)
    expect(project.inlineStyles?.[0]?.finding.element).not.toEqual(
      project.inlineStyles?.[1]?.finding.element,
    )
  })

  it('preserves external template styling and its owning component', async () => {
    const content = `
      import { Component } from '@angular/core'

      @Component({
        standalone: true,
        templateUrl: './card.html',
      })
      class Card {}
    `

    const project = await analyzeDocuments([
      { uri, languageId: 'typescript', content },
      {
        uri: templateUri,
        languageId: 'html',
        content: '<div [style.width.px]="120"></div>',
      },
    ])

    expect(project.externalTemplates).toHaveLength(1)

    const external = project.externalTemplates[0]
    const inline = external?.inlineStyles?.[0]

    expect(inline?.finding.component?.uri).toBe(uri)
    expect(inline?.finding.element.uri).toBe(templateUri)
    expect(inline?.declarations[0]).toMatchObject({
      property: 'width',
      value: '120px',
    })
  })

  it('does not conflate ownership of a shared external template', async () => {
    const content = `
      import { Component } from '@angular/core'

      @Component({
        standalone: true,
        templateUrl: './card.html',
      })
      class First {}

      @Component({
        standalone: true,
        templateUrl: './card.html',
      })
      class Second {}
    `

    const project = await analyzeDocuments([
      { uri, languageId: 'typescript', content },
      {
        uri: templateUri,
        languageId: 'html',
        content: '<p style="color: red"></p>',
      },
    ])

    expect(project.externalTemplates).toHaveLength(2)

    const first = project.externalTemplates[0]?.inlineStyles?.[0]
    const second = project.externalTemplates[1]?.inlineStyles?.[0]

    expect(first?.finding.element).toEqual(second?.finding.element)
    expect(first?.finding.component).not.toEqual(second?.finding.component)
    expect(first?.declarations[0]?.value).toBe('red')
    expect(second?.declarations[0]?.value).toBe('red')
  })

  it('preserves immutable interpreted declaration evidence', async () => {
    const project = await analyze('<div [style.width.px]="120"></div>')
    const inline = project.inlineStyles?.[0]

    expect(Object.isFrozen(inline)).toBe(true)
    expect(Object.isFrozen(inline?.declarations)).toBe(true)
    expect(Object.isFrozen(inline?.declarations[0])).toBe(true)
    expect(Object.isFrozen(inline?.declarations[0]?.location.range)).toBe(true)
  })

  it('does not invent styling for ordinary markup', async () => {
    const project = await analyze('<p class="card">Card</p>')

    expect(project.inlineStyles).toEqual([])
  })
})

describe('Angular contextual inline cascade evidence', () => {
  function contextual(
    project: Awaited<ReturnType<typeof analyze>>,
    property = 'color',
    documentUri = uri,
  ) {
    const contexts = collectMarkupContexts(project.effectiveDocuments, project.externalTemplates)
    const associations = collectContextualStylesheets(project, contexts).filter(
      ({ context }) =>
        context.documentUri === documentUri &&
        context.kind === (documentUri === uri ? 'document' : 'external-template'),
    )

    return associations.flatMap((association) =>
      collectMarkupTargets(association.context)
        .filter(({ element }) => element.tagName === 'div')
        .map((target) => ({
          inlineStyles: collectContextualInlineStyles(project, target),
          ranking: rankContextualPropertyDeclarations(
            target,
            association,
            property,
            project.componentStyleBoundaries,
            project,
          ),
        })),
    )
  }

  it('retains supported literal style bindings as contextual candidates', async () => {
    const project = await analyze('<div [style.width.px]="8"></div>')
    const [result] = contextual(project, 'width')

    expect(result?.inlineStyles).toHaveLength(1)
    expect(result?.ranking.leading?.kind).toBe('inline')
    expect(result?.ranking.leading?.declaration.value).toBe('8px')
    expect(result?.ranking.unresolvedInlineStyles).toEqual([])
  })

  it('does not confirm unresolved dynamic style bindings', async () => {
    const project = await analyze('<div [style.color]="themeColor"></div>')
    const [result] = contextual(project)

    expect(result?.ranking.status).toBe('uncertain')
    expect(result?.ranking.unresolvedInlineStyles).toHaveLength(1)
  })

  it('retains known candidates from incomplete style maps', async () => {
    const project = await analyze(`<div [style]="{ color: 'red', width: size }"></div>`)
    const [result] = contextual(project)

    expect(result?.ranking.status).toBe('uncertain')
    expect(result?.ranking.uncertain[0]?.declaration.value).toBe('red')
    expect(result?.ranking.unresolvedInlineStyles).toHaveLength(1)
  })

  it('preserves independent contextual attachments for shared external templates', async () => {
    const otherUri = `${root}OtherCard.ts`
    const project = await analyzeDocuments([
      {
        uri,
        languageId: 'typescript',
        content: `
          import { Component } from '@angular/core'

          @Component({
            selector: 'app-card',
            standalone: true,
            templateUrl: './card.html',
          })
          class Card {}
        `,
      },
      {
        uri: otherUri,
        languageId: 'typescript',
        content: `
          import { Component } from '@angular/core'

          @Component({
            selector: 'app-other-card',
            standalone: true,
            templateUrl: './card.html',
          })
          class OtherCard {}
        `,
      },
      {
        uri: templateUri,
        languageId: 'html',
        content: '<div style="color: red"></div>',
      },
    ])

    const results = contextual(project, 'color', templateUri)

    expect(results).toHaveLength(2)
    expect(results.map(({ inlineStyles }) => inlineStyles.length)).toEqual([1, 1])

    const attachments = results.map(({ inlineStyles }) => inlineStyles[0])

    expect(
      attachments.map((attachment) => attachment?.analysis.finding.component?.uri).sort(),
    ).toEqual([uri, otherUri].sort())

    expect(attachments[0]?.contextKey).not.toBe(attachments[1]?.contextKey)
    expect(attachments[0]?.targetKey).not.toBe(attachments[1]?.targetKey)

    for (const result of results) {
      expect(result.ranking.leading?.kind).toBe('inline')
      expect(result.ranking.leading?.declaration.value).toBe('red')
      expect(result.ranking.unresolvedInlineStyles).toEqual([])
    }
  })
})
