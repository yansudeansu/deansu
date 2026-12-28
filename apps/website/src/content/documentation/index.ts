import introduction from './getting-started/introduction.md?raw'
import installation from './getting-started/installation.md?raw'
import configuration from './getting-started/configuration.md?raw'
import analyzingAProject from './cli/analyzing-a-project.md?raw'
import commandReference from './cli/command-reference.md?raw'
import readingResults from './cli/reading-results.md?raw'
import programmaticAnalysis from './core/programmatic-analysis.md?raw'
import analyzingDocuments from './core/analyzing-documents.md?raw'
import programmaticProjects from './core/programmatic-projects.md?raw'
import incrementalAnalysis from './core/incremental-analysis.md?raw'
import programmaticResults from './core/programmatic-results.md?raw'
import classUsages from './core/class-usages.md?raw'
import customProperties from './core/custom-properties.md?raw'
import styleConflicts from './core/style-conflicts.md?raw'
import core from './core/core.md?raw'
import contracts from './contracts/contracts.md?raw'
import contractsSource from './contracts/contracts-source.md?raw'
import contractsAdapters from './contracts/contracts-adapters.md?raw'
import contractsMarkup from './contracts/contracts-markup.md?raw'
import contractsStyling from './contracts/contracts-styling.md?raw'
import contractsFindings from './contracts/contracts-findings.md?raw'
import contractsDiagnostics from './contracts/contracts-diagnostics.md?raw'
import node from './node/node.md?raw'
import nodeDiscovery from './node/node-discovery.md?raw'
import nodeExclusions from './node/node-exclusions.md?raw'
import nodeLoading from './node/node-loading.md?raw'
import nodeProviders from './node/node-providers.md?raw'
import nodeResolution from './node/node-resolution.md?raw'
import nodeDiagnostics from './node/node-diagnostics.md?raw'
import css from './adapter-css/css.md?raw'
import cssRules from './adapter-css/css-rules.md?raw'
import cssSelectors from './adapter-css/css-selectors.md?raw'
import cssClasses from './adapter-css/css-classes.md?raw'
import cssCustomProperties from './adapter-css/css-custom-properties.md?raw'
import cssImports from './adapter-css/css-imports.md?raw'
import html from './adapter-html/html.md?raw'
import htmlDocuments from './adapter-html/html-documents.md?raw'
import htmlElements from './adapter-html/html-elements.md?raw'
import htmlStyles from './adapter-html/html-styles.md?raw'
import react from './adapter-react/react.md?raw'
import reactElements from './adapter-react/react-elements.md?raw'
import reactComponents from './adapter-react/react-components.md?raw'
import reactStyles from './adapter-react/react-styles.md?raw'
import reactResources from './adapter-react/react-resources.md?raw'
import vue from './adapter-vue/vue.md?raw'
import vueTemplates from './adapter-vue/vue-templates.md?raw'
import vueStyles from './adapter-vue/vue-styles.md?raw'
import vueResources from './adapter-vue/vue-resources.md?raw'
import vueBoundaries from './adapter-vue/vue-boundaries.md?raw'
import svelte from './adapter-svelte/svelte.md?raw'
import svelteTemplates from './adapter-svelte/svelte-templates.md?raw'
import svelteStyles from './adapter-svelte/svelte-styles.md?raw'
import svelteBoundaries from './adapter-svelte/svelte-boundaries.md?raw'
import angular from './adapter-angular/angular.md?raw'
import angularElements from './adapter-angular/angular-elements.md?raw'
import angularComponents from './adapter-angular/angular-components.md?raw'
import angularStyles from './adapter-angular/angular-styles.md?raw'
import angularResources from './adapter-angular/angular-resources.md?raw'
import adapterUtils from './adapter-utils/adapter-utils.md?raw'
import adapterUtilsNormalization from './adapter-utils/adapter-utils-normalization.md?raw'
import adapterUtilsSourceMapping from './adapter-utils/adapter-utils-source-mapping.md?raw'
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
      createDocumentationArticle('documentation-configuration', 'configuration', configuration),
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
    label: '@deansu/adapter-react',
    articles: [
      createDocumentationArticle('documentation-frameworks-react', 'frameworks/react', react),
      createDocumentationArticle(
        'documentation-frameworks-react-elements',
        'frameworks/react/elements',
        reactElements,
      ),
      createDocumentationArticle(
        'documentation-frameworks-react-components',
        'frameworks/react/components',
        reactComponents,
      ),
      createDocumentationArticle(
        'documentation-frameworks-react-styles',
        'frameworks/react/styles',
        reactStyles,
      ),
      createDocumentationArticle(
        'documentation-frameworks-react-resources',
        'frameworks/react/resources',
        reactResources,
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
    label: '@deansu/adapter-svelte',
    articles: [
      createDocumentationArticle('documentation-frameworks-svelte', 'frameworks/svelte', svelte),
      createDocumentationArticle(
        'documentation-frameworks-svelte-templates',
        'frameworks/svelte/templates',
        svelteTemplates,
      ),
      createDocumentationArticle(
        'documentation-frameworks-svelte-styles',
        'frameworks/svelte/styles',
        svelteStyles,
      ),
      createDocumentationArticle(
        'documentation-frameworks-svelte-boundaries',
        'frameworks/svelte/boundaries',
        svelteBoundaries,
      ),
    ],
  },
  {
    label: '@deansu/adapter-angular',
    articles: [
      createDocumentationArticle('documentation-frameworks-angular', 'frameworks/angular', angular),
      createDocumentationArticle(
        'documentation-frameworks-angular-elements',
        'frameworks/angular/elements',
        angularElements,
      ),
      createDocumentationArticle(
        'documentation-frameworks-angular-components',
        'frameworks/angular/components',
        angularComponents,
      ),
      createDocumentationArticle(
        'documentation-frameworks-angular-styles',
        'frameworks/angular/styles',
        angularStyles,
      ),
      createDocumentationArticle(
        'documentation-frameworks-angular-resources',
        'frameworks/angular/resources',
        angularResources,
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
