import { extname } from 'node:path'

export type SourceLanguageId =
  | 'css'
  | 'scss'
  | 'sass'
  | 'less'
  | 'html'
  | 'javascriptreact'
  | 'typescriptreact'
  | 'typescript'
  | 'vue'
  | 'svelte'

export function getSourceLanguageId(filePath: string): SourceLanguageId | undefined {
  switch (extname(filePath).toLowerCase()) {
    case '.css':
      return 'css'

    case '.scss':
      return 'scss'

    case '.sass':
      return 'sass'

    case '.less':
      return 'less'

    case '.html':
      return 'html'

    case '.jsx':
      return 'javascriptreact'

    case '.tsx':
      return 'typescriptreact'

    case '.ts':
      return 'typescript'

    case '.vue':
      return 'vue'

    case '.svelte':
      return 'svelte'

    default:
      return undefined
  }
}
