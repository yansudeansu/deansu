import {
  classifyStylesheetImport,
  createDynamicImportReference,
  createUnresolvedDynamicImport,
  discoverLocalModuleImports,
  discoverStyleImports,
  isLocalModuleSpecifier,
} from '@deansu/adapter-utils'
import type { File } from '@babel/parser'
import { traverse } from '@babel/types'

type ImportSource = Parameters<typeof discoverStyleImports>[1]

export interface ScriptImportEvidence {
  readonly unresolvedDynamicImports?: readonly NonNullable<
    ReturnType<typeof createUnresolvedDynamicImport>
  >[]
  readonly moduleImports: ReturnType<typeof discoverLocalModuleImports>
  readonly externalStyleReferences: ReturnType<typeof discoverStyleImports>
}

export function discoverScriptImportEvidence(
  ast: File,
  source: ImportSource,
): ScriptImportEvidence {
  const moduleImports = [...discoverLocalModuleImports(ast, source)]
  const externalStyleReferences = [...discoverStyleImports(ast, source)]
  const unresolvedDynamicImports: NonNullable<ReturnType<typeof createUnresolvedDynamicImport>>[] =
    []

  // Dynamic requests describe potential dependencies, not evaluation
  // or participation in the retained static module sequence.
  traverse(ast, {
    enter(node) {
      if (node.type !== 'ImportExpression') return

      const argument = node.source
      const specifier =
        argument.type === 'StringLiteral'
          ? argument.value
          : argument.type === 'TemplateLiteral' && argument.expressions.length === 0
            ? argument.quasis[0]?.value.cooked
            : undefined

      if (specifier == null) {
        const unresolved = createUnresolvedDynamicImport(node, source)

        if (unresolved !== undefined) unresolvedDynamicImports.push(unresolved)

        return
      }

      const reference = createDynamicImportReference(node, specifier, source)

      if (reference === undefined) return

      const stylesheet = classifyStylesheetImport(reference)

      if (stylesheet !== undefined) {
        externalStyleReferences.push(stylesheet)
      } else if (isLocalModuleSpecifier(reference.specifier)) {
        moduleImports.push(reference)
      }
    },
  })

  return {
    moduleImports,
    externalStyleReferences,
    ...(unresolvedDynamicImports.length > 0 ? { unresolvedDynamicImports } : {}),
  }
}
