import type { File } from '@babel/parser'
import { getOuterBindingIdentifiers, traverse } from '@babel/types'
import type { Node } from '@babel/types'

function getDeclaration(node: Node): Node | undefined {
  if (node.type === 'ExportNamedDeclaration' || node.type === 'ExportDefaultDeclaration') {
    return node.declaration ?? undefined
  }

  return node
}

export function findConflictingModuleBindings(ast: File): ReadonlySet<string> {
  const names = new Set<string>()
  const conflicts = new Set<string>()

  function add(name: string): void {
    if (names.has(name)) {
      conflicts.add(name)
    }

    names.add(name)
  }

  for (const statement of ast.program.body) {
    const node = getDeclaration(statement)

    if (!node) {
      continue
    }

    if (node.type === 'ImportDeclaration') {
      if (node.importKind === 'type' || node.importKind === 'typeof') {
        continue
      }

      for (const specifier of node.specifiers) {
        if (
          specifier.type === 'ImportSpecifier' &&
          (specifier.importKind === 'type' || specifier.importKind === 'typeof')
        ) {
          continue
        }

        add(specifier.local.name)
      }

      continue
    }

    if (node.type === 'TSImportEqualsDeclaration' && node.importKind === 'type') {
      continue
    }

    if (
      node.type === 'TSEnumDeclaration' ||
      node.type === 'TSModuleDeclaration' ||
      node.type === 'TSImportEqualsDeclaration'
    ) {
      if (node.id.type === 'Identifier') {
        add(node.id.name)
      }

      continue
    }

    if (
      node.type === 'ForStatement' ||
      node.type === 'ForInStatement' ||
      node.type === 'ForOfStatement' ||
      node.type === 'LabeledStatement' ||
      (node.type === 'VariableDeclaration' && node.kind === 'var')
    ) {
      continue
    }

    for (const name of Object.keys(getOuterBindingIdentifiers(node))) {
      add(name)
    }
  }

  traverse(ast, {
    enter(node, ancestors) {
      if (node.type !== 'VariableDeclaration' || node.kind !== 'var') {
        return
      }

      const moduleScoped = ancestors.every(({ node: ancestor }) => {
        switch (ancestor.type) {
          case 'File':
          case 'Program':
          case 'ExportNamedDeclaration':
          case 'BlockStatement':
          case 'IfStatement':
          case 'ForStatement':
          case 'ForInStatement':
          case 'ForOfStatement':
          case 'WhileStatement':
          case 'DoWhileStatement':
          case 'SwitchStatement':
          case 'SwitchCase':
          case 'TryStatement':
          case 'CatchClause':
          case 'LabeledStatement':
          case 'WithStatement':
            return true
          default:
            return false
        }
      })

      if (!moduleScoped) {
        return
      }

      for (const name of Object.keys(getOuterBindingIdentifiers(node))) {
        add(name)
      }
    },
  })

  return conflicts
}
