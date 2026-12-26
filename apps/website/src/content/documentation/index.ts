import introduction from './introduction.md?raw'
import installation from './installation.md?raw'
import analyzingAProject from './analyzing-a-project.md?raw'
import commandReference from './command-reference.md?raw'
import readingResults from './reading-results.md?raw'
import vue from './vue.md?raw'
import classUsages from './class-usages.md?raw'
import customProperties from './custom-properties.md?raw'
import styleConflicts from './style-conflicts.md?raw'
import { parseDocumentationContent, type DocumentationContent } from './frontmatter.js'

export interface DocumentationArticle extends DocumentationContent {
  readonly name: string
  readonly path: string
}

export interface DocumentationGroup {
  readonly label: string
  readonly articles: readonly DocumentationArticle[]
}

function createDocumentationArticle(
  name: string,
  path: string,
  source: string,
): DocumentationArticle {
  return {
    name,
    path,
    ...parseDocumentationContent(source, name),
  }
}

export const documentationGroups: readonly DocumentationGroup[] = [
  {
    label: 'Getting started',
    articles: [
      createDocumentationArticle('documentation', '', introduction),
      createDocumentationArticle('documentation-installation', 'installation', installation),
    ],
  },
  {
    label: 'CLI',
    articles: [
      createDocumentationArticle('documentation-cli', 'cli', analyzingAProject),
      createDocumentationArticle('documentation-cli-commands', 'cli/commands', commandReference),
      createDocumentationArticle('documentation-cli-results', 'cli/results', readingResults),
    ],
  },
  {
    label: 'Frameworks',
    articles: [createDocumentationArticle('documentation-frameworks-vue', 'frameworks/vue', vue)],
  },
  {
    label: 'Guides',
    articles: [
      createDocumentationArticle('documentation-class-usages', 'guides/class-usages', classUsages),
      createDocumentationArticle(
        'documentation-custom-properties',
        'guides/custom-properties',
        customProperties,
      ),
      createDocumentationArticle(
        'documentation-style-conflicts',
        'guides/style-conflicts',
        styleConflicts,
      ),
    ],
  },
]

export const documentationArticles = documentationGroups.flatMap((group) => group.articles)

export function getDocumentationHref(article: DocumentationArticle): string {
  return article.path ? `/docs/${article.path}` : '/docs'
}
