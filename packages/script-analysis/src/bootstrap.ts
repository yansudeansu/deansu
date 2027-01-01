import type { File } from '@babel/parser'
import { traverse } from '@babel/types'
import { findConflictingModuleBindings } from './module-bindings.js'
import type { CallExpression, Node } from '@babel/types'
import type {
  AnalysisDiagnostic,
  ApplicationEntryEvidence,
  SourceLocation,
} from '@deansu/contracts'

interface BootstrapApi {
  readonly module: string
  readonly name: string
  readonly minimumArguments: number
  readonly completionMethod?: string
  readonly completionArguments?: number
  readonly configurationMethods?: Readonly<Record<string, number>>
}

interface BootstrapImport {
  readonly module: string
  readonly name: string
  readonly node: Node
}

interface BootstrapHandle {
  readonly call: CallExpression
  readonly api: BootstrapApi
  readonly binding: BootstrapImport
  readonly configurationCalls?: readonly CallExpression[]
}

type LocationResolver = (start: number, end: number) => SourceLocation

function isTypeOnly(kind: string | null | undefined): boolean {
  return kind === 'type' || kind === 'typeof'
}

function hasArguments(call: CallExpression, minimum: number): boolean {
  return (
    call.arguments.length >= minimum &&
    call.arguments.every((argument) => argument.type !== 'SpreadElement')
  )
}

/**
 * Discovers direct module-level bootstrap operations.
 *
 * Does not infer execution, follow arbitrary aliases or interpret
 * nested control flow. Mutable namespace and application-handle
 * uses are conservatively excluded.
 */
export function discoverBootstrapEntries(
  ast: File,
  location: LocationResolver,
  apis: readonly BootstrapApi[],
  reason: string,
  frameworkId: string,
  diagnostics: AnalysisDiagnostic[],
): readonly ApplicationEntryEvidence[] {
  const imports = new Map<string, BootstrapImport>()
  const handles = new Map<string, BootstrapHandle>()
  const entries: ApplicationEntryEvidence[] = []
  const unsafe = new Set(findConflictingModuleBindings(ast))
  const recordedFactories = new Set<CallExpression>()
  const memberUses = new Map<string, Set<string>>()
  const directCalls = new Set<string>()

  for (const statement of ast.program.body) {
    if (
      statement.type !== 'ImportDeclaration' ||
      isTypeOnly(statement.importKind) ||
      statement.phase
    ) {
      continue
    }

    for (const specifier of statement.specifiers) {
      if (specifier.type === 'ImportSpecifier' && isTypeOnly(specifier.importKind)) {
        continue
      }

      if (specifier.type === 'ImportDefaultSpecifier') continue

      const name =
        specifier.type === 'ImportNamespaceSpecifier'
          ? '*'
          : specifier.imported.type === 'Identifier'
            ? specifier.imported.name
            : specifier.imported.value

      if (imports.has(specifier.local.name)) {
        unsafe.add(specifier.local.name)
      }

      imports.set(specifier.local.name, {
        module: statement.source.value,
        name,
        node: specifier,
      })
    }
  }

  // Reject direct writes and potential escapes of imported namespaces
  // or application handles, including writes inside nested functions.
  traverse(ast, {
    enter(node, ancestors) {
      if (node.type !== 'Identifier') return

      const parent = ancestors.at(-1)?.node
      const grandparent = ancestors.at(-2)?.node

      if (!parent) return

      if (
        parent.type === 'ImportSpecifier' ||
        parent.type === 'ImportNamespaceSpecifier' ||
        parent.type === 'ImportDefaultSpecifier' ||
        (parent.type === 'VariableDeclarator' && parent.id === node)
      ) {
        return
      }

      if (parent.type === 'MemberExpression' && parent.property === node && !parent.computed) {
        return
      }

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

  function hasOnlyAllowedMethods(name: string, allowed: readonly string[]): boolean {
    return [...(memberUses.get(name) ?? [])].every((method) => allowed.includes(method))
  }

  function resolveFactory(call: CallExpression): BootstrapHandle | undefined {
    const { callee } = call
    let binding: BootstrapImport | undefined
    let name: string | undefined

    if (callee.type === 'Identifier' && !unsafe.has(callee.name)) {
      binding = imports.get(callee.name)

      if (memberUses.has(callee.name)) return undefined

      name = binding?.name
    } else if (
      callee.type === 'MemberExpression' &&
      !callee.computed &&
      callee.object.type === 'Identifier' &&
      callee.property.type === 'Identifier' &&
      !unsafe.has(callee.object.name)
    ) {
      binding = imports.get(callee.object.name)

      if (binding?.name !== '*') return undefined

      if (directCalls.has(callee.object.name)) return undefined

      name = callee.property.name
    }

    if (!binding) return undefined

    const api = apis.find(
      (candidate) =>
        candidate.module === binding.module &&
        candidate.name === name &&
        hasArguments(call, candidate.minimumArguments),
    )

    return api ? { call, api, binding } : undefined
  }

  function resolveConfiguredHandle(
    call: CallExpression,
    allowExistingHandle = false,
  ): BootstrapHandle | undefined {
    const direct = resolveFactory(call)

    if (direct) return direct

    const { callee } = call

    if (
      callee.type !== 'MemberExpression' ||
      callee.computed ||
      callee.property.type !== 'Identifier'
    ) {
      return undefined
    }

    const handle =
      callee.object.type === 'CallExpression'
        ? resolveConfiguredHandle(callee.object, allowExistingHandle)
        : allowExistingHandle &&
            callee.object.type === 'Identifier' &&
            !unsafe.has(callee.object.name)
          ? handles.get(callee.object.name)
          : undefined
    const minimum = handle?.api.configurationMethods?.[callee.property.name]

    if (
      !handle ||
      minimum === undefined ||
      !Object.hasOwn(handle.api.configurationMethods ?? {}, callee.property.name) ||
      !hasArguments(call, minimum)
    ) {
      return undefined
    }

    return {
      ...handle,
      configurationCalls: [...(handle.configurationCalls ?? []), call],
    }
  }

  function record(handle: BootstrapHandle, completion: CallExpression): void {
    if (recordedFactories.has(handle.call)) return

    const nodes = [
      handle.binding.node,
      handle.call,
      ...(handle.configurationCalls ?? []),
      completion,
    ]
    const locations: SourceLocation[] = []

    for (const node of new Set(nodes)) {
      if (node.start == null || node.end == null) return

      locations.push(location(node.start, node.end))
    }

    if (completion.start == null || completion.end == null) return

    recordedFactories.add(handle.call)

    entries.push({
      kind: 'bootstrap',
      location: location(completion.start, completion.end),
      evidence: {
        kind: 'source',
        reason,
        locations,
      },
    })
  }

  function inspectCall(call: CallExpression): void {
    const direct = resolveFactory(call)

    if (direct && direct.api.completionMethod === undefined) {
      record(direct, call)
      return
    }

    const { callee } = call

    if (
      callee.type !== 'MemberExpression' ||
      callee.computed ||
      callee.property.type !== 'Identifier'
    ) {
      return
    }

    const handle =
      callee.object.type === 'CallExpression'
        ? resolveConfiguredHandle(callee.object, true)
        : callee.object.type === 'Identifier' && !unsafe.has(callee.object.name)
          ? handles.get(callee.object.name)
          : undefined

    if (
      handle &&
      handle.api.completionMethod === callee.property.name &&
      hasArguments(call, handle.api.completionArguments ?? 0)
    ) {
      record(handle, call)
    }
  }

  for (const statement of ast.program.body) {
    const node = statement.type === 'ExportNamedDeclaration' ? statement.declaration : statement

    if (!node) continue

    if (node.type === 'VariableDeclaration') {
      for (const declaration of node.declarations) {
        if (declaration.init?.type !== 'CallExpression') continue

        inspectCall(declaration.init)

        if (
          node.kind !== 'const' ||
          declaration.id.type !== 'Identifier' ||
          unsafe.has(declaration.id.name) ||
          directCalls.has(declaration.id.name)
        ) {
          continue
        }

        const handle = resolveConfiguredHandle(declaration.init)

        if (
          handle?.api.completionMethod !== undefined &&
          hasOnlyAllowedMethods(declaration.id.name, [
            handle.api.completionMethod,
            ...Object.keys(handle.api.configurationMethods ?? {}),
          ])
        ) {
          handles.set(declaration.id.name, handle)
        }
      }
    } else if (node.type === 'ExpressionStatement' && node.expression.type === 'CallExpression') {
      inspectCall(node.expression)
    }
  }

  // Report recognizable module-level factory calls that could not
  // establish an entry. Do not treat these candidates as confirmed roots.
  traverse(ast, {
    enter(node, ancestors) {
      if (node.type !== 'CallExpression' || recordedFactories.has(node)) return

      const moduleLevel = ancestors.every(({ node: ancestor }) =>
        [
          'File',
          'Program',
          'ExportNamedDeclaration',
          'VariableDeclaration',
          'VariableDeclarator',
          'ExpressionStatement',
          'CallExpression',
          'MemberExpression',
        ].includes(ancestor.type),
      )

      if (!moduleLevel) return

      const { callee } = node
      let binding: BootstrapImport | undefined
      let name: string | undefined

      if (callee.type === 'Identifier') {
        binding = imports.get(callee.name)
        name = binding?.name
      } else if (
        callee.type === 'MemberExpression' &&
        !callee.computed &&
        callee.object.type === 'Identifier' &&
        callee.property.type === 'Identifier'
      ) {
        binding = imports.get(callee.object.name)

        if (binding?.name !== '*') return

        name = callee.property.name
      }

      if (
        !binding ||
        !apis.some((api) => api.module === binding.module && api.name === name) ||
        node.start == null ||
        node.end == null
      ) {
        return
      }

      const primary = location(node.start, node.end)
      const relatedLocations =
        binding.node.start != null && binding.node.end != null
          ? [location(binding.node.start, binding.node.end)]
          : []

      diagnostics.push({
        code: 'bootstrap-unresolved',
        source: frameworkId,
        severity: 'info',
        message:
          'The authored framework factory call could not establish an application entry. Its binding or completion operation is incomplete or unsupported by static discovery.',
        documentUri: primary.uri,
        location: primary,
        relatedLocations,
      })
    },
  })

  return entries
}
