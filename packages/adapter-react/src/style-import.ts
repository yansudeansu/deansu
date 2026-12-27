import type { File } from '@babel/parser'
import type { ExternalStyleReference } from '@deansu/contracts'
import type { ReactSource } from './source.js'

const stylesheetLanguages: Readonly<Record<string, string>> = {
  css: 'css',
  scss: 'scss',
  sass: 'sass',
  less: 'less',
  styl: 'stylus',
  stylus: 'stylus',
}

export function discoverStyleImports(
  ast: File,
  source: ReactSource,
): readonly ExternalStyleReference[] {
  const references: ExternalStyleReference[] = []

  for (const statement of ast.program.body) {
    if (
      statement.type !== 'ImportDeclaration' ||
      statement.importKind === 'type' ||
      statement.importKind === 'typeof'
    ) {
      continue
    }

    const specifier = statement.source.value
    const pathname = specifier.split(/[?#]/, 1)[0] ?? ''
    const extension = pathname.split('.').at(-1)?.toLowerCase()

    if (!extension || !pathname.includes('.') || !Object.hasOwn(stylesheetLanguages, extension)) {
      continue
    }

    const languageId = stylesheetLanguages[extension]

    if (
      languageId === undefined ||
      statement.start == null ||
      statement.end == null ||
      statement.source.start == null ||
      statement.source.end == null
    ) {
      continue
    }

    const isModule = /\.module\.[^./]+$/i.test(pathname)

    references.push({
      specifier,
      languageId,
      location: source.location(statement.start, statement.end),
      specifierLocation: source.location(statement.source.start + 1, statement.source.end - 1),
      scopes: [{ kind: isModule ? 'unknown' : 'global' }],
    })
  }

  return references
}
