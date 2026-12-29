import {
  javascriptLanguage,
  jsxLanguage,
  typescriptLanguage,
  tsxLanguage,
} from '@codemirror/lang-javascript'
import { language, syntaxTree } from '@codemirror/language'
import { EditorState } from '@codemirror/state'
import { describe, expect, it } from 'vitest'
import { loadEditorLanguage } from '../../src/molecules/code-editor/languages.js'
import type { UiCodeEditorLanguage } from '../../src/molecules/code-editor/types.js'

const examples = [
  {
    language: 'html',
    source: '<article class="card">Content</article>',
  },
  {
    language: 'css',
    source: '.card { color: red; }',
  },
  {
    language: 'javascript',
    source: 'const card = { color: "red" };',
  },
  {
    language: 'jsx',
    source: 'const card = <article className="card" />;',
  },
  {
    language: 'typescript',
    source: 'const color: string = "red";',
  },
  {
    language: 'tsx',
    source: 'const Card = (props: { label: string }) => <article>{props.label}</article>;',
  },
  {
    language: 'vue',
    source: '<template><article class="card">Content</article></template>',
  },
  {
    language: 'svelte',
    source: '<script>let color = "red";</script><article class="card">{color}</article>',
  },
] as const satisfies readonly {
  readonly language: UiCodeEditorLanguage
  readonly source: string
}[]

async function createLanguageState(
  sourceLanguage: UiCodeEditorLanguage,
  source: string,
): Promise<EditorState> {
  const extension = await loadEditorLanguage(sourceLanguage)

  return EditorState.create({
    doc: source,
    extensions: [extension],
  })
}

function syntaxErrors(state: EditorState): string[] {
  const errors: string[] = []

  syntaxTree(state).iterate({
    enter(node) {
      if (node.type.isError) {
        errors.push(state.sliceDoc(node.from, node.to))
      }
    },
  })

  return errors
}

describe('loadEditorLanguage', () => {
  it('returns an empty extension for plain text', async () => {
    const extension = await loadEditorLanguage('text')

    expect(extension).toEqual([])

    const state = EditorState.create({
      doc: '<article>Uninterpreted text</article>',
      extensions: [extension],
    })

    expect(state.facet(language)).toBeNull()
    expect(state.doc.toString()).toBe('<article>Uninterpreted text</article>')
  })

  it.each(examples)(
    'loads a working $language language extension',
    async ({ language: sourceLanguage, source }) => {
      const state = await createLanguageState(sourceLanguage, source)

      expect(state.facet(language)).not.toBeNull()
      expect(state.doc.toString()).toBe(source)
      expect(syntaxTree(state).length).toBe(source.length)
      expect(syntaxErrors(state)).toEqual([])
    },
  )

  it.each([
    ['javascript', javascriptLanguage],
    ['jsx', jsxLanguage],
    ['typescript', typescriptLanguage],
    ['tsx', tsxLanguage],
  ] as const)(
    'activates the correct CodeMirror language for %s',
    async (sourceLanguage, expectedLanguage) => {
      const state = await createLanguageState(sourceLanguage, 'const color = "red";')

      expect(state.facet(language)).toBe(expectedLanguage)
    },
  )
})
