import type { Extension } from '@codemirror/state'
import type { UiCodeEditorLanguage } from './types.js'

export async function loadEditorLanguage(language: UiCodeEditorLanguage): Promise<Extension> {
  switch (language) {
    case 'text':
      return []

    case 'html':
      return (await import('@codemirror/lang-html')).html()

    case 'css':
      return (await import('@codemirror/lang-css')).css()

    case 'javascript':
      return (await import('@codemirror/lang-javascript')).javascript()

    case 'jsx':
      return (await import('@codemirror/lang-javascript')).javascript({ jsx: true })

    case 'typescript':
      return (await import('@codemirror/lang-javascript')).javascript({ typescript: true })

    case 'tsx':
      return (await import('@codemirror/lang-javascript')).javascript({
        jsx: true,
        typescript: true,
      })

    case 'vue':
      return (await import('@codemirror/lang-vue')).vue()

    case 'svelte':
      return (await import('@replit/codemirror-lang-svelte')).svelte()
  }
}
