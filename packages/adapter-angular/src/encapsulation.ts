import { ViewEncapsulation } from '@angular/compiler'
import type { Node, ObjectExpression } from '@babel/types'
import type { AnalysisDiagnostic, SourceLocation, StyleScope } from '@deansu/contracts'
import type { ComponentImports } from './component-imports.js'
import { createMetadataPropertyDiagnostic } from './metadata-diagnostic.js'
import { resolveMetadataProperty } from './metadata-property.js'
import { getNodeLocation } from './node-source.js'
import type { AngularSource } from './source.js'

interface EncapsulationResolution {
  readonly scopes: readonly StyleScope[]
  readonly diagnostics: readonly AnalysisDiagnostic[]
}

function isEncapsulationImport(node: Node, imports: ComponentImports): boolean {
  if (node.type === 'Identifier') {
    return imports.encapsulation.has(node.name)
  }

  return (
    node.type === 'MemberExpression' &&
    !node.computed &&
    node.object.type === 'Identifier' &&
    node.property.type === 'Identifier' &&
    node.property.name === 'ViewEncapsulation' &&
    imports.namespaces.has(node.object.name)
  )
}

function resolveMode(node: Node, imports: ComponentImports): number | undefined {
  if (node.type === 'NumericLiteral') {
    return node.value
  }

  if (
    node.type !== 'MemberExpression' ||
    node.computed ||
    node.property.type !== 'Identifier' ||
    !isEncapsulationImport(node.object, imports)
  ) {
    return undefined
  }

  switch (node.property.name) {
    case 'Emulated':
      return ViewEncapsulation.Emulated
    case 'None':
      return ViewEncapsulation.None
    case 'ShadowDom':
      return ViewEncapsulation.ShadowDom
    case 'ExperimentalIsolatedShadowDom':
      return ViewEncapsulation.ExperimentalIsolatedShadowDom
    default:
      return undefined
  }
}

function resolveScope(mode: number | undefined, owner: SourceLocation): StyleScope {
  switch (mode) {
    case ViewEncapsulation.Emulated:
      return { kind: 'component', owner }
    case ViewEncapsulation.None:
      return { kind: 'global' }
    case ViewEncapsulation.ShadowDom:
    case ViewEncapsulation.ExperimentalIsolatedShadowDom:
      return { kind: 'shadow-root', owner }
    default:
      return { kind: 'unknown' }
  }
}

export function resolveEncapsulation(
  metadata: ObjectExpression,
  imports: ComponentImports,
  source: AngularSource,
  owner: SourceLocation,
): EncapsulationResolution {
  const resolution = resolveMetadataProperty(metadata, 'encapsulation')

  if (resolution.status === 'absent') {
    return {
      scopes: [resolveScope(ViewEncapsulation.Emulated, owner)],
      diagnostics: [],
    }
  }

  if (resolution.status === 'unresolved') {
    return {
      scopes: [{ kind: 'unknown' }],
      diagnostics: [createMetadataPropertyDiagnostic('encapsulation', resolution, source, owner)],
    }
  }

  const value = resolution.property.value
  const scope = resolveScope(resolveMode(value, imports), owner)

  return {
    scopes: [scope],
    diagnostics:
      scope.kind === 'unknown'
        ? [
            {
              code: 'angular-unresolved-encapsulation',
              message: 'Angular component view encapsulation cannot be resolved statically.',
              severity: 'warning',
              source: 'angular',
              location: getNodeLocation(value, source) ?? owner,
            },
          ]
        : [],
  }
}
