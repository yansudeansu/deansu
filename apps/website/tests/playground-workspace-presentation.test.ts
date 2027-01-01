import { describe, expect, it } from 'vitest'
import { createPlaygroundAnalyzer } from '../src/playground/analysis.js'
import { loadPlaygroundExample } from '../src/playground/examples.js'
import {
  addPlaygroundFile,
  addPlaygroundFolder,
  createPlaygroundWorkspace,
  removePlaygroundItem,
  renamePlaygroundItem,
  updatePlaygroundFile,
} from '../src/playground/workspace.js'
import {
  buildPlaygroundEditorFiles,
  buildPlaygroundFileTree,
  presentPlaygroundLanguage,
} from '../src/playground/workspace-presentation.js'

describe('Playground file tree presentation', () => {
  it('presents an empty workspace as an empty tree', () => {
    expect(buildPlaygroundFileTree(createPlaygroundWorkspace())).toEqual([])
  })

  it('places folders before files and sorts each kind alphabetically', () => {
    let workspace = createPlaygroundWorkspace()
    workspace = addPlaygroundFile(workspace, null, 'z.css')
    workspace = addPlaygroundFolder(workspace, null, 'src')
    workspace = addPlaygroundFile(workspace, null, 'a.html')
    workspace = addPlaygroundFolder(workspace, null, 'assets')

    expect(buildPlaygroundFileTree(workspace)).toEqual([
      { id: '4', label: 'assets', kind: 'folder', children: [] },
      { id: '2', label: 'src', kind: 'folder', children: [] },
      { id: '3', label: 'a.html', kind: 'file' },
      { id: '1', label: 'z.css', kind: 'file' },
    ])
  })

  it('presents nested folders and files recursively', () => {
    let workspace = createPlaygroundWorkspace()
    workspace = addPlaygroundFolder(workspace, null, 'src')
    workspace = addPlaygroundFile(workspace, 1, 'main.ts')
    workspace = addPlaygroundFolder(workspace, 1, 'components')
    workspace = addPlaygroundFile(workspace, 3, 'Card.vue')
    workspace = addPlaygroundFile(workspace, 3, 'Button.vue')
    workspace = addPlaygroundFolder(workspace, 3, 'styles')
    workspace = addPlaygroundFile(workspace, 6, 'card.css')

    expect(buildPlaygroundFileTree(workspace)).toEqual([
      {
        id: '1',
        label: 'src',
        kind: 'folder',
        children: [
          {
            id: '3',
            label: 'components',
            kind: 'folder',
            children: [
              {
                id: '6',
                label: 'styles',
                kind: 'folder',
                children: [{ id: '7', label: 'card.css', kind: 'file' }],
              },
              { id: '5', label: 'Button.vue', kind: 'file' },
              { id: '4', label: 'Card.vue', kind: 'file' },
            ],
          },
          { id: '2', label: 'main.ts', kind: 'file' },
        ],
      },
    ])
  })

  it('does not reorder the underlying workspace items', () => {
    let workspace = createPlaygroundWorkspace()
    workspace = addPlaygroundFile(workspace, null, 'z.css')
    workspace = addPlaygroundFolder(workspace, null, 'src')
    workspace = addPlaygroundFile(workspace, null, 'a.html')

    const originalItems = [...workspace.items]

    buildPlaygroundFileTree(workspace)

    expect(workspace.items).toEqual(originalItems)
    workspace.items.forEach((item, index) => {
      expect(item).toBe(originalItems[index])
    })
  })

  it('preserves identities when items are renamed and reordered', () => {
    let workspace = createPlaygroundWorkspace()
    workspace = addPlaygroundFile(workspace, null, 'a.css')
    workspace = addPlaygroundFile(workspace, null, 'b.css')

    const renamed = renamePlaygroundItem(workspace, 1, 'z.css')

    expect(buildPlaygroundFileTree(renamed)).toEqual([
      { id: '2', label: 'b.css', kind: 'file' },
      { id: '1', label: 'z.css', kind: 'file' },
    ])

    expect(buildPlaygroundFileTree(workspace)).toEqual([
      { id: '1', label: 'a.css', kind: 'file' },
      { id: '2', label: 'b.css', kind: 'file' },
    ])
  })

  it('omits removed folders and their descendants', () => {
    let workspace = createPlaygroundWorkspace()
    workspace = addPlaygroundFolder(workspace, null, 'src')
    workspace = addPlaygroundFile(workspace, 1, 'Card.vue')
    workspace = addPlaygroundFile(workspace, null, 'global.css')

    const removed = removePlaygroundItem(workspace, 1)

    expect(buildPlaygroundFileTree(removed)).toEqual([
      { id: '3', label: 'global.css', kind: 'file' },
    ])
  })
})

describe('Playground editor file presentation', () => {
  it('presents no editor documents for an empty workspace', () => {
    expect(buildPlaygroundEditorFiles(createPlaygroundWorkspace(), [])).toEqual([])
  })

  it('presents no editor documents when no files are open', () => {
    const workspace = addPlaygroundFile(createPlaygroundWorkspace(), null, 'index.html')

    expect(buildPlaygroundEditorFiles(workspace, [])).toEqual([])
  })

  it('preserves open-file order instead of workspace or alphabetical order', () => {
    let workspace = createPlaygroundWorkspace()
    workspace = addPlaygroundFile(workspace, null, 'index.html', '<article />')
    workspace = addPlaygroundFile(workspace, null, 'global.css', 'article {}')
    workspace = addPlaygroundFile(workspace, null, 'main.ts', 'export {}')

    expect(buildPlaygroundEditorFiles(workspace, [3, 1])).toEqual([
      { id: 3, label: 'main.ts', content: 'export {}', language: 'typescript' },
      { id: 1, label: 'index.html', content: '<article />', language: 'html' },
    ])
  })

  it('ignores missing identities and folder identities', () => {
    let workspace = createPlaygroundWorkspace()
    workspace = addPlaygroundFolder(workspace, null, 'src')
    workspace = addPlaygroundFile(workspace, 1, 'Card.vue', '<template />')
    workspace = addPlaygroundFile(workspace, null, 'global.css')

    const removed = removePlaygroundItem(workspace, 3)

    expect(buildPlaygroundEditorFiles(removed, [99, 1, 2, 3])).toEqual([
      { id: 2, label: 'Card.vue', content: '<template />', language: 'vue' },
    ])
  })

  it.each([
    ['index.html', 'html'],
    ['global.css', 'css'],
    ['main.js', 'javascript'],
    ['main.ts', 'typescript'],
    ['Card.vue', 'vue'],
    ['Card.svelte', 'svelte'],
    ['Card.jsx', 'jsx'],
    ['Card.tsx', 'tsx'],
    ['styles.scss', 'text'],
    ['styles.sass', 'text'],
    ['styles.less', 'text'],
    ['README.md', 'text'],
  ])('presents %s using the %s editor language', (name, language) => {
    const workspace = addPlaygroundFile(createPlaygroundWorkspace(), null, name, 'source')

    expect(buildPlaygroundEditorFiles(workspace, [1])).toEqual([
      { id: 1, label: name, content: 'source', language },
    ])
  })

  it('reflects renamed files and changed content without changing identity', () => {
    const workspace = addPlaygroundFile(
      createPlaygroundWorkspace(),
      null,
      'Card.jsx',
      'export const Card = () => null',
    )

    const renamed = renamePlaygroundItem(workspace, 1, 'Card.tsx')
    const updated = updatePlaygroundFile(renamed, 1, 'export const Card = () => <div />')

    expect(buildPlaygroundEditorFiles(updated, [1])).toEqual([
      {
        id: 1,
        label: 'Card.tsx',
        content: 'export const Card = () => <div />',
        language: 'tsx',
      },
    ])

    expect(buildPlaygroundEditorFiles(workspace, [1])).toEqual([
      {
        id: 1,
        label: 'Card.jsx',
        content: 'export const Card = () => null',
        language: 'jsx',
      },
    ])
  })
})

describe('Playground language presentation', () => {
  it.each([
    ['javascriptreact', 'React'],
    ['typescriptreact', 'React'],
    ['typescript', 'TypeScript'],
    ['javascript', 'JavaScript'],
    ['vue', 'Vue'],
    ['svelte', 'Svelte'],
    ['html', 'HTML'],
    ['css', 'CSS'],
    ['scss', 'SCSS'],
    ['sass', 'Sass'],
    ['less', 'Less'],
    ['plaintext', 'Plain text'],
    ['unknown', 'Plain text'],
    ['', 'Plain text'],
  ])('presents language %s as %s', (languageId, label) => {
    expect(presentPlaygroundLanguage(languageId)).toBe(label)
  })
})

describe('Playground analysis-aware language presentation', () => {
  async function analyzeDocument(name: string, content: string) {
    const workspace = addPlaygroundFile(createPlaygroundWorkspace(), null, name, content)

    const update = await createPlaygroundAnalyzer().analyze(workspace)

    if (update.kind !== 'updated') {
      throw new Error('Expected updated playground analysis')
    }

    const analysis = update.result.documents.find(
      ({ document }) => document.uri === `playground:///${name}`,
    )

    if (!analysis) {
      throw new Error(`Expected analysis for ${name}`)
    }

    return analysis
  }

  async function analyzeAngularComponent() {
    const workspace = await loadPlaygroundExample('angular')
    const update = await createPlaygroundAnalyzer().analyze(workspace)

    if (update.kind !== 'updated') {
      throw new Error('Expected updated Angular analysis')
    }

    const analysis = update.result.documents.find(
      ({ document }) => document.uri === 'playground:///src/components/card.component.ts',
    )

    if (!analysis || analysis.kind !== 'framework') {
      throw new Error('Expected Angular component analysis')
    }

    return analysis
  }

  it('retains the TypeScript label for ordinary TypeScript documents', async () => {
    const analysis = await analyzeDocument(
      'utils.ts',
      'export const double = (value: number) => value * 2',
    )

    expect(analysis.kind).toBe('framework')
    expect(analysis.adapterId).toBe('script')

    expect(presentPlaygroundLanguage('typescript', analysis)).toBe('TypeScript')
  })

  it('presents discovered Angular components as Angular', async () => {
    const analysis = await analyzeAngularComponent()

    expect(analysis.adapterId).toBe('script')
    expect(analysis.result.componentDeclarations?.length).toBeGreaterThan(0)
    expect(analysis.result.componentDeclarations).toEqual(
      expect.arrayContaining([expect.objectContaining({ frameworkId: 'angular' })]),
    )

    expect(presentPlaygroundLanguage('typescript', analysis)).toBe('Angular')
  })

  it('returns to TypeScript presentation when component declarations are removed', async () => {
    const analyzer = createPlaygroundAnalyzer()
    const workspace = await loadPlaygroundExample('angular')

    const initial = await analyzer.analyze(workspace)

    if (initial.kind !== 'updated') {
      throw new Error('Expected initial Angular analysis')
    }

    const component = workspace.items.find(
      (item) => item.kind === 'file' && item.name === 'card.component.ts',
    )

    if (!component) {
      throw new Error('Expected Angular component file')
    }

    const uri = 'playground:///src/components/card.component.ts'

    const previous = initial.result.documents.find(({ document }) => document.uri === uri)

    expect(presentPlaygroundLanguage('typescript', previous)).toBe('Angular')

    const edited = updatePlaygroundFile(workspace, component.id, 'export const cardTitle = "Card"')

    const update = await analyzer.analyze(edited)

    if (update.kind !== 'updated') {
      throw new Error('Expected updated Angular analysis')
    }

    const current = update.result.documents.find(({ document }) => document.uri === uri)

    expect(current).toBeDefined()
    expect(current?.adapterId).toBe('script')
    expect(presentPlaygroundLanguage('typescript', current)).toBe('TypeScript')
  })

  it('does not classify styling analysis as Angular', async () => {
    const analysis = await analyzeDocument('global.css', '.card { color: red; }')

    expect(analysis.kind).toBe('styling')
    expect(presentPlaygroundLanguage('typescript', analysis)).toBe('TypeScript')
  })

  it('does not classify another framework analysis as Angular', async () => {
    const analysis = await analyzeDocument(
      'Card.tsx',
      'export function Card() { return <article className="card" /> }',
    )

    expect(analysis.kind).toBe('framework')
    expect(analysis.adapterId).toBe('script')
    expect(presentPlaygroundLanguage('typescript', analysis)).toBe('TypeScript')
    expect(presentPlaygroundLanguage('typescriptreact', analysis)).toBe('React')
  })

  it('preserves standalone Angular presentation without explicit provenance', async () => {
    const analysis = await analyzeAngularComponent()
    const declarations = analysis.result.componentDeclarations ?? []

    expect(declarations.length).toBeGreaterThan(0)

    const standalone = {
      ...analysis,
      adapterId: 'angular',
      result: {
        ...analysis.result,
        componentDeclarations: declarations.map(({ frameworkId: _frameworkId, ...declaration }) => {
          void _frameworkId
          return declaration
        }),
      },
    }

    expect(presentPlaygroundLanguage('typescript', standalone)).toBe('Angular')
  })

  it('does not infer Angular provenance for unattributed composed declarations', async () => {
    const analysis = await analyzeAngularComponent()
    const declarations = analysis.result.componentDeclarations ?? []

    expect(declarations.length).toBeGreaterThan(0)

    const unattributed = {
      ...analysis,
      result: {
        ...analysis.result,
        componentDeclarations: declarations.map(({ frameworkId: _frameworkId, ...declaration }) => {
          void _frameworkId
          return declaration
        }),
      },
    }

    expect(presentPlaygroundLanguage('typescript', unattributed)).toBe('TypeScript')
  })

  it('retains the TypeScript label when component declarations are omitted', async () => {
    const analysis = await analyzeAngularComponent()
    const { componentDeclarations, ...result } = analysis.result

    expect(componentDeclarations?.length).toBeGreaterThan(0)

    expect(presentPlaygroundLanguage('typescript', { ...analysis, result })).toBe('TypeScript')
  })
})
