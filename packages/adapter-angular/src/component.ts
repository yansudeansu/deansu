import type { File } from '@babel/parser'
import type { CallExpression, ClassDeclaration } from '@babel/types'
import type { ComponentDeclaration, SourceLocation } from '@deansu/contracts'
import { discoverComponentImports, resolveComponentImport } from './component-imports.js'
import type { ComponentImports } from './component-imports.js'
import { getNodeLocation } from './node-source.js'
import type { AngularSource } from './source.js'

export interface AngularComponent {
  readonly declaration: ComponentDeclaration
  readonly decorators: readonly CallExpression[]
  readonly imports: ComponentImports
}

export function discoverComponents(ast: File, source: AngularSource): readonly AngularComponent[] {
  const imports = discoverComponentImports(ast)
  const components: AngularComponent[] = []

  for (const statement of ast.program.body) {
    const node =
      statement.type === 'ExportNamedDeclaration' || statement.type === 'ExportDefaultDeclaration'
        ? statement.declaration
        : statement

    if (node?.type !== 'ClassDeclaration' || node.declare) {
      continue
    }

    const component = discoverComponent(node, imports, source)

    if (component) {
      components.push(component)
    }
  }

  return components
}

function discoverComponent(
  node: ClassDeclaration,
  imports: ReturnType<typeof discoverComponentImports>,
  source: AngularSource,
): AngularComponent | undefined {
  const location = getNodeLocation(node, source)

  if (!location) {
    return undefined
  }

  const decorators: CallExpression[] = []
  const evidenceLocations: SourceLocation[] = []

  for (const decorator of node.decorators ?? []) {
    const expression = decorator.expression

    if (expression.type !== 'CallExpression') {
      continue
    }

    const binding = resolveComponentImport(expression, imports)

    if (!binding) {
      continue
    }

    const importLocation = getNodeLocation(binding, source)
    const decoratorLocation = getNodeLocation(decorator, source)

    if (!importLocation || !decoratorLocation) {
      continue
    }

    decorators.push(expression)
    evidenceLocations.push(importLocation, decoratorLocation)
  }

  if (!decorators.length) {
    return undefined
  }

  const nameLocation = node.id ? getNodeLocation(node.id, source) : undefined

  return {
    declaration: {
      location,
      ...(node.id ? { name: node.id.name } : {}),
      ...(nameLocation ? { nameLocation } : {}),
      evidence: {
        kind: 'source',
        reason: 'Angular component decorator associated with an authored Angular core import',
        locations: evidenceLocations,
      },
    },
    decorators,
    imports,
  }
}
