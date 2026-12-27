import { extname } from 'node:path'

export type SourceLanguageId = 'css' | 'html'

export function getSourceLanguageId(filePath: string): SourceLanguageId | undefined {
  switch (extname(filePath).toLowerCase()) {
    case '.css':
      return 'css'

    case '.html':
      return 'html'

    default:
      return undefined
  }
}
