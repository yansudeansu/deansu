import type { File } from '@babel/parser'
import type { CallExpression, ImportNamespaceSpecifier, ImportSpecifier } from '@babel/types'
import { findConflictingModuleBindings } from './module-bindings.js'

type ComponentImport = ImportSpecifier | ImportNamespaceSpecifier

export interface ComponentImports {
  readonly named: ReadonlyMap<string, ImportSpecifier>
  readonly encapsulation: ReadonlyMap<string, ImportSpecifier>
  readonly namespaces: ReadonlyMap<string, ImportNamespaceSpecifier>
  readonly ngClass: ReadonlyMap<string, ImportSpecifier>
  readonly commonNamespaces: ReadonlyMap<string, ImportNamespaceSpecifier>
}

export function discoverComponentImports(ast: File): ComponentImports {
  const named = new Map<string, ImportSpecifier>()
  const encapsulation = new Map<string, ImportSpecifier>()
  const namespaces = new Map<string, ImportNamespaceSpecifier>()
  const ngClass = new Map<string, ImportSpecifier>()
  const commonNamespaces = new Map<string, ImportNamespaceSpecifier>()
  const conflicts = findConflictingModuleBindings(ast)

  for (const statement of ast.program.body) {
    if (
      statement.type !== 'ImportDeclaration' ||
      (statement.source.value !== '@angular/core' &&
        statement.source.value !== '@angular/common') ||
      statement.importKind === 'type' ||
      statement.importKind === 'typeof' ||
      statement.phase
    ) {
      continue
    }

    for (const specifier of statement.specifiers) {
      if (conflicts.has(specifier.local.name)) {
        continue
      }

      if (specifier.type === 'ImportNamespaceSpecifier') {
        const target = statement.source.value === '@angular/core' ? namespaces : commonNamespaces

        target.set(specifier.local.name, specifier)
        continue
      }

      if (
        specifier.type !== 'ImportSpecifier' ||
        specifier.importKind === 'type' ||
        specifier.importKind === 'typeof'
      ) {
        continue
      }

      const imported =
        specifier.imported.type === 'Identifier'
          ? specifier.imported.name
          : specifier.imported.value

      if (statement.source.value === '@angular/common') {
        if (imported === 'NgClass') {
          ngClass.set(specifier.local.name, specifier)
        }

        continue
      }

      if (imported === 'Component') {
        named.set(specifier.local.name, specifier)
      } else if (imported === 'ViewEncapsulation') {
        encapsulation.set(specifier.local.name, specifier)
      }
    }
  }

  return { named, encapsulation, namespaces, ngClass, commonNamespaces }
}

export function resolveComponentImport(
  expression: CallExpression,
  imports: ComponentImports,
): ComponentImport | undefined {
  const { callee } = expression

  if (callee.type === 'Identifier') {
    return imports.named.get(callee.name)
  }

  if (
    callee.type === 'MemberExpression' &&
    !callee.computed &&
    callee.object.type === 'Identifier' &&
    callee.property.type === 'Identifier' &&
    callee.property.name === 'Component'
  ) {
    return imports.namespaces.get(callee.object.name)
  }

  return undefined
}
