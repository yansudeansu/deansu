export type SourceLanguageId =
  | 'css'
  | 'scss'
  | 'sass'
  | 'less'
  | 'html'
  | 'javascript'
  | 'javascriptreact'
  | 'typescriptreact'
  | 'typescript'
  | 'vue'
  | 'svelte'

/**
 * Detects a source language from a portable path.
 * Both forward and backward slashes are treated as separators.
 */
export function getSourceLanguageId(filePath: string): SourceLanguageId | undefined {
  const filename = filePath.slice(
    Math.max(filePath.lastIndexOf('/'), filePath.lastIndexOf('\\')) + 1,
  )
  const extensionStart = filename.lastIndexOf('.')

  if (extensionStart <= 0) {
    return undefined
  }

  return getSourceLanguageIdFromExtension(filename.slice(extensionStart))
}

/**
 * Detects a source language from an extension including its leading dot.
 */
export function getSourceLanguageIdFromExtension(extension: string): SourceLanguageId | undefined {
  switch (extension.toLowerCase()) {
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

    case '.js':
      return 'javascript'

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
