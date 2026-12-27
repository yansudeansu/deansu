import introduction from './introduction.md?raw'
import installation from './installation.md?raw'
import analyzingAProject from './analyzing-a-project.md?raw'
import commandReference from './command-reference.md?raw'
import readingResults from './reading-results.md?raw'
import programmaticAnalysis from './programmatic-analysis.md?raw'
import analyzingDocuments from './analyzing-documents.md?raw'
import programmaticProjects from './programmatic-projects.md?raw'
import incrementalAnalysis from './incremental-analysis.md?raw'
import programmaticResults from './programmatic-results.md?raw'
import classUsages from './class-usages.md?raw'
import customProperties from './custom-properties.md?raw'
import styleConflicts from './style-conflicts.md?raw'
import core from './core.md?raw'
import contracts from './contracts.md?raw'
import contractsSource from './contracts-source.md?raw'
import contractsAdapters from './contracts-adapters.md?raw'
import contractsMarkup from './contracts-markup.md?raw'
import contractsStyling from './contracts-styling.md?raw'
import contractsFindings from './contracts-findings.md?raw'
import contractsDiagnostics from './contracts-diagnostics.md?raw'
import node from './node.md?raw'
import nodeDiscovery from './node-discovery.md?raw'
import nodeExclusions from './node-exclusions.md?raw'
import nodeLoading from './node-loading.md?raw'
import nodeProviders from './node-providers.md?raw'
import nodeResolution from './node-resolution.md?raw'
import nodeDiagnostics from './node-diagnostics.md?raw'
import css from './css.md?raw'
import cssRules from './css-rules.md?raw'
import cssSelectors from './css-selectors.md?raw'
import cssClasses from './css-classes.md?raw'
import cssCustomProperties from './css-custom-properties.md?raw'
import cssImports from './css-imports.md?raw'
import html from './html.md?raw'
import htmlDocuments from './html-documents.md?raw'
import htmlElements from './html-elements.md?raw'
import htmlStyles from './html-styles.md?raw'
import vue from './vue.md?raw'
import vueTemplates from './vue-templates.md?raw'
import vueStyles from './vue-styles.md?raw'
import vueResources from './vue-resources.md?raw'
import vueBoundaries from './vue-boundaries.md?raw'
import adapterUtils from './adapter-utils.md?raw'
import adapterUtilsNormalization from './adapter-utils-normalization.md?raw'
import adapterUtilsSourceMapping from './adapter-utils-source-mapping.md?raw'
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
    label: '@deansu/cli',
    articles: [
      createDocumentationArticle('documentation-cli', 'cli', analyzingAProject),
      createDocumentationArticle('documentation-cli-commands', 'cli/commands', commandReference),
      createDocumentationArticle('documentation-cli-results', 'cli/results', readingResults),
    ],
  },
  {
    label: '@deansu/core',
    articles: [
      createDocumentationArticle(
        'documentation-programmatic',
        'programmatic',
        programmaticAnalysis,
      ),
      createDocumentationArticle(
        'documentation-programmatic-documents',
        'programmatic/documents',
        analyzingDocuments,
      ),
      createDocumentationArticle(
        'documentation-programmatic-projects',
        'programmatic/projects',
        programmaticProjects,
      ),
      createDocumentationArticle(
        'documentation-programmatic-incremental',
        'programmatic/incremental',
        incrementalAnalysis,
      ),
      createDocumentationArticle(
        'documentation-programmatic-results',
        'programmatic/results',
        programmaticResults,
      ),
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
      createDocumentationArticle('documentation-packages-core', 'packages/core', core),
    ],
  },
  {
    label: '@deansu/contracts',
    articles: [
      createDocumentationArticle(
        'documentation-packages-contracts',
        'packages/contracts',
        contracts,
      ),
      createDocumentationArticle(
        'documentation-packages-contracts-source',
        'packages/contracts/source',
        contractsSource,
      ),
      createDocumentationArticle(
        'documentation-packages-contracts-adapters',
        'packages/contracts/adapters',
        contractsAdapters,
      ),
      createDocumentationArticle(
        'documentation-packages-contracts-markup',
        'packages/contracts/markup',
        contractsMarkup,
      ),
      createDocumentationArticle(
        'documentation-packages-contracts-styling',
        'packages/contracts/styling',
        contractsStyling,
      ),
      createDocumentationArticle(
        'documentation-packages-contracts-findings',
        'packages/contracts/findings',
        contractsFindings,
      ),
      createDocumentationArticle(
        'documentation-packages-contracts-diagnostics',
        'packages/contracts/diagnostics',
        contractsDiagnostics,
      ),
    ],
  },
  {
    label: '@deansu/node',
    articles: [
      createDocumentationArticle('documentation-packages-node', 'packages/node', node),
      createDocumentationArticle(
        'documentation-packages-node-discovery',
        'packages/node/discovery',
        nodeDiscovery,
      ),
      createDocumentationArticle(
        'documentation-packages-node-exclusions',
        'packages/node/exclusions',
        nodeExclusions,
      ),
      createDocumentationArticle(
        'documentation-packages-node-loading',
        'packages/node/loading',
        nodeLoading,
      ),
      createDocumentationArticle(
        'documentation-packages-node-providers',
        'packages/node/providers',
        nodeProviders,
      ),
      createDocumentationArticle(
        'documentation-packages-node-resolution',
        'packages/node/resolution',
        nodeResolution,
      ),
      createDocumentationArticle(
        'documentation-packages-node-diagnostics',
        'packages/node/diagnostics',
        nodeDiagnostics,
      ),
    ],
  },
  {
    label: '@deansu/adapter-css',
    articles: [
      createDocumentationArticle('documentation-styling-css', 'styling/css', css),
      createDocumentationArticle('documentation-styling-css-rules', 'styling/css/rules', cssRules),
      createDocumentationArticle(
        'documentation-styling-css-selectors',
        'styling/css/selectors',
        cssSelectors,
      ),
      createDocumentationArticle(
        'documentation-styling-css-classes',
        'styling/css/classes',
        cssClasses,
      ),
      createDocumentationArticle(
        'documentation-styling-css-custom-properties',
        'styling/css/custom-properties',
        cssCustomProperties,
      ),
      createDocumentationArticle(
        'documentation-styling-css-imports',
        'styling/css/imports',
        cssImports,
      ),
    ],
  },
  {
    label: '@deansu/adapter-html',
    articles: [
      createDocumentationArticle('documentation-markup-html', 'markup/html', html),
      createDocumentationArticle(
        'documentation-markup-html-documents',
        'markup/html/documents',
        htmlDocuments,
      ),
      createDocumentationArticle(
        'documentation-markup-html-elements',
        'markup/html/elements',
        htmlElements,
      ),
      createDocumentationArticle(
        'documentation-markup-html-styles',
        'markup/html/styles',
        htmlStyles,
      ),
    ],
  },
  {
    label: '@deansu/adapter-vue',
    articles: [
      createDocumentationArticle('documentation-frameworks-vue', 'frameworks/vue', vue),
      createDocumentationArticle(
        'documentation-frameworks-vue-templates',
        'frameworks/vue/templates',
        vueTemplates,
      ),
      createDocumentationArticle(
        'documentation-frameworks-vue-styles',
        'frameworks/vue/styles',
        vueStyles,
      ),
      createDocumentationArticle(
        'documentation-frameworks-vue-resources',
        'frameworks/vue/resources',
        vueResources,
      ),
      createDocumentationArticle(
        'documentation-frameworks-vue-boundaries',
        'frameworks/vue/boundaries',
        vueBoundaries,
      ),
    ],
  },
  {
    label: '@deansu/adapter-utils',
    articles: [
      createDocumentationArticle(
        'documentation-packages-adapter-utils',
        'packages/adapter-utils',
        adapterUtils,
      ),
      createDocumentationArticle(
        'documentation-packages-adapter-utils-normalization',
        'packages/adapter-utils/normalization',
        adapterUtilsNormalization,
      ),
      createDocumentationArticle(
        'documentation-packages-adapter-utils-source-mapping',
        'packages/adapter-utils/source-mapping',
        adapterUtilsSourceMapping,
      ),
    ],
  },
]

export const documentationArticles = documentationGroups.flatMap((group) => group.articles)

export function getDocumentationHref(article: DocumentationArticle): string {
  return article.path ? `/docs/${article.path}` : '/docs'
}
