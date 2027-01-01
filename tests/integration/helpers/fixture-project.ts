import { angularAdapter } from '../../../packages/adapter-angular/src/index.js'
import { createCssAdapter } from '../../../packages/adapter-css/src/index.js'
import { htmlAdapter } from '../../../packages/adapter-html/src/index.js'
import { reactAdapter } from '../../../packages/adapter-react/src/index.js'
import {
  svelteAdapter,
  svelteSelectorArgumentPseudos,
} from '../../../packages/adapter-svelte/src/index.js'
import { vueAdapter } from '../../../packages/adapter-vue/src/index.js'
import type { SourceDocument } from '../../../packages/contracts/src/index.js'
import {
  createAdapterRegistry,
  createDocumentAnalysisIndex,
  createLocalResourceResolver,
  createProjectAnalyzer,
  createSourceDocumentIndex,
  type DocumentAnalysisAdapter,
  type ResourceUriNormalizer,
} from '../../../packages/core/src/index.js'
import angularApp from '../../fixtures/projects/angular/App.ts?raw'
import angularStatusCard from '../../fixtures/projects/angular/components/StatusCard.ts?raw'
import angularCardStyles from '../../fixtures/projects/angular/styles/card.css?raw'
import angularSharedStyles from '../../fixtures/projects/angular/styles/shared.css?raw'
import angularTokens from '../../fixtures/projects/angular/styles/tokens.css?raw'
import angularPreprocessorTokens from '../../fixtures/projects/angular/styles/tokens.scss?raw'
import angularCardTemplate from '../../fixtures/projects/angular/templates/card.html?raw'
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
import reactApp from '../../fixtures/projects/react/App.tsx?raw'
import reactStatusBadge from '../../fixtures/projects/react/components/StatusBadge.jsx?raw'
import reactStatusCard from '../../fixtures/projects/react/components/StatusCard.tsx?raw'
import reactCardModule from '../../fixtures/projects/react/styles/Card.module.css?raw'
import reactTheme from '../../fixtures/projects/react/styles/theme.css?raw'
import reactTokens from '../../fixtures/projects/react/styles/tokens.scss?raw'
import svelteApp from '../../fixtures/projects/svelte/App.svelte?raw'
import svelteStatusCard from '../../fixtures/projects/svelte/components/StatusCard.svelte?raw'
import svelteSharedStyles from '../../fixtures/projects/svelte/styles/shared.css?raw'
import svelteTokens from '../../fixtures/projects/svelte/styles/tokens.css?raw'
import vueApp from '../../fixtures/projects/vue/App.vue?raw'
import vueStatusBadge from '../../fixtures/projects/vue/components/StatusBadge.vue?raw'
import vueStatusCard from '../../fixtures/projects/vue/components/StatusCard.vue?raw'
import vueTheme from '../../fixtures/projects/vue/styles/theme.css?raw'
import vueProjectCard from '../../fixtures/projects/vue-project/Card.vue?raw'
import vueProjectTemplate from '../../fixtures/projects/vue-project/templates/card.html?raw'
import vueProjectCardStyles from '../../fixtures/projects/vue-project/styles/card.css?raw'
import vueProjectSharedStyles from '../../fixtures/projects/vue-project/styles/shared.css?raw'
import vueProjectTokens from '../../fixtures/projects/vue-project/styles/tokens.css?raw'

const { URL } = globalThis as typeof globalThis & {
  readonly URL: new (
    specifier: string,
    baseUri: string,
  ) => {
    readonly href: string
  }
}

const normalizeUri: ResourceUriNormalizer = (specifier, baseUri) => {
  try {
    return new URL(specifier, baseUri).href
  } catch {
    return undefined
  }
}

export interface FixtureProject {
  readonly name: string
  readonly documents: readonly SourceDocument[]
}

const cssAdapter = createCssAdapter({
  includeSelectorPatterns: true,
})

const svelteCssAdapter = createCssAdapter({
  includeSelectorPatterns: true,
  selectorArgumentPseudos: svelteSelectorArgumentPseudos,
})

const adapters: readonly DocumentAnalysisAdapter[] = [
  cssAdapter,
  htmlAdapter,
  vueAdapter,
  reactAdapter,
  angularAdapter,
  svelteAdapter,
]

function getFixtureLanguageId(path: string): SourceDocument['languageId'] {
  const extension = path.split('.').at(-1)

  switch (extension) {
    case 'css':
    case 'html':
    case 'vue':
    case 'svelte':
    case 'scss':
      return extension
    case 'jsx':
      return 'javascriptreact'
    case 'tsx':
      return 'typescriptreact'
    case 'ts':
      return 'typescript'
    default:
      throw new Error(`Unsupported fixture source: ${path}`)
  }
}

function createFixtureProject(
  name: string,
  files: readonly (readonly [path: string, content: string])[],
): FixtureProject {
  return {
    name,
    documents: files.map(([path, content]) => ({
      uri: `file:///tests/fixtures/projects/${name}/${path}`,
      languageId: getFixtureLanguageId(path),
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

export const svelteFixture = createFixtureProject('svelte', [
  ['App.svelte', svelteApp],
  ['components/StatusCard.svelte', svelteStatusCard],
  ['styles/shared.css', svelteSharedStyles],
  ['styles/tokens.css', svelteTokens],
])

export const vueFixture = createFixtureProject('vue', [
  ['styles/theme.css', vueTheme],
  ['App.vue', vueApp],
  ['components/StatusCard.vue', vueStatusCard],
  ['components/StatusBadge.vue', vueStatusBadge],
])

export const vueProjectFixture = createFixtureProject('vue-project', [
  ['Card.vue', vueProjectCard],
  ['templates/card.html', vueProjectTemplate],
  ['styles/card.css', vueProjectCardStyles],
  ['styles/shared.css', vueProjectSharedStyles],
  ['styles/tokens.css', vueProjectTokens],
])

export const reactFixture = createFixtureProject('react', [
  ['App.tsx', reactApp],
  ['components/StatusCard.tsx', reactStatusCard],
  ['components/StatusBadge.jsx', reactStatusBadge],
  ['styles/theme.css', reactTheme],
  ['styles/Card.module.css', reactCardModule],
  ['styles/tokens.scss', reactTokens],
])

export const angularFixture = createFixtureProject('angular', [
  ['App.ts', angularApp],
  ['components/StatusCard.ts', angularStatusCard],
  ['templates/card.html', angularCardTemplate],
  ['styles/card.css', angularCardStyles],
  ['styles/shared.css', angularSharedStyles],
  ['styles/tokens.css', angularTokens],
  ['styles/tokens.scss', angularPreprocessorTokens],
])

export async function analyzeFixtureProject(project: FixtureProject) {
  const index = createDocumentAnalysisIndex()

  await Promise.all(
    project.documents.map((document) => {
      const adapter = adapters.find(({ supportedLanguageIds }) =>
        supportedLanguageIds.includes(document.languageId),
      )

      if (!adapter) {
        throw new Error(`No fixture adapter for language: ${document.languageId}`)
      }

      return index.update(document, adapter)
    }),
  )

  return index
}

export function createFixtureProjectAnalyzer(project: FixtureProject) {
  const provider = createSourceDocumentIndex()

  for (const document of project.documents) {
    provider.register(document)
  }

  const analyzer = createProjectAnalyzer({
    registry: createAdapterRegistry(adapters),
    provider,
    selectEmbeddedStylingAdapter: (_document, block, frameworkAdapterId) =>
      frameworkAdapterId === 'svelte' && block.languageId === 'css' ? svelteCssAdapter : undefined,
    selectImportedStylingAdapter: (_origin, _importChain, target, frameworkAdapterId) =>
      frameworkAdapterId === 'svelte' && target.languageId === 'css' ? svelteCssAdapter : undefined,
    resolveSpecifier: createLocalResourceResolver({
      rootUri: `file:///tests/fixtures/projects/${project.name}/`,
      normalizeUri,
    }),
  })

  return { analyzer, provider }
}
