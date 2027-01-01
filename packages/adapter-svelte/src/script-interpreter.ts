import { createSourceLocationResolver } from '@deansu/contracts'
import { discoverBootstrapEntries } from '@deansu/script-analysis'
import type { ScriptInterpreter } from '@deansu/script-analysis'

type BootstrapArgumentValidator = NonNullable<
  Parameters<typeof discoverBootstrapEntries>[2][number]['validateArguments']
>

// Reject demonstrably missing targets without evaluating runtime expressions.
const validateMountingOptions: BootstrapArgumentValidator = (call) => {
  const unwrap = <T extends { type: string }>(node: T): T => {
    let current = node

    while (
      current.type === 'TSAsExpression' ||
      current.type === 'TSTypeAssertion' ||
      current.type === 'TSNonNullExpression' ||
      current.type === 'TSSatisfiesExpression' ||
      current.type === 'TSInstantiationExpression' ||
      current.type === 'ParenthesizedExpression'
    ) {
      current = (current as T & { expression: T }).expression
    }

    return current
  }

  const argument = call.arguments[1]
  const options = argument ? unwrap(argument) : undefined

  if (!options) return false

  if (
    options.type === 'NullLiteral' ||
    options.type === 'BooleanLiteral' ||
    options.type === 'NumericLiteral' ||
    options.type === 'StringLiteral' ||
    options.type === 'BigIntLiteral' ||
    options.type === 'ArrayExpression'
  ) {
    return false
  }

  // Dynamically supplied options remain opaque to static discovery.
  if (options.type !== 'ObjectExpression') return true

  let target: 'missing' | 'present' | 'unknown' = 'missing'

  for (const property of options.properties) {
    if (property.type === 'SpreadElement') {
      target = 'unknown'
      continue
    }

    const key = property.key
    const name =
      !property.computed && key.type === 'Identifier'
        ? key.name
        : key.type === 'StringLiteral'
          ? key.value
          : undefined

    if (name === undefined && property.computed) {
      target = 'unknown'
      continue
    }

    if (name !== 'target') continue

    if (property.type !== 'ObjectProperty') {
      target = 'unknown'
      continue
    }

    const value = unwrap(property.value)

    target =
      value.type === 'NullLiteral' ||
      value.type === 'BooleanLiteral' ||
      value.type === 'NumericLiteral' ||
      value.type === 'StringLiteral' ||
      value.type === 'BigIntLiteral' ||
      value.type === 'ArrayExpression' ||
      (value.type === 'UnaryExpression' && value.operator === 'void')
        ? 'missing'
        : 'present'
  }

  return target !== 'missing'
}

export function createSvelteScriptInterpreter(): ScriptInterpreter {
  return {
    id: 'svelte',
    supportedLanguageIds: ['javascript', 'typescript', 'javascriptreact', 'typescriptreact'],
    interpret(document, parsed) {
      const diagnostics = [...parsed.diagnostics]
      const applicationEntries =
        parsed.ast && parsed.diagnostics.length === 0
          ? discoverBootstrapEntries(
              parsed.ast,
              createSourceLocationResolver(document),
              ['mount', 'hydrate'].map((name) => ({
                module: 'svelte',
                name,
                minimumArguments: 2,
                validateArguments: validateMountingOptions,
              })),
              'Authored Svelte application mounting or hydration',
              'svelte',
              diagnostics,
            )
          : undefined

      return {
        documentUri: document.uri,
        status: !parsed.ast ? 'failed' : diagnostics.length > 0 ? 'partial' : 'complete',
        diagnostics,
        classReferences: [],
        styleBlocks: [],
        ...(applicationEntries !== undefined ? { applicationEntries } : {}),
      }
    },
  }
}
