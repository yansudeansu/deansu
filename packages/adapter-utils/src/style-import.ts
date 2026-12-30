import type { ExternalStyleReference, SourceLocation } from '@deansu/contracts'

interface ModuleStatement {
  readonly type: string
  readonly start?: number | null
  readonly end?: number | null
}

interface ImportStatement extends ModuleStatement {
  readonly type: 'ImportDeclaration'
  readonly importKind?: string | null
  readonly source: {
    readonly value: string
    readonly start?: number | null
    readonly end?: number | null
  }
}

interface ModuleAst {
  readonly program: {
    readonly body: readonly ModuleStatement[]
  }
}

interface StylesheetImportSource {
  readonly location: (start: number, end: number) => SourceLocation
}

function isImportStatement(statement: ModuleStatement): statement is ImportStatement {
  return statement.type === 'ImportDeclaration'
}

const stylesheetLanguages: Readonly<Record<string, string>> = {
  css: 'css',
  scss: 'scss',
  sass: 'sass',
  less: 'less',
  styl: 'stylus',
  stylus: 'stylus',
}

export function discoverStyleImports(
  ast: ModuleAst,
  source: StylesheetImportSource,
): readonly ExternalStyleReference[] {
  const references: ExternalStyleReference[] = []

  for (const statement of ast.program.body) {
    if (
      !isImportStatement(statement) ||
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
      resolutionMode: 'module',
      specifier,
      languageId,
      location: source.location(statement.start, statement.end),
      specifierLocation: source.location(statement.source.start + 1, statement.source.end - 1),
      scopes: [{ kind: isModule ? 'unknown' : 'global' }],
    })
  }

  return references
}
