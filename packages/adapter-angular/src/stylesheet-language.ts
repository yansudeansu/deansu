export function identifyStylesheetLanguage(specifier: string): string | undefined {
  const path = specifier.replace(/[?#].*$/s, '').toLowerCase()

  if (path.endsWith('.css')) {
    return 'css'
  }

  if (path.endsWith('.scss')) {
    return 'scss'
  }

  if (path.endsWith('.sass')) {
    return 'sass'
  }

  if (path.endsWith('.less')) {
    return 'less'
  }

  if (path.endsWith('.styl') || path.endsWith('.stylus')) {
    return 'stylus'
  }

  return undefined
}
