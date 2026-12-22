export type AnalysisArguments =
  | {
      readonly kind: 'run'
      readonly directory: string
      readonly format: 'text' | 'json'
    }
  | {
      readonly kind: 'help'
    }
  | {
      readonly kind: 'invalid'
      readonly message: string
    }

export function parseAnalysisArguments(args: readonly string[]): AnalysisArguments {
  const [first, ...remaining] = args

  if ((first === '--help' || first === '-h') && remaining.length === 0) {
    return { kind: 'help' }
  }

  const delimiter = args.indexOf('--')
  const optionArguments = delimiter === -1 ? args : args.slice(0, delimiter)
  const literalArguments = delimiter === -1 ? [] : args.slice(delimiter + 1)

  const flags = optionArguments.filter((argument) => argument.startsWith('-'))
  const unknownOption = flags.find((flag) => flag !== '--json')

  if (unknownOption !== undefined) {
    return {
      kind: 'invalid',
      message: `Unknown option: ${JSON.stringify(unknownOption)}`,
    }
  }

  if (flags.length > 1) {
    return {
      kind: 'invalid',
      message: 'Option --json may only be specified once',
    }
  }

  const [directory, ...extra] = [
    ...optionArguments.filter((argument) => !argument.startsWith('-')),
    ...literalArguments,
  ]

  if (directory === undefined || directory.length === 0) {
    return {
      kind: 'invalid',
      message: 'Expected a project directory',
    }
  }

  if (extra.length > 0) {
    return {
      kind: 'invalid',
      message: `Unexpected arguments: ${extra.map((argument) => JSON.stringify(argument)).join(' ')}`,
    }
  }

  return {
    kind: 'run',
    directory,
    format: flags.includes('--json') ? 'json' : 'text',
  }
}
