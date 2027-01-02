import type {
  ModuleImportReference,
  SourceLocation,
  UnresolvedDynamicImport,
} from '@deansu/contracts'

interface ModuleStatement {
  readonly type: string
  readonly start?: number | null
  readonly end?: number | null
}

interface StaticModuleStatement extends ModuleStatement {
  readonly type: 'ImportDeclaration' | 'ExportNamedDeclaration' | 'ExportAllDeclaration'
  readonly importKind?: string | null
  readonly exportKind?: string | null
  readonly specifiers?: readonly {
    readonly importKind?: string | null
    readonly exportKind?: string | null
  }[]
  readonly source?: {
    readonly value: string
    readonly start?: number | null
    readonly end?: number | null
  } | null
}

export interface ModuleAst {
  readonly program: {
    readonly body: readonly ModuleStatement[]
  }
}

export interface ModuleImportSource {
  readonly location: (start: number, end: number) => SourceLocation
}

/**
 * Constructs potential dependency evidence from a parsed dynamic request.
 * Does not evaluate expressions or resolve module targets.
 */
export function createDynamicImportReference(
  node: {
    readonly start?: number | null
    readonly end?: number | null
    readonly source: {
      readonly start?: number | null
      readonly end?: number | null
    }
  },
  specifier: string | null | undefined,
  source: ModuleImportSource,
): ModuleImportReference | undefined {
  const argument = node.source

  if (
    specifier == null ||
    node.start == null ||
    node.end == null ||
    argument.start == null ||
    argument.end == null
  ) {
    return undefined
  }

  return {
    dependencyKind: 'dynamic',
    specifier,
    location: source.location(node.start, node.end),
    specifierLocation: source.location(argument.start + 1, argument.end - 1),
  }
}

/**
 * Preserves an authored dynamic request without inventing a target.
 */
export function createUnresolvedDynamicImport(
  node: Parameters<typeof createDynamicImportReference>[0],
  source: ModuleImportSource,
): UnresolvedDynamicImport | undefined {
  const argument = node.source

  if (node.start == null || node.end == null || argument.start == null || argument.end == null) {
    return undefined
  }

  return {
    location: source.location(node.start, node.end),
    argumentLocation: source.location(argument.start, argument.end),
  }
}

const stylesheetLanguages: Readonly<Record<string, string>> = {
  css: 'css',
  scss: 'scss',
  sass: 'sass',
  less: 'less',
  styl: 'stylus',
  stylus: 'stylus',
}

export function getStylesheetLanguage(specifier: string): string | undefined {
  const pathname = specifier.split(/[?#]/, 1)[0] ?? ''
  const extension = pathname.split('.').at(-1)?.toLowerCase()

  return extension && pathname.includes('.') && Object.hasOwn(stylesheetLanguages, extension)
    ? stylesheetLanguages[extension]
    : undefined
}

export function isLocalModuleSpecifier(specifier: string): boolean {
  return (
    (specifier.startsWith('./') || specifier.startsWith('../')) &&
    !/[?#]/.test(specifier) &&
    getStylesheetLanguage(specifier) === undefined
  )
}

function isTypeOnly(kind: string | null | undefined): boolean {
  return kind === 'type' || kind === 'typeof'
}

function isStaticModuleStatement(
  statement: ModuleStatement,
  includeReExports: boolean,
): statement is StaticModuleStatement {
  return (
    statement.type === 'ImportDeclaration' ||
    (includeReExports &&
      (statement.type === 'ExportNamedDeclaration' || statement.type === 'ExportAllDeclaration'))
  )
}

/**
 * Inline type-only specifiers can be erased or retained as an empty
 * module request depending on the compilation configuration.
 */
function getDependencyKind(
  statement: StaticModuleStatement,
): ModuleImportReference['dependencyKind'] {
  const specifiers = statement.specifiers

  if (
    specifiers !== undefined &&
    specifiers.length > 0 &&
    specifiers.every(
      ({ importKind, exportKind }) => isTypeOnly(importKind) || isTypeOnly(exportKind),
    )
  ) {
    return 'type-specifier-dependent'
  }

  if (statement.type !== 'ImportDeclaration') {
    return 're-export'
  }

  if (specifiers === undefined) {
    return undefined
  }

  return specifiers.length === 0 ? 'side-effect' : 'binding'
}

/**
 * Collects static authored import declarations without resolving their targets.
 */
function discoverModuleRequests(
  ast: ModuleAst,
  source: ModuleImportSource,
  acceptsSpecifier: (specifier: string) => boolean,
  includeReExports: boolean,
): readonly ModuleImportReference[] {
  const references: ModuleImportReference[] = []

  for (const statement of ast.program.body) {
    if (
      !isStaticModuleStatement(statement, includeReExports) ||
      isTypeOnly(statement.importKind) ||
      isTypeOnly(statement.exportKind) ||
      statement.source == null ||
      !acceptsSpecifier(statement.source.value) ||
      statement.start == null ||
      statement.end == null ||
      statement.source.start == null ||
      statement.source.end == null
    ) {
      continue
    }

    const authoredDependencyKind = getDependencyKind(statement)
    const dependencyKind =
      includeReExports || authoredDependencyKind === 'type-specifier-dependent'
        ? authoredDependencyKind
        : undefined

    references.push({
      ...(dependencyKind === undefined ? {} : { dependencyKind }),
      specifier: statement.source.value,
      location: source.location(statement.start, statement.end),
      specifierLocation: source.location(statement.source.start + 1, statement.source.end - 1),
    })
  }

  return references
}

/**
 * Preserves ordinary static stylesheet import discovery.
 */
export function discoverStaticImports(
  ast: ModuleAst,
  source: ModuleImportSource,
  acceptsSpecifier: (specifier: string) => boolean,
): readonly ModuleImportReference[] {
  return discoverModuleRequests(ast, source, acceptsSpecifier, false)
}

/**
 * Collects relative static module dependencies, including re-exports,
 * separately from stylesheet imports. Dynamic imports remain outside
 * this authored static dependency query.
 */
export function discoverLocalModuleImports(
  ast: ModuleAst,
  source: ModuleImportSource,
): readonly ModuleImportReference[] {
  return discoverModuleRequests(ast, source, isLocalModuleSpecifier, true)
}
