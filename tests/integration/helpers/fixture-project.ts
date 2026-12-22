import { cssAdapter } from '../../../packages/adapter-css/src/index.js'
import { htmlAdapter } from '../../../packages/adapter-html/src/index.js'
import type { SourceDocument } from '../../../packages/contracts/src/index.js'
import { createDocumentAnalysisIndex } from '../../../packages/core/src/index.js'

import dashboardIndex from '../../fixtures/projects/dashboard/index.html?raw'
import dashboardSettings from '../../fixtures/projects/dashboard/settings.html?raw'
import dashboardBase from '../../fixtures/projects/dashboard/styles/base.css?raw'
import dashboardComponents from '../../fixtures/projects/dashboard/styles/components.css?raw'
import dashboardTheme from '../../fixtures/projects/dashboard/styles/theme.css?raw'
import editorialArticle from '../../fixtures/projects/editorial/article.html?raw'
import editorialIndex from '../../fixtures/projects/editorial/index.html?raw'
import editorialArticleStyles from '../../fixtures/projects/editorial/styles/article.css?raw'
import editorialLayout from '../../fixtures/projects/editorial/styles/layout.css?raw'
import editorialTokens from '../../fixtures/projects/editorial/styles/tokens.css?raw'

export interface FixtureProject {
  readonly name: string
  readonly documents: readonly SourceDocument[]
}

function createFixtureProject(
  name: string,
  files: readonly (readonly [path: string, content: string])[],
): FixtureProject {
  return {
    name,
    documents: files.map(([path, content]) => ({
      uri: `file:///tests/fixtures/projects/${name}/${path}`,
      languageId: path.endsWith('.css') ? 'css' : 'html',
      content,
    })),
  }
}

export const dashboardFixture = createFixtureProject('dashboard', [
  ['styles/base.css', dashboardBase],
  ['styles/components.css', dashboardComponents],
  ['styles/theme.css', dashboardTheme],
  ['index.html', dashboardIndex],
  ['settings.html', dashboardSettings],
])

export const editorialFixture = createFixtureProject('editorial', [
  ['styles/tokens.css', editorialTokens],
  ['styles/layout.css', editorialLayout],
  ['styles/article.css', editorialArticleStyles],
  ['index.html', editorialIndex],
  ['article.html', editorialArticle],
])

export async function analyzeFixtureProject(project: FixtureProject) {
  const index = createDocumentAnalysisIndex()

  await Promise.all(
    project.documents.map((document) =>
      index.update(document, document.languageId === 'css' ? cssAdapter : htmlAdapter),
    ),
  )

  return index
}
