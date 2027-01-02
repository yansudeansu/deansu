import type { File } from '@babel/parser'
import {
  getBindingIdentifiers,
  getOuterBindingIdentifiers,
  isBinding,
  isFunction,
  isReferenced,
  traverse,
} from '@babel/types'
import type { Node } from '@babel/types'
import { findConflictingModuleBindings } from './module-bindings.js'

interface ModuleBindingUsage {
  readonly unsafe: ReadonlySet<string>
  readonly memberUses: ReadonlyMap<string, ReadonlySet<string>>
  readonly directCalls: ReadonlySet<string>
}

const cache = new WeakMap<File, ModuleBindingUsage>()

function isLexicalBoundary(node: Node): boolean {
  return (
    isFunction(node) ||
    node.type === 'BlockStatement' ||
    node.type === 'CatchClause' ||
    node.type === 'ForStatement' ||
    node.type === 'ForInStatement' ||
    node.type === 'ForOfStatement' ||
    node.type === 'SwitchStatement' ||
    node.type === 'StaticBlock' ||
    node.type === 'TSModuleBlock' ||
    node.type === 'ClassExpression' ||
    node.type === 'ClassDeclaration'
  )
}

/**
 * Collects conservative usage evidence for module-level bindings.
 *
 * The AST is treated as read-only throughout script interpretation.
 * Evidence is shared by interpreters of the same parsed document.
 */
export function getModuleBindingUsage(ast: File): ModuleBindingUsage {
  const cached = cache.get(ast)
  if (cached) return cached

  const unsafe = new Set(findConflictingModuleBindings(ast))
  const memberUses = new Map<string, Set<string>>()
  const directCalls = new Set<string>()
  const scopes = new Map<Node, Set<string>>()
  const declarations = new Set<Node>()

  function declare(scope: Node, pattern: Node): void {
    const names = scopes.get(scope) ?? new Set<string>()

    for (const [name, identifier] of Object.entries(getBindingIdentifiers(pattern))) {
      names.add(name)
      declarations.add(identifier)
    }

    scopes.set(scope, names)
  }

  function declareOuter(scope: Node, declaration: Node): void {
    const names = scopes.get(scope) ?? new Set<string>()

    for (const [name, identifier] of Object.entries(getOuterBindingIdentifiers(declaration))) {
      names.add(name)
      declarations.add(identifier)
    }

    scopes.set(scope, names)
  }

  // Collect declarations before examining references, including
  // references that precede a local declaration in source order.
  traverse(ast, {
    enter(node, ancestors) {
      const enclosing = ancestors.map(({ node: ancestor }) => ancestor)
      const boundary = enclosing.findLast(isLexicalBoundary) ?? ast.program

      if (isFunction(node)) {
        for (const parameter of node.params) {
          declare(node, parameter)
        }

        if (node.type === 'FunctionDeclaration' && node.id) {
          declare(boundary, node.id)
        } else if (node.type === 'FunctionExpression' && node.id) {
          declare(node, node.id)
        }

        return
      }

      if (node.type === 'VariableDeclaration') {
        const owner =
          node.kind === 'var'
            ? (enclosing.findLast(
                (ancestor) =>
                  isFunction(ancestor) ||
                  ancestor.type === 'StaticBlock' ||
                  ancestor.type === 'TSModuleBlock',
              ) ?? ast.program)
            : boundary

        // Body declarations cannot shadow parameter initializers.
        const declarationScope = isFunction(owner) ? owner.body : owner

        for (const declarator of node.declarations) {
          declare(declarationScope, declarator.id)
        }

        return
      }

      if (node.type === 'CatchClause' && node.param) {
        declare(node, node.param)
        return
      }

      if (node.type === 'ClassDeclaration' && node.id) {
        declare(boundary, node.id)
        return
      }

      if (node.type === 'ClassExpression' && node.id) {
        declare(node, node.id)
        return
      }

      if (node.type === 'ImportDeclaration') {
        for (const specifier of node.specifiers) {
          declarations.add(specifier.local)
        }
        return
      }

      if (node.type === 'TSImportEqualsDeclaration' && node.importKind === 'type') {
        declarations.add(node.id)
        return
      }

      if (
        node.type === 'TSEnumDeclaration' ||
        node.type === 'TSModuleDeclaration' ||
        node.type === 'TSImportEqualsDeclaration'
      ) {
        declareOuter(boundary, node)
      }
    },
  })

  traverse(ast, {
    enter(node, ancestors) {
      if (node.type === 'JSXIdentifier') {
        const parent = ancestors.at(-1)?.node
        const isComponentReference =
          ((parent?.type === 'JSXOpeningElement' || parent?.type === 'JSXClosingElement') &&
            parent.name === node &&
            /^[A-Z]/.test(node.name)) ||
          (parent?.type === 'JSXMemberExpression' && parent.object === node)

        if (
          isComponentReference &&
          !ancestors.some(
            ({ node: ancestor }) =>
              ancestor !== ast.program && scopes.get(ancestor)?.has(node.name),
          )
        ) {
          unsafe.add(node.name)
        }
        return
      }

      // A program-level exported runtime declaration exposes its binding
      // outside the analyzed module, unlike a namespace-local declaration.
      if (
        node.type === 'ExportNamedDeclaration' &&
        ancestors.at(-1)?.node === ast.program &&
        node.exportKind !== 'type' &&
        node.declaration?.type === 'VariableDeclaration' &&
        !node.declaration.declare
      ) {
        for (const declarator of node.declaration.declarations) {
          for (const name of Object.keys(getBindingIdentifiers(declarator.id))) {
            unsafe.add(name)
          }
        }
      }

      if (node.type !== 'Identifier') return
      if (declarations.has(node)) return

      const parent = ancestors.at(-1)?.node
      const grandparent = ancestors.at(-2)?.node

      if (!parent) return

      // Only the local side of a local runtime export refers to a
      // binding in this module. Exported names and re-exports do not.
      if (parent.type === 'ExportSpecifier') {
        if (
          grandparent?.type === 'ExportNamedDeclaration' &&
          !grandparent.source &&
          grandparent.exportKind !== 'type' &&
          parent.exportKind !== 'type' &&
          parent.local === node
        ) {
          unsafe.add(node.name)
        }

        return
      }

      if (parent.type === 'ExportNamespaceSpecifier') return

      if (
        (parent.type === 'LabeledStatement' ||
          parent.type === 'BreakStatement' ||
          parent.type === 'ContinueStatement') &&
        parent.label === node
      ) {
        return
      }

      if (
        parent.type === 'ImportSpecifier' ||
        parent.type === 'ImportNamespaceSpecifier' ||
        parent.type === 'ImportDefaultSpecifier'
      ) {
        return
      }

      // Type syntax does not constitute a runtime use. Expression
      // operands of assertions and non-null expressions remain uses.
      for (let index = ancestors.length - 1; index >= 0; index -= 1) {
        const ancestor = ancestors[index]?.node
        const child = ancestors[index + 1]?.node ?? node

        if (!ancestor || !ancestor.type.startsWith('TS')) continue

        if (
          (ancestor.type === 'TSAsExpression' ||
            ancestor.type === 'TSSatisfiesExpression' ||
            ancestor.type === 'TSTypeAssertion' ||
            ancestor.type === 'TSNonNullExpression' ||
            ancestor.type === 'TSInstantiationExpression') &&
          ancestor.expression === child
        ) {
          continue
        }

        if (
          ancestor.type === 'TSEnumDeclaration' ||
          ancestor.type === 'TSEnumMember' ||
          ancestor.type === 'TSModuleDeclaration' ||
          ancestor.type === 'TSModuleBlock' ||
          ancestor.type === 'TSExportAssignment' ||
          ancestor.type === 'TSParameterProperty' ||
          ancestor.type === 'TSImportEqualsDeclaration'
        ) {
          continue
        }

        return
      }

      if (!isReferenced(node, parent, grandparent) && !isBinding(node, parent, grandparent)) {
        return
      }

      const shadowed = ancestors.some(({ node: ancestor }, index) => {
        if (ancestor === ast.program) return false

        const child = ancestors[index + 1]?.node ?? node

        // Method keys and decorators are evaluated outside the
        // method's parameter and local-variable scope.
        if (
          (ancestor.type === 'ObjectMethod' ||
            ancestor.type === 'ClassMethod' ||
            ancestor.type === 'ClassPrivateMethod') &&
          (ancestor.key === child || child.type === 'Decorator')
        ) {
          return false
        }

        // The switch discriminant precedes the case-block scope.
        if (ancestor.type === 'SwitchStatement' && ancestor.discriminant === child) {
          return false
        }

        return scopes.get(ancestor)?.has(node.name) ?? false
      })

      if (shadowed) return

      if (parent.type === 'CallExpression' && parent.callee === node) {
        directCalls.add(node.name)
        return
      }

      if (
        parent.type === 'MemberExpression' &&
        parent.object === node &&
        !parent.computed &&
        grandparent?.type === 'CallExpression' &&
        grandparent.callee === parent &&
        parent.property.type === 'Identifier'
      ) {
        const methods = memberUses.get(node.name) ?? new Set<string>()
        methods.add(parent.property.name)
        memberUses.set(node.name, methods)
        return
      }

      unsafe.add(node.name)
    },
  })

  const evidence: ModuleBindingUsage = {
    unsafe,
    memberUses,
    directCalls,
  }

  cache.set(ast, evidence)

  return evidence
}
