import type { SourceDocument, StyleRule } from '../../../packages/contracts/src/index.js'
import { rankContextualPropertyDeclarations } from '../../../packages/core/src/contextual-declaration-priority.js'
import { collectContextualStylesheets } from '../../../packages/core/src/contextual-stylesheets.js'
import {
  collectMarkupContexts,
  collectMarkupTargets,
} from '../../../packages/core/src/markup-context.js'
import { createFixtureProjectAnalyzer, type FixtureProject } from './fixture-project.js'

const root = 'file:///tests/fixtures/projects/contextual-priority/'

export async function analyzeContextualPriority(
  css: string,
  property = 'color',
  head = '<link rel="stylesheet" href="./style.css">',
  additionalDocuments: readonly SourceDocument[] = [],
  inlineStyle?: string,
  omitInlineInterpretations = false,
  transformRule?: (rule: StyleRule) => StyleRule,
) {
  const fixture: FixtureProject = {
    name: 'contextual-priority',
    documents: [
      {
        uri: root + 'index.html',
        languageId: 'html',
        content: `<!doctype html><html><head>${head}</head><body><p id="example" class="card"${inlineStyle === undefined ? '' : ` style="${inlineStyle}"`}>Card</p></body></html>`,
      },
      {
        uri: root + 'style.css',
        languageId: 'css',
        content: css,
      },
      ...additionalDocuments,
    ],
  }

  const { analyzer } = createFixtureProjectAnalyzer(fixture)
  const update = await analyzer.analyze()

  if (update.kind !== 'updated') {
    throw new Error('Expected completed project analysis')
  }

  const project = update.result
  const contexts = collectMarkupContexts(project.effectiveDocuments, project.externalTemplates)
  const associations = collectContextualStylesheets(project, contexts)
  const association = associations.find(
    ({ context }) => context.documentUri === root + 'index.html',
  )

  if (!association) {
    throw new Error('Expected markup context')
  }

  const targets = collectMarkupTargets(association.context)
  const target = targets.find(({ element }) => element.tagName === 'p')

  if (!target) {
    throw new Error('Expected markup target')
  }

  const ranking = rankContextualPropertyDeclarations(
    target,
    transformRule === undefined
      ? association
      : {
          ...association,
          occurrences: association.occurrences.map((occurrence) => {
            const ordered = occurrence.occurrence

            if (ordered.kind !== 'external') {
              throw new Error('Expected external stylesheet evidence for rule transformation')
            }

            return {
              ...occurrence,
              occurrence: {
                ...ordered,
                analysis: {
                  ...ordered.analysis,
                  result: {
                    ...ordered.analysis.result,
                    rules: ordered.analysis.result.rules.map(transformRule),
                  },
                },
              },
            }
          }),
        },
    property,
    project.componentStyleBoundaries,
    omitInlineInterpretations ? {} : project,
  )

  return { fixture, project, association, target, targets, ranking }
}

export async function rank(...args: Parameters<typeof analyzeContextualPriority>) {
  const { ranking } = await analyzeContextualPriority(...args)

  return ranking
}
